import type { Moment, Place, Result, SavedBranch, Scene, Skill, Limit, Ending } from './model'

const details: Record<Place,string> = {
  书店:'风翻动着门口的书页', 校园:'下课铃在树梢间散开', 咖啡厅:'咖啡杯旁的光斑慢慢移动',
  江边:'一艘渡船驶向对岸', 夜晚房间:'窗外亮起了零星的灯'
}

const conversations = [
  ['最近有什么事让你一想起来就笑？', '我昨天拍到一只打哈欠的猫。你喜欢小动物吗？', '我想了一下，可能是现在。你呢？'],
  ['你会为了什么事情特意早起？', '想早点出门拍晨光，街上很安静。', '很少早起。听起来你有故事想分享？'],
  ['突然空出一个下午，你会做什么？', '我会出去走一圈，也想听听你的计划。', '我想留点时间给自己，把喜欢的书看完。'],
  ['我手里还有事，晚点再聊好吗？', '好，等你方便。我也去忙自己的事。', '当然，今天先到这儿也行。'],
  ['有时候我觉得消息太多了，回不完。', '谢谢你告诉我。不用急着回我。', '你比较喜欢怎样的联系频率？'],
  ['你有没有想开口，又怕说错话的时候？', '有，现在也有点紧张，想慢慢讲。', '有。你最近也有这样的感受吗？'],
  ['这一周，你最想留住哪一刻？', '我喜欢我们能自在地说出心里话。', '想留住安静的时候，也谢谢你听我说。'],
]
const followups = [
  ['如果只选一个词形容今天，你会选什么？','好奇。我发现还有很多想了解的事。','自在。今天我给自己留了些时间。'],
  ['刚才聊到的事，你愿意多说一点吗？','我有点怕冷场，有时会不自觉地着急。','谢谢你愿意听，想先让我理一理。'],
  ['那我们今天先聊到这里？','好，今天聊得挺开心。','嗯，你也好好休息。'],
]
const reflections = [
  '我真正想练习什么？','今天我想给自己留多少时间？','我能从这段经历里学到什么？',
  '如果放下手机，我最想做什么？','哪些事情是我能决定的？','我愿意对自己说一句什么话？','下一周，我想怎样对待自己？'
]
const eventLines = {
  日常:['今天的小插曲，你遇到过吗？','我想听听后来怎么样了。','我也有一件小事想分享。'],
  机会:['你觉得怎么样？','我有兴趣，可以多说说吗？','我先看看自己的安排，晚点给你答复。'],
  考验:['刚刚有点突然，我想缓一缓。','没关系，你慢慢来。','我明白了，先把手头的事处理好。'],
  转折:['有些话我想慢慢讲清楚。','好，我先听你说。','我有点意外，给我一点时间消化好吗？'],
  特殊:['想把这一刻记下来。','我也觉得很珍贵。','想听听，这让你想起什么了？']
}

export function demoScene(branch: SavedBranch, setting: Omit<Moment,keyof Scene>, prompt?: string): Moment {
  const { place, day, channel, category } = setting
  const { recent, goal, personality } = branch.background
  const last = branch.moments.at(-1)
  const index = branch.moments.filter(m => m.day === day && !m.eventId).length
  const memory = last ? '你想起上一次说的「' + last.action?.slice(0,36) + '」。' : '你想起最近的事「' + recent.slice(0,52) + '」。'
  const narration = details[place] + '。' + (prompt || memory)
  if (channel === '独处') {
    return { ...setting, narration, line:reflections[day-1], face:'平静',
      choices:['把心里话写进日记，留给自己', '放下手机，完成今天的计划'] }
  }
  let lines = conversations[day-1]
  if (category) lines = eventLines[category]
  else if (index) lines = followups[(day + index) % followups.length]
  else if (day === 1 && /摄影|照片|相机/.test(recent)) {
    lines = ['你也喜欢摄影吗？', '我很喜欢拍日落，你呢？', '刚开始接触，想听听你的推荐。']
  }
  const [line,...choices] = lines
  const shy = /慢热|内向/.test(personality)
  return {
    ...setting, narration: last ? narration : narration + '你想练习「' + goal.slice(0,32) + '」。',
    line, choices, face:category === '考验' ? '低落' : category === '特殊' ? '开心' : shy ? '平静' : '微笑'
  }
}

const feedback: Record<Skill,string> = {
  表达能力:'说出具体经历让对方更容易接话。试着补充一个你当时的感受。',
  倾听能力:'你给她留出了表达的机会。接下来可以用自己的话确认听到的重点。',
  情绪稳定:'催促容易让人有压力。可以先停下来，分清自己的担心和已经发生的事。',
  社交勇气:'你主动打开了话题，接下来也要给对方自由选择的空间。',
  边界意识:'你留意到了相处的节奏。给对方空间时也可以说清自己的安排。',
  自我管理:'你把注意力放回了自己的生活。给这个计划安排一段具体的时间吧。'
}

function assess(action:string): Skill {
  if (/必须|凭什么|不准|快回|非要/.test(action)) return '情绪稳定'
  if (/尊重|方便|不急|打扰|空间|休息|慢慢来|不用急/.test(action)) return '边界意识'
  if (/听|感受|说说|后来|你呢|你觉得/.test(action)) return '倾听能力'
  if (/计划|日记|放下|自己|安排/.test(action)) return '自我管理'
  if (/邀请|一起|喜欢|分享|兴趣|好奇/.test(action)) return '社交勇气'
  return '表达能力'
}

function outcome(branch:SavedBranch, limit:Limit, action:string): Ending {
  if (limit === '暂停联系') return '和平告别'
  if (limit === '朋友' || /做朋友|当朋友/.test(action)) return '成为朋友'
  if (limit === '拒绝邀约' || /日记|自己的计划/.test(action)) return '自我成长'
  if (branch.background.stage === 'dating') return '相互喜欢'
  return '继续了解'
}

export function demoResult(branch: SavedBranch, action: string, closing: boolean, final: boolean, previous:Limit): Result {
  const moment = branch.moments.at(-1)!
  const solo = moment.channel === '独处'
  const skill = assess(action)
  const pressure = skill === '情绪稳定'
  const limit = pressure ? '暂停联系' : previous
  const replies: Record<Skill,string> = {
    表达能力:'我记住了，原来你是这样想的。',
    情绪稳定:'我不喜欢被催。请先不要再联系我了。',
    倾听能力:'谢谢你愿意听。让我想想怎么说。',
    边界意识:'嗯，谢谢你理解。这样我会轻松些。',
    社交勇气:'听起来挺有意思啊。我也想试试。',
    自我管理:'好呀，先照顾好你自己的安排。'
  }
  let reaction = replies[skill]
  if (solo) reaction = '你留意到自己的呼吸平稳下来，给这个念头留了一点余地。'
  else if (!pressure && /一起去|约你|一起看/.test(action)) {
    reaction = previous === '正常' ? '我想先看看时间，确定了再告诉你，好吗？' : '这次我还是想自己安排。'
  }
  const memory = `${moment.title}时，你选择了“${action.slice(0, 44)}”`
  const first = branch.moments[0]
  return {
    reaction, face: solo ? '平静' : pressure ? '认真' : '微笑', memory, skill, feedback:feedback[skill],
    limit, agreement: branch.moments.at(-2)?.result?.agreement ?? '',
    diary: closing ? `今天从「${branch.moments.find(m => m.day === moment.day)!.title}」开始。${memory}。${reaction}` : '',
    ending: final ? outcome(branch, limit, action) : undefined,
    review: final ? `你想练习「${branch.background.goal}」。从第一天的「${first.action?.slice(0,45)}」到今天的「${action.slice(0,45)}」，你试过了不同的表达。${feedback[skill]}` : undefined,
  }
}
