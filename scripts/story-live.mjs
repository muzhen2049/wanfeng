// 显式启用才访问配置的模型。测试全程使用虚构资料和临时 SQLite。
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

if (!process.argv.includes('--live')) throw Error('加 --live 将消耗模型额度，最多请求 16 次。')
process.env.WANFENG_DATA_DIR = mkdtempSync(join(tmpdir(), 'wanfeng-live-'))
process.env.AI_DAILY_LIMIT = '16'
const { AI_CONFIG } = await import('../dist-server/config.js')
assert(AI_CONFIG.apiKey, '未配置模型（此测试脚本仍读取本地 .env 的 DEEPSEEK_API_KEY，仅在进程内作为 BYOK 使用）')
const { runWithAiConfig } = await import('../dist-server/ai-runtime.js')
const runtime = { apiKey: AI_CONFIG.apiKey, baseUrl: AI_CONFIG.baseUrl, model: AI_CONFIG.model, source: 'user' }
const { nextScene, respond } = await import('../dist-server/story/engine.js')
const { run, db, nowIso } = await import('../dist-server/db.js')
const user = run('INSERT INTO users (nickname,created_at) VALUES (?,?)','虚构测试',nowIso()).lastInsertRowid
const branch = {
  background: { me:'大学摄影社成员，容易紧张', name:'小舟', personality:'喜欢拍鸟，性格慢热', stage:'friend',
    past:'我们在大学摄影社认识，约好了第3天一起在咖啡厅交换相片。', recent:'她拍到了白鹭，我拍到了橘猫。', goal:'练习倾听，尊重彼此的时间' },
  moments:[], schedules:[], demo:false
}
try {
  await runWithAiConfig(runtime, async () => {
  for (let day = 1; day <= 7; day++) {
    const slots = day === 2 ? ['main','event'] : ['main']
    branch.schedules.push(slots)
    for (const slot of slots) {
      const scene = await nextScene(user, branch, day === 2 ? '校园' : '江边')
      branch.moments.push(scene)
      console.log(day, slot, scene.place, scene.channel, scene.narration, scene.line)
      const action = day === 1 ? '你拍的白鹭真漂亮！第三天在咖啡厅交换照片，我会带上橘猫那张。' : scene.choices[0]
      scene.result = await respond(user,branch,action)
      scene.action = action
      console.log(action, scene.result.reaction, scene.result.agreement)
    }
  }
  assert.equal(branch.moments.filter(m => m.result.diary).length, 7)
  assert.equal(branch.moments.find(m => m.day === 3).place,'咖啡厅')
  assert.equal(branch.moments.find(m => m.day === 3).channel,'见面')
  const last = branch.moments.at(-1).result
  assert(last.ending && last.review)
  console.log(last.ending, last.review)
  })
} finally {
  db.close()
}
