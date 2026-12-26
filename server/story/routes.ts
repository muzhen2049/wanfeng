import { Router, type Request, type Response } from 'express'
import { AiError } from '../ai'
import { isAiAvailable } from '../ai-runtime'
import { all, get, nowIso, run } from '../db'
import { relationshipStages } from '../content/practice'
import { endsDay, nextScene, respond, schedule } from './engine'
import { places, type Background, type SavedBranch, type StorySummary } from './model'

export const storyRouter = Router()
const pending = new Set<string>()

function field(value: unknown, max: number, required = true) {
  const s = typeof value === 'string' ? value.trim() : ''
  if ((required && !s) || s.length > max) throw new AiError('请检查故事资料是否完整、字数是否超限。', 400)
  return s
}

function readBackground(input: Record<string, unknown>): Background {
  const stage = relationshipStages.find(s => s.id === input.stage)
  if (!stage) throw new AiError('请选择关系阶段。', 400)
  return {
    stage:stage.id, me:field(input.me, 4001), name:field(input.name, 40), personality:field(input.personality, 1000, false),
    past:field(input.past, 3000, false), recent:field(input.recent, 1000), goal:field(input.goal, 2000)
  }
}

function load(user: number, id: string): SavedBranch {
  const row = get<{ state: string }>('SELECT state FROM story_branches WHERE user_id=? AND id=?', user, id)
  if (!row) throw new AiError('这个故事不存在或无法访问。', 404)
  return JSON.parse(row.state)
}

function send(res: Response, saved: SavedBranch) {
  const { schedules, reroll, ...branch } = saved
  res.json({ branch })
}

storyRouter.get('/', (req, res) => {
  const stories = all<StorySummary>(`
    SELECT id, root, updated_at AS updated, json_extract(state,'$.label') AS label,
      json_extract(state,'$.background.name') AS name, json_extract(state,'$.moments[#-1].day') AS day,
      json_extract(state,'$.moments[#-1].title') AS title, json_extract(state,'$.moments[#-1].result.ending') AS ending
    FROM story_branches WHERE user_id=? ORDER BY updated_at DESC`, req.user!.id)
  res.json({ stories })
})

storyRouter.get('/:id', (req, res) => {
  try {
    send(res, load(req.user!.id, req.params.id))
  } catch (err) {
    if (err instanceof AiError) res.status(err.status).json({ error:err.message })
    else throw err
  }
})

async function change(req: Request, user: number, id: string): Promise<SavedBranch> {
  const body = req.body ?? {}
  if (!req.params.id) {
    const branch: SavedBranch = {
      id, root:id, label:'最初的故事', background:readBackground(body), version:1, demo:!isAiAvailable(), moments:[], schedules:[schedule()]
    }
    branch.moments.push(await nextScene(user, branch))
    return branch
  }
  const branch = load(user, req.params.id)
  if (body.version !== branch.version) throw new AiError('故事已在其他页面更新，请读取最新进度。', 409)
  const current = branch.moments.at(-1)!
  if (body.type === 'rewind' || body.type === 'parallel') {
    const index = body.index
    if (!Number.isInteger(index) || !branch.moments[index]) throw new AiError('没有找到这个时刻。', 400)
    const moment = branch.moments[index]
    const first = branch.moments.findIndex(m => m.day === moment.day)
    branch.id = id
    branch.version = 1
    if (body.type === 'rewind') {
      branch.label = `回到第${moment.day}天 · 第${index-first+1}幕`
      branch.schedules.length = moment.day
      branch.moments.length = index + 1
      delete moment.action
      delete moment.result
    } else {
      const offset = index - first
      branch.label = `平行世界 · 第${moment.day}天 · 第${offset+1}幕`
      const excluded = branch.moments.slice(index).filter(m => m.day === moment.day && m.eventId).map(m => m.eventId!)
      const previous = branch.schedules[moment.day - 1]
      branch.moments.length = index
      branch.schedules.length = moment.day - 1
      branch.reroll = { day: moment.day, excluded }
      branch.schedules.push(schedule(previous.slice(0, offset), previous[offset], true))
      const alternatives = places.slice(0, 4).filter(p => p !== moment.place)
      const destination = alternatives[Math.floor(Math.random() * alternatives.length)]
      branch.moments.push(await nextScene(user, branch, destination))
    }
    return branch
  }
  if (current.result?.ending) throw new AiError('故事已经完结，可以回溯体验其他选择。', 409)
  if (body.type === 'act' && !current.result) {
    const action = field(body.action, 500)
    current.result = await respond(user, branch, action)
    current.action = action
  } else if (body.type === 'next' && current.result) {
    const destination = places.find(p => p === body.place)
    if (body.place && !destination) throw new AiError('请选择地图中的地点。', 400)
    if (endsDay(branch)) branch.schedules.push(schedule())
    branch.moments.push(await nextScene(user, branch, destination))
  } else {
    throw new AiError('请按当前场景继续。', 409)
  }
  branch.version++
  return branch
}

// AI 调用期间不锁 SQLite，完成后只允许写回请求开始时的版本。
async function write(req: Request, res: Response) {
  const user = req.user!.id
  const create = !req.params.id || ['rewind','parallel'].includes(req.body?.type)
  const id = create ? req.body?.requestId : req.params.id
  if (typeof id !== 'string' || !/^[a-f0-9-]{36}$/i.test(id)) {
    res.status(400).json({ error:'缺少存档编号。' })
    return
  }
  const key = user + '/' + id
  if (pending.has(key)) {
    res.status(409).json({ error:'这一幕正在生成，请稍后读取进度。' })
    return
  }
  pending.add(key)
  try {
    if (create && get('SELECT id FROM story_branches WHERE id=? AND user_id=?', id, user)) {
      send(res, load(user, id))
      return
    }
    const branch = await change(req, user, id)
    const state = JSON.stringify(branch)
    const saved = create
      ? run('INSERT OR IGNORE INTO story_branches(id,user_id,root,version,state,updated_at) VALUES(?,?,?,?,?,?)',
        branch.id, user, branch.root, branch.version, state, nowIso())
      : run('UPDATE story_branches SET version=?,state=?,updated_at=? WHERE user_id=? AND id=? AND version=?',
        branch.version, state, nowIso(), user, id, req.body.version)
    if (!saved.changes) throw new AiError('存档有新变化，请读取最新进度。', 409)
    send(res, branch)
  } catch (err) {
    if (err instanceof AiError) res.status(err.status).json({ error:err.message })
    else res.status(500).json({ error:'保存失败，请重试。' })
  } finally {
    pending.delete(key)
  }
}
storyRouter.post('/', write)
storyRouter.post('/:id', write)
