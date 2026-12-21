import { randomInt } from 'node:crypto'
import type { Background, Category, Limit, Period, Place, SavedBranch } from './model'

type Event = {
  id: string
  category: Category
  title: string
  prompt: string
  place?: Place
  period?: Period
  match?: RegExp
  private?: boolean
  rain?: boolean
  close?: boolean
}

const events: Event[] = []
function group(category: Category, items: Omit<Event, 'category'>[]) {
  for (const item of items) events.push({ ...item, category })
}

group('日常', [
  { id:'song', title:'耳机分你一半', prompt:'她发来一首单曲，说前奏很好听。' },
  { id:'lunch', title:'食堂的队伍', place:'校园', period:'白天', prompt:'午饭时碰巧排到同一队，她还在纠结吃什么。' },
  { id:'cover', title:'同一排书架', place:'书店', prompt:'她拿起一本封面奇怪的书，问你有没有读过。' },
  { id:'milk', title:'咖啡拉花', place:'咖啡厅', prompt:'她拍下歪歪扭扭的拉花，笑着让你猜像什么。' },
  { id:'cat', title:'桥边的猫', place:'江边', prompt:'一只橘猫在长椅上睡着了，她压低声音。' },
  { id:'exam', title:'考前一晚', match:/考试|复习|答辩/, prompt:'她记得你们聊过考试，问准备得如何。' },
  { id:'late', title:'很迟的回复', period:'夜晚', prompt:'忙了一整天，她终于回复了早些时候的消息。' },
  { id:'food', title:'家乡味道', prompt:'一张家乡小吃的照片，让她聊起小时候。' },
  { id:'habit', title:'换了一条路', prompt:'她提到最近开始绕远走路回家，想给自己放空的时间。' },
  { id:'rain', title:'檐下躲雨', rain:true, prompt:'突然落雨，她说没带伞，正在等雨小一点。' },
  { id:'post', title:'半张照片', prompt:'她发来一张只有半个天空的照片，想让你猜她看见了什么。' },
  { id:'draft', title:'未发出的草稿', private:true, prompt:'翻到一段没发出去的文字。你现在会怎么改写它？' },
  { id:'quiet', title:'一个人的歌单', private:true, prompt:'随机播放到一首熟悉的歌。你想为今天留下一句什么话？' },
])
group('机会', [
  { id:'photo', title:'光影展', match:/相机|摄影|拍照|照片/, prompt:'她想起上次聊过的照片，分享了周末摄影展的海报。' },
  { id:'band', title:'小型演出', match:/耳机|音乐|吉他|歌|钢琴/, prompt:'你们提过的音乐风格，出现在一场小演出的曲目单上。' },
  { id:'sport', title:'意外的队友', match:/跑步|运动|健身|球/, prompt:'她在找周末运动搭子，问你平时喜欢什么强度。' },
  { id:'recommend', title:'交换书单', place:'书店', prompt:'她问如果只推荐一本书，你会挑哪本。' },
  { id:'fair', title:'校园集市', place:'校园', prompt:'社团摊位需要两位临时志愿者，她有点想试试。' },
  { id:'dessert', title:'新口味', place:'咖啡厅', prompt:'店员邀请试吃甜品，她想知道你喜欢什么口味。' },
  { id:'walk', title:'再走一小段', place:'江边', period:'黄昏', prompt:'天快黑了，她问你要不要一起走到下一个路口。' },
  { id:'tip', title:'一件小事', prompt:'她遇到一个小难题，询问你是否方便听她讲讲。' },
  { id:'film', title:'散场之后', prompt:'她刚看完一部电影，想听听你对开放式结局的看法。' },
  { id:'plan', title:'周末的空白', prompt:'她说周末空出半天，问你最近怎么安排休息。' },
  { id:'meet', title:'熟悉的新朋友', prompt:'共同朋友组织小聚，她问你会不会去。' },
  { id:'learn', title:'新的兴趣', private:true, prompt:'一门期待很久的体验课开放了。你想为自己腾出时间吗？' },
  { id:'ask', title:'主动一次', private:true, prompt:'朋友邀你参加一个陌生的小组，你想怎样介绍自己？' },
])
group('考验', [
  { id:'delay', title:'临时加班', prompt:'她说今天突然忙起来，没办法继续聊了。' },
  { id:'silence', title:'空白的十秒', prompt:'上一个话题告一段落，安静了好一会儿。' },
  { id:'joke', title:'玩笑的分寸', prompt:'她提到自己不喜欢被朋友当众开玩笑。' },
  { id:'stress', title:'先听我说', prompt:'她说自己今天很累，暂时不想听任何建议。' },
  { id:'queue', title:'没有空位', place:'咖啡厅', prompt:'店里突然满座，她有些不耐烦。' },
  { id:'phone', title:'响起的电话', prompt:'你接到一个必须处理的工作电话，她还没说完。' },
  { id:'lost', title:'迟到的公交', rain:true, prompt:'雨势变大，她的末班车也晚点了。' },
  { id:'group', title:'第三个人', prompt:'有朋友突然加入你们的对话，气氛微妙起来。' },
  { id:'compare', title:'不同的节奏', prompt:'她说她不习惯随时回复消息，担心被误解。' },
  { id:'misread', title:'那句话', match:/玩笑|哈哈|误会|对不起|道歉/, prompt:'她想重新确认先前那句话的意思。' },
  { id:'deadline', title:'明天的截止日', private:true, prompt:'明天有件要紧的任务，你却总是分神看手机。' },
  { id:'pressure', title:'朋友的起哄', private:true, prompt:'朋友在群里追问你们的关系，你想怎样保护双方的隐私？' },
  { id:'rumor', title:'不确定的消息', private:true, prompt:'有人告诉你一条未经证实的传闻。你打算如何处理自己的不安？' },
])
group('转折', [
  { id:'space', title:'留些空间', prompt:'她希望最近少一些消息，给自己多一点时间。' },
  { id:'future', title:'另一座城', prompt:'她得到了一次去外地发展的机会，还没决定。' },
  { id:'honest', title:'终于说起', close:true, prompt:'她问起你对这段相处的期待。' },
  { id:'trust', title:'小小的秘密', close:true, prompt:'她谈到一件不愿公开的心事，希望你保密。' },
  { id:'distance', title:'远与近', close:true, prompt:'她觉得最近联系的节奏变了，想和你说清楚。' },
  { id:'repair', title:'再谈一次', match:/误会|吵|生气|矛盾|道歉/, prompt:'她愿意再谈一次之前的矛盾，希望你先听完。' },
  { id:'past', title:'旧日来信', close:true, prompt:'她提到过去一段关系给自己留下的遗憾。' },
  { id:'doubt', title:'不同的答案', prompt:'聊到未来，她发现你们对生活的期待很不一样。' },
  { id:'busy', title:'突然的行程', prompt:'她临时接到出差通知，想和你商量接下来几天的安排。' },
  { id:'self', title:'自己的选择', private:true, prompt:'你收到一个难得的机会，却要为此调整生活安排。你最在乎什么？' },
  { id:'letter', title:'写给明天', private:true, prompt:'再次读到过去的约定，你决定为下一段生活写下一条原则。' },
])
group('特殊', [
  { id:'meteor', title:'流星划过', period:'夜晚', prompt:'她从窗边看到一颗流星，发来一条很短的语音。' },
  { id:'ticket', title:'旧书里的车票', place:'书店', prompt:'旧书里掉出一张多年前的车票，她猜起原主人的故事。' },
  { id:'light', title:'晚霞的颜色', period:'黄昏', prompt:'她想用一个词形容今天的晚霞，邀请你一起想。' },
  { id:'gift', title:'一枚书签', close:true, prompt:'她给你做了枚手工书签，想知道你会夹在哪本书里。' },
  { id:'piano', title:'窗外的琴声', prompt:'一阵钢琴声响起，她停下话头听了一会儿。' },
  { id:'bird', title:'远来的白鹭', place:'江边', prompt:'白鹭掠过水面，她下意识和你分享这一刻。' },
  { id:'flower', title:'风中的花瓣', place:'校园', prompt:'风吹落一阵花雨，她忍不住笑了。' },
  { id:'echo', title:'记得的细节', close:true, prompt:'她记起你们聊过的一件具体的小事，又提了起来。' },
  { id:'window', title:'雨后的虹', private:true, prompt:'一道彩虹出现在天边，你想给今天的自己留张怎样的照片？' },
  { id:'record', title:'一年前的今天', private:true, prompt:'相册推送了一年前的照片。今天的你，有什么想对那时的自己说？' },
  { id:'sun', title:'藏起来的阳光', private:true, prompt:'阳光正好落在你的手背上。除了这段关系，你还想认真做哪件小事？' },
  { id:'wish', title:'一颗星的距离', private:true, prompt:'看到有人收集心愿，你想匿名写下什么愿望？' },
  { id:'pause', title:'慢下来', private:true, prompt:'晚风拂过脸颊，你想暂时放下哪一件让自己紧张的事？' },
  { id:'note', title:'旧笔记', private:true, prompt:'你翻到一条旧备忘，想给以前的自己留句话。' },
  { id:'receipt', title:'口袋里的小票', private:true, prompt:'口袋里的一张旧小票让你想起独自度过的一个愉快下午。你想再为自己安排点什么？' },
  { id:'breathe', title:'留一分钟', private:true, prompt:'耳机突然没电，周围的声音一下子清楚起来。你察觉到自己正带着什么情绪？' },
])

export function initialLimit(info: Background): Limit {
  const context = info.past + info.recent
  if (info.stage === 'ended' || /(?:别|不要|不想|不再)(?:再|主动|和我|跟我)?(?:联系|找我|打扰)|拉黑|断联|不想被打扰/.test(context)) return '暂停联系'
  if (/只(?:想|能)?(?:做|当)朋友|还是做朋友/.test(context)) return '朋友'
  if (/拒绝.{0,6}(见面|邀请|邀约)|不想见面|不想约|拒绝了我/.test(context)) return '拒绝邀约'
  return '正常'
}

export function drawEvent(branch: SavedBranch, place: Place, period: Period, limit: Limit, excluded: string[], raining = false, promised = false) {
  const { moments, background } = branch
  const today = branch.schedules.length
  const context = [background.past, background.recent, ...moments.map(m => [m.line,m.action,m.result?.memory].join(' '))].join(' ')
  const close = ['dating', 'ambiguous'].includes(background.stage) || moments.length >= 6
  const used = new Set([...excluded, ...moments.map(m => m.eventId)])
  const previous = moments.at(-1)?.result
  const quiet = /慢热|内向|害羞|安静/.test(background.personality)
  const candidates = events.filter(event => {
    if (used.has(event.id) || (event.place && event.place !== place) || (event.period && event.period !== period)) return false
    if (promised && (event.private || /消息|发来|语音|回复|手机/.test(event.prompt))) return false
    if (raining && ['light','sun','meteor','window'].includes(event.id)) return false
    if (period === '夜晚' && ['sun','window','lunch','fair','bird'].includes(event.id)) return false
    if (event.id === 'lost' && period !== '夜晚') return false
    if (event.id === 'rain' && raining) return false
    if (event.category === '转折' && moments.some(m => m.day === today && m.category === '转折')) return false
    if (event.close && (!close || limit !== '正常')) return false
    if (event.match && !event.match.test(context)) return false
    if (limit === '暂停联系' && !event.private) return false
    if (limit === '拒绝邀约' && event.place && !event.private) return false
    if (limit !== '正常' && ['plan','meet','walk','honest','gift'].includes(event.id)) return false
    if (previous?.agreement && ['plan','busy','meet','delay'].includes(event.id)) return false
    if (quiet && ['group','meet'].includes(event.id)) return false
    return true
  })
  const pool = candidates.flatMap(event => {
    const weight = event.match ? 10 : event.place || event.period ? 6 : event.private && limit === '正常' ? 1 : 3
    return Array<Event>(weight).fill(event)
  })
  return pool.length ? pool[randomInt(pool.length)] : undefined
}
