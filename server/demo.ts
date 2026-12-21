import type { PersonaConfig, PracticeReport, ReportDimension, ToneId } from './types'
import { REPORT_DIMENSIONS } from './types'

/**
 * 演示模式：没有配置 DEEPSEEK_API_KEY 时使用。
 * 全部内容都明确标注为示例思路，不冒充真实模型分析。
 */

type Advice = {
  guesses: string[]
  donts: string[]
  replies: { text: string; when: string }[]
  next: string[]
}

function detectAdvisorCategory(message: string): string {
  const text = message.replace(/\s+/g, '')
  if (/自杀|不想活|活着没意思|伤害自己|割腕|跳楼|结束生命|杀了|弄死|报复|同归于尽/.test(text)) return 'safety'
  if (/^(你好|嗨|hi|hello|晚上好|早上好|在吗|哈喽|嗨嗨)[!！。.~～?？]*$/i.test(text)) return 'greet'
  if (/生气|哄|吵架|冷战|道歉|闹别扭|矛盾|冷静一下|不理我|翻旧账/.test(text)) return 'conflict'
  if (/被拒|拒绝了我|好人卡|做朋友|不合适|不想谈恋爱|没感觉|不喜欢我|把我删|拉黑/.test(text)) return 'rejection'
  if (/冷淡|不回消息|不回我|已读|回得?(很|特别|比较|有点)?慢|回消息.{0,6}慢|只回|不主动|敷衍|变冷|一个嗯|回了个?哦/.test(text)) return 'cold'
  if (/累|难过|哭|烦|委屈|安慰|伤心|压力|崩溃|焦虑/.test(text)) return 'tired'
  if (/邀约|邀请|约她|约出来|怎么约|见面|周末|改天|约了|约不/.test(text)) return 'invite'
  if (/开场|开场白|加好友|刚加|第一句|加到微信|怎么开口|聊天记录|不知道聊什么|聊天.*(冷场|没话题)/.test(text)) return 'opener'
  if (/吃醋|对谁都好|对每个女生|在干嘛|哈哈哈|随便|好看吗|新发型|发照片/.test(text)) return 'flirt'
  return 'general'
}

const adviceMap: Record<string, Advice> = {
  cold: {
    guesses: [
      '她最近可能真的忙或累，暂时没精力展开。',
      '可能有一件具体的事让她不舒服——回看一下最近有没有爽约、敷衍、回得很慢。',
      '也可能她在降温或观察你。先看整体：她是一直这样，还是最近才变。',
    ],
    donts: [
      '连发「你怎么了？」「我又哪里错了？」「你是不是不想理我？」',
      '阴阳怪气、赌气不回，或者反复测试她。',
    ],
    replies: [
      { text: '「我感觉你这两天好像有点累，或者有点不太想聊。是我哪里让你不舒服了吗？可以直接跟我说。」', when: '你心里有具体怀疑时，认真地问一次。' },
      { text: '「不着急回，你先忙。等你想聊了再找我～」', when: '没有明确触发点，或者她确实在忙。' },
      { text: '「好，那你先休息。晚点我再来跟你分享个好玩的事。」', when: '想给空间，又不想显得冷掉。' },
    ],
    next: ['回想最近一两天有没有说错话或爽约的事。', '确认一次后就给空间，不要刷屏。', '把注意力放回自己的生活节奏。'],
  },
  conflict: {
    guesses: [
      '她可能觉得某件具体的事没被认真对待。',
      '她现在的情绪可能很满，需要先被听见，而不是被说服。',
      '她可能在确认你会不会留下来处理，而不是逃开。',
    ],
    donts: ['「我又怎么了？」「你至于吗？」——急着自证或否定她的感受。', '「行行行我错了还不行吗？」——空泛的道歉比不道歉更让人失望。'],
    replies: [
      { text: '「我想先听你说。是不是刚才/昨天那件事，让你觉得我没有站在你这边？」', when: '你还不确定她到底为什么生气时。' },
      { text: '「对不起，这件事是我的问题。你当时肯定很失望。我想听你说说，你最难受的是哪一部分？」', when: '你已经知道具体哪里做错了。' },
      { text: '「我知道你现在可能还不想原谅我。没关系，我先陪你把情绪缓下来，我们再慢慢说。」', when: '她还在气头上，不要逼她立刻和好。' },
    ],
    next: ['先放下解释，问一个关于她感受的具体问题。', '道歉不要加「但是」，不逼她马上原谅。', '别用礼物、转账去堵嘴。'],
  },
  tired: {
    guesses: [
      '她可能想要一点关心和陪伴，不一定是立刻要解决方案。',
      '可能想倾诉；也可能真的没力气打字了。',
      '她可能希望你注意到，她今天过得不容易。',
    ],
    donts: ['「谁不累啊，我也累。」——比较谁更惨。', '「多喝热水」「早点睡」「别想太多」——像结束对话的模板。'],
    replies: [
      { text: '「辛苦了。今天是怎么累成这样？想吐槽两句吗？」', when: '先接住她的情绪，给她一个开口的台阶。' },
      { text: '「我在。你想说我就听，不想说我就陪你待会儿。」', when: '她可能没力气长聊时。' },
      { text: '「先别撑着了，要不要我给你点份热的？或者你先骂两句，我负责听着。」', when: '关系已经比较亲近，可以给具体照顾时。' },
    ],
    next: ['先听完，再问：「你想让我听着，还是一起想办法？」', '少讲道理，多一个具体的小行动。', '如果自己也没电了，坦诚说，不必硬演。'],
  },
  rejection: {
    guesses: [
      '她可能确实认真考虑过，觉得不合适。',
      '也可能是在用比较温和的方式拒绝；至少现在，她的答案更接近「不」。',
      '这不代表你整个人不好，也不代表你需要更「会套路」。',
    ],
    donts: ['「我哪里不好？我可以改！」', '「我等你，多久都行」——把等待变成对方的负担。', '继续每天发消息、送东西，把「坚持」当深情。'],
    replies: [
      { text: '「谢谢你愿意直说。说实话我有点失落，但我也尊重你的想法。以后就当朋友吧。」', when: '她明确说了做朋友/不合适时。' },
      { text: '「好，我明白了。谢谢你没有吊着我。」', when: '答案已经很清楚，简短地结束。' },
      { text: '「好。我可能需要一点时间缓一缓，不是怪你。」', when: '你需要一点空间消化时。' },
    ],
    next: ['接受这个答案，不再追问「为什么」。', '被拒绝不等于你不够好；找朋友聊聊，别一个人反复琢磨。', '把注意力慢慢放回自己的生活。'],
  },
  invite: {
    guesses: [
      '她可能需要一个具体、轻松的邀约，而不是一句笼统的「有空吗」。',
      '她也许还没准备好单独见面，需要更多安全感。',
      '看她平时的主动性：愿不愿意延伸话题、有没有主动找你。',
    ],
    donts: ['「你什么时候有空？我等你。」——把压力全给她。', '「就吃个饭能耽误多久？」——贬低她的时间。', '被拒后连问三天：周日呢？下周呢？——只会更尴尬。'],
    replies: [
      { text: '「听说那个展这周末结束，我打算周六下午两点去看。你不是也喜欢那个画师吗？要不要一起？大概逛两小时，不方便也没关系。」', when: '有共同兴趣时，具体时间 + 时长可控 + 可拒绝。' },
      { text: '「你推荐的那家奶茶店我还没去过。这周末想不想一起去尝尝？我请你，喝完附近还能逛逛。」', when: '想约得轻量、自然一点时。' },
      { text: '「好，那你先忙。等你之后有空了，我们再去喝杯咖啡～」', when: '她拒绝或说最近忙时。' },
    ],
    next: ['邀约 = 具体事由 + 具体时间 + 可拒绝。', '一次被拒就停一停，不要连约。', '用直接、自然的邀请，代替「测试」和试探。'],
  },
  opener: {
    guesses: [
      '她可能也在看你怎么开口，但太突然、太查户口或太油腻会让她防备。',
      '共同经历和公开兴趣，是最自然的抓手。',
      '她回得冷不一定针对你，也可能只是不知道怎么接。',
    ],
    donts: ['「在吗？」——没有信息量。', '「美女，有男朋友吗？」——太冒犯。', '一次连发好几个私人问题，像做笔录。'],
    replies: [
      { text: '「嗨～今天聚会你推荐的那家奶茶真不错，我回去路上还惦记着。你是第一次去那边吗？」', when: '你们有共同经历时。' },
      { text: '「嗨，我是今天坐你对面的那个。刚看到你也在看那个展，上次那场我错过了，你去看了吗？」', when: '你了解她的一点公开兴趣时。' },
      { text: '「嗨，我是××的朋友。他说你也做设计，最近正好想请教你个事，就来认识一下。先不打扰你～」', when: '有共同朋友时，先说明来意更让人安心。' },
    ],
    next: ['用共同场景 / 公开兴趣开头。', '一句话只问一件事，多给对方可接的细节。', '对方回得短，就先收住，别连发。'],
  },
  flirt: {
    guesses: [
      '她可能有点在意你，想确认自己在你这里是不是特别的。',
      '也可能只是带点防备的玩笑或试探。',
      '不要急着赌咒发誓，也别故意开玩笑否认。',
    ],
    donts: ['「对啊，我对谁都这样。」——玩笑可能刺中她的不安。', '「你管得着吗？」——太冲。', '「我只对你一个人好！」——说得太满反而像口号。'],
    replies: [
      { text: '「哪有，我平时话没这么多。大概是跟你聊天才这么起劲。」', when: '气氛轻松、她带点半开玩笑时。' },
      { text: '「我对朋友都算真诚，但会想约出来、想多了解的人，还真的就你一个。」', when: '你想认真回应、给她一点确定感时。' },
      { text: '「你是不是有点在意呀？有点开心。放心，我不搞对谁都一样的暖男做派。」', when: '你们已经比较暧昧、可以轻松调侃时。' },
    ],
    next: ['用一致的行动证明，不靠空口发誓。', '不要故意让她吃醋来「测试」她。', '接住她的试探，别急着防御。'],
  },
  general: {
    guesses: [
      '仅凭这一句话，还很难判断她具体在想什么；先别急着下结论。',
      '先分清：什么是她实际说的话，什么是你脑补出来的意思。',
      '同一个信号在不同关系阶段、不同情境下，含义可能不一样。',
    ],
    donts: ['还没弄明白情况就发一大段质问或表白。', '只凭一个「哦」「随便」就认定她不喜欢你。'],
    replies: [
      { text: '「我想先多了解一点。你愿意说说她的原话、之前发生了什么，还有你们现在的关系阶段吗？」', when: '信息不足时，先问清楚情况。' },
      { text: '「我感觉你好像有点不开心，是我刚才的话让你不舒服了吗？」', when: '她似乎情绪不对，但你还不知道该不该确认。' },
      { text: '「不着急，我听着呢。你想怎么说都行。」', when: '她看起来想倾诉，却还没组织好语言。' },
    ],
    next: ['把她说的原话和你猜的意思分开写下来。', '用「观察 + 猜测 + 询问」温和确认一次。', '先接住情绪，再给建议。'],
  },
}

const toneOpeners: Record<ToneId, string[]> = {
  coach: ['先稳住，我们直接看关键。', '别急，先按顺序来。'],
  savage: ['兄弟，先把手从发送键上拿开。', '先停一下，别自己脑补一整部剧。'],
  gentle: ['能感觉到你很在意这件事，我们慢慢来。', '我在，先别太责怪自己。'],
}

export function demoAdvisorReply(input: {
  message: string
  tone: ToneId
  relationshipName?: string
  relationshipStageName?: string
}): string {
  const category = detectAdvisorCategory(input.message)
  if (category === 'safety') {
    return [
      '**先停下来，安全最重要。**',
      '',
      '如果她（或你）正面临自伤、暴力或生命危险，请立刻联系身边可信任的人，或拨打 **110 / 120**。出现伤害自己的念头时，请联系当地的心理援助热线或医疗机构，不要一个人扛。',
      '',
      '这件事不适合用「怎么回消息」来解决。先确认彼此的人身安全，再谈关系。',
    ].join('\n')
  }
  if (category === 'greet') {
    return [
      '晚上好，我在。',
      '',
      '今天想从哪件事说起？可以是：她哪句话让你摸不着头脑、你不知道怎么回，或者你正想约她出去。你讲得越具体，我能帮得越准。',
      '',
      '> 演示模式：还没有接入大模型。配置 DeepSeek Key 后，这里会结合你的档案做个性化分析。',
    ].join('\n')
  }

  const advice = adviceMap[category] ?? adviceMap.general
  const opener = toneOpeners[input.tone]?.[category.length % 2] ?? toneOpeners.coach[0]
  const nameNote = input.relationshipName ? `和「${input.relationshipName}」` : ''

  const lines: string[] = []
  lines.push('> **演示模式** · 还没有配置 DeepSeek Key。下面是一份示例思路，不是对她真实心理的判断。')
  lines.push('')
  lines.push(`${opener}${nameNote ? `先只看${nameNote}这件事本身。` : ''}`)
  lines.push('')
  lines.push('**她可能在经历什么**')
  for (const g of advice.guesses) lines.push(`- ${g}`)
  lines.push('')
  lines.push('**先别这样回**')
  for (const d of advice.donts) lines.push(`- ${d}`)
  lines.push('')
  lines.push('**可以试试这样说**')
  for (const r of advice.replies) lines.push(`- ${r.text}  `)
  lines.push('')
  lines.push('**接下来**')
  for (const n of advice.next) lines.push(`- ${n}`)
  lines.push('')
  lines.push('> 可以把你们的聊天记录直接粘进来，或补一句你们的关系阶段，再来问我一次。')

  return lines.join('\n')
}

// ---------------------------------------------------------------------------
// 演练场 演示模式
// ---------------------------------------------------------------------------

const slowLines = [
  '嗯……我其实有点慢热，你一下子这么热情，我还有点不习惯。',
  '哈哈，还好啦。你平时周末一般做什么？',
  '感觉你挺会聊天的。不过我还想再多了解一下你。',
  '嗯，我在听。你继续说～',
]
const sunnyLines = [
  '哈哈哈你这人怎么这么好笑，然后呢然后呢？',
  '真的假的！你平时也这样吗？',
  '我跟你说，我今天也碰到一件超无语的事……',
  '好呀好呀，这个听起来很可以～',
]
const rationalLines = [
  '嗯，我明白你的意思。不过你自己是怎么想的？',
  '谢谢，不过我自己可以消化，不用特意安慰我。',
  '你说得有道理。我最近确实有点累，想先缓一缓。',
  '我更希望你直接告诉我你的想法，不用猜。',
]
const sensitiveLines = [
  '你刚才那句话，我其实有点在意……',
  '我也不知道是不是我想多了，就是觉得你好像有点敷衍我。',
  '你真的这么想吗？不是随口安慰我的吧？',
  '嗯……那你觉得，是我太敏感了吗？',
]
const hardLines: Record<string, string[]> = {
  slow: ['嗯。', '还好。', '我再看看吧。'],
  sunny: ['哈哈，是吗。', '然后呢？', '你要这么说，我也没办法。'],
  rational: ['嗯，我听到了。', '所以呢？', '你说得都对。'],
  sensitive: ['你每次都这样说。', '我想静一静。', '所以你觉得是我小题大做？'],
}

function pick<T>(arr: T[], index: number): T {
  return arr[((index % arr.length) + arr.length) % arr.length]
}

export function demoOpening(persona: PersonaConfig): string {
  if (persona.opening) return persona.opening
  const pool: Record<string, string[]> = {
    slow: ['嗨，你好呀～', '嗨……你好。'],
    sunny: ['嗨嗨！很高兴认识你呀～', '哈喽～在忙吗？'],
    rational: ['你好，我在的。', '嗨，你好。'],
    sensitive: ['嗨……你好呀。', '你好，我是通过朋友加到你的……'],
  }
  return pick(pool[persona.personalityId] ?? pool.slow, 0)
}

export function demoPracticeReply(
  persona: PersonaConfig,
  historyBeforeReply: { role: string; content: string }[],
  userMessage: string,
): string {
  const text = userMessage.trim()
  const userCount = historyBeforeReply.filter((m) => m.role === 'user').length
  const apologetic = /对不起|抱歉|不好意思|我错了|是我不好|没考虑到你|让你.{0,6}(失望|委屈|难过|难受)/.test(text)
  const dismissive = /至于吗|你想太多|你太敏感|你又怎么了|别闹了|行行行/.test(text)
  const caring = /辛苦|累了|理解|听你说|我在|陪你|想聊|想吐槽|委屈|难受|先休息|吃点|热的|想听/.test(text)
  const adviceish = /应该|早点睡|多喝|想开|别想太多|你要学会/.test(text)
  const pushy = /你到底|你什么时候有空|你为什么不回|是不是不想|你必須|你必须|在吗？.*在吗/.test(text)
  const invites = /周末|周六|周日|一起|约|奶茶|咖啡|展|市集|看电影|吃饭/.test(text)

  if (persona.presetId === 'short_reply') {
    if (apologetic) {
      if (text.length < 18) return pick(['嗯……你确定你知道我在不开心什么吗？', '你每次都是这句话。'], userCount)
      return pick(
        [
          '你终于说到点子上了。昨天我等到很晚，你一句「下次再去」就把我打发了。',
          '我听到了。但你上次也是这么说的。',
        ],
        userCount,
      )
    }
    if (dismissive) return '你觉得我是在闹脾气吗？'
    if (/忙|加班|临时|真的有事/.test(text)) return '你有你的事要忙，我理解。可你连一句提前的道歉都没有。'
    if (/展|看展|下次|周末/.test(text)) return '你还记得我们约好的是什么吗？'
    return pick(['嗯。', '哦。', '我现在不太想聊。'], userCount)
  }

  if (persona.presetId === 'cold_war' || persona.stage === 'conflict') {
    if (apologetic) {
      if (/尊严|面子|尊重|态度|感受/.test(text)) return '如果你真的听懂了，我想知道你觉得那句话错在哪里。'
      return '我听到了。但我现在还没完全缓过来。你知道我当时最难受的是什么吗？'
    }
    if (dismissive) return '你每次都觉得是我想太多。可我当时就坐在那儿，被朋友看着，特别难堪。'
    if (/你想怎样|你要我怎样|你想怎么样/.test(text)) return '我不是要你怎样，我是想听你说，你理解了我的感受。'
    return '我还是那句话，我难受的不是小事本身，是你当时的那个态度。'
  }

  if (persona.presetId === 'step_back' || persona.stage === 'cold') {
    if (/好|尊重|明白|知道|理解|不打扰|祝你/.test(text)) return '嗯，谢谢你愿意理解。我确实需要一点空间。'
    if (/为什么|是不是有别人|是不是我哪里不好|我可以改/.test(text)) return '不是你不好。只是我现在真的觉得有点压力，不想给你错误的期待。'
    return '嗯……我知道你对我很好。可是我现在能回应的真的不多。'
  }

  if (persona.presetId === 'tired') {
    if (caring) return '嗯……被你这么一说，好像真的没那么累了。'
    if (adviceish) return '我知道，可我现在就是很累，不想听大道理。'
    if (dismissive) return '我只是想跟你说说，不是想听你教训我。'
    return '还在公司呢。今天开了一天会，脑子要炸了。'
  }

  if (persona.presetId === 'invite') {
    if (pushy) return '我最近真的有点事，不想被一直问。'
    if (invites) return '可以呀。你打算什么时候去？'
    if (/探路|好喝|踩雷|桂花|奶绿/.test(text)) return '哈哈哈哈那你快去！踩雷了要告诉我。'
    if (/吃|干嘛|在干嘛/.test(text)) return '还没吃呢，准备随便对付一下。你呢？'
    return pick(sunnyLines, userCount)
  }

  if (persona.presetId === 'icebreak') {
    if (/桌游|桌游局|昨天/.test(text)) return '是呀，昨天玩得还挺开心的。你平时也喜欢玩桌游吗？'
    if (userCount <= 1) return '是呀，好巧～昨天玩得挺开心的。你平时周末一般干嘛？'
    return pick(slowLines, userCount)
  }

  // 自定义人设 / 其他情况：按性格和难度给通用但贴合语境的回复
  if (persona.difficulty === 'hard') {
    if (apologetic) return '我听到了。可是我还需要一点时间。'
    return pick(hardLines[persona.personalityId] ?? hardLines.slow, userCount)
  }
  const pools: Record<string, string[]> = {
    slow: slowLines,
    sunny: sunnyLines,
    rational: rationalLines,
    sensitive: sensitiveLines,
  }
  if (persona.difficulty === 'easy' && userCount > 0 && userCount % 3 === 2) {
    return pick(pools[persona.personalityId] ?? slowLines, userCount).replace(/[。～]$/, '～')
  }
  if (dismissive) return '你这么说我有点难过。'
  if (apologetic) return pick(['嗯……我听到了。谢谢你愿意认真说。', '你这么说，我心里好受一点了。'], userCount)
  return pick(pools[persona.personalityId] ?? slowLines, userCount)
}

export function demoHint(persona: PersonaConfig, lastUserMessage: string): string {
  const apologetic = /对不起|抱歉|我错了|不好意思/.test(lastUserMessage)
  if (apologetic) {
    return [
      '- 她可能还在等你听懂她的委屈，而不是等一句「我错了」。',
      '- 试着具体说出你做错了什么、对她造成了什么影响，再问一句：「你最难受的是哪一部分？」',
      '- 别踩的雷：急着问「你原谅我了吗」，或为自己找理由。',
    ].join('\n')
  }
  if (persona.stage === 'conflict' || persona.stage === 'cold') {
    return [
      '- 她可能更想确认你有没有真的听懂，而不是听你解释自己。',
      '- 你可以先接住：「听起来你挺失望的，最让你在意的是哪一部分？」',
      '- 别踩的雷：急着辩解、反问她为什么还在生气。',
    ].join('\n')
  }
  if (persona.presetId === 'tired' || /累|辛苦|加班/.test(lastUserMessage)) {
    return [
      '- 她可能不是要一个解决方案，而是想确认：你愿不愿意听她把今天说完。',
      '- 可以试着接一句：「听起来今天真的把你耗干了。最想吐槽哪一段？我听着。」',
      '- 别踩的雷：马上讲道理、比她更累、或者急着结束话题。',
    ].join('\n')
  }
  return [
    '- 她这句话背后，可能有情绪，也可能只是一个想继续聊的信号，别急着往坏处猜。',
    '- 先接住她的感受或细节，再问一个轻问题：「听起来你今天真的挺累的，想跟我说说吗？」',
    '- 别踩的雷：连续追问、立刻讲道理、把话题拉回自己。',
  ].join('\n')
}

function clamp(n: number): number {
  return Math.max(32, Math.min(93, Math.round(n)))
}

function countMatches(text: string, re: RegExp): number {
  const matches = text.match(re)
  return matches ? matches.length : 0
}

export function demoReport(
  persona: PersonaConfig,
  messages: { role: string; content: string }[],
): PracticeReport {
  const userMessages = messages.filter((m) => m.role === 'user').map((m) => m.content.trim())
  const herMessages = messages.filter((m) => m.role === 'assistant').map((m) => m.content.trim())
  const userText = userMessages.join('\n')
  const empathyHits = countMatches(userText, /听起来|辛苦|理解|难受|委屈|失望|生气|感受|不容易|我在|陪你|抱抱|想听|想聊|愿意/g)
  const badHits = countMatches(userText, /至于吗|多喝热水|别想太多|别哭了|行行行|随便你|你又怎么了|你太敏感|我早说过|在吗/g)
  const questions = countMatches(userText, /[?？]/g) + countMatches(userText, /(吗|呢)(?=[，。！～\s]|$)/gm)
  const hasApology = /对不起|抱歉|我错了|是我不好/.test(userText)
  const hasSpecific = /昨天|前天|刚才|当时|那句话|迟到|爽约|忘|答应/.test(userText)
  const hasNeedAsk = /你想|要不要|想听|想聊|需要我|你想让我/.test(userText)
  const controlling = countMatches(userText, /必须|你应该|听我的|为什么不回|查岗|不许/g)
  const avgLen = userMessages.length
    ? userMessages.reduce((s, m) => s + m.length, 0) / userMessages.length
    : 0

  const emotionScore = clamp(54 + Math.min(18, empathyHits * 3) + (hasNeedAsk ? 6 : 0) - Math.min(16, badHits * 4))
  const empathyScore = clamp(55 + Math.min(20, empathyHits * 4) + (hasNeedAsk ? 5 : 0) - badHits * 3)
  const clarityScore = clamp(60 + Math.min(14, avgLen >= 14 ? 14 : avgLen / 2) + (hasSpecific ? 6 : 0) - badHits * 2)
  const paceScore = clamp(62 + (questions >= 1 && questions <= 4 ? 8 : questions > 4 ? -8 : 0) + (hasNeedAsk ? 5 : 0))
  const boundaryScore = clamp(65 + (controlling ? -controlling * 6 : 4) + (hasApology ? 4 : 0) - Math.min(12, badHits * 2))
  const scores: Record<string, number> = {
    emotion: emotionScore,
    empathy: empathyScore,
    clarity: clarityScore,
    pace: paceScore,
    boundary: boundaryScore,
  }
  const comments: Record<string, [string, string, string]> = {
    emotion: [
      '这一轮里，你对她的情绪信号回应得还不多，先练「先听、先问」。',
      '你能接住一部分情绪，但还可以多说出她的感受，少一点猜测。',
      '你注意到了她的情绪信号，也愿意先问她的感受。',
    ],
    empathy: [
      '试着先回应她的感受，再表达你的想法。',
      '你有共情的意识，但有时会急着给建议或解释自己。',
      '你先接住了她的感受，没有急着辩解或讲道理。',
    ],
    clarity: [
      '少讲道理，多一点真诚、具体的表达。',
      '意思能懂，但可以更短、更具体一些。',
      '你的表达自然、具体，也不油腻。',
    ],
    pace: [
      '放慢一点，别连续追问或急着要一个答案。',
      '节奏还可以，记得一次只问一件事，别急着推进。',
      '推进的节奏自然，也给了她回应和退出的空间。',
    ],
    boundary: [
      '留意边界：别追问、别用付出去换回应。',
      '大部分时候有分寸，留意别替她做决定。',
      '你尊重她的节奏和选择，没有越界。',
    ],
  }
  const dimensions: ReportDimension[] = REPORT_DIMENSIONS.map((d) => {
    const score = scores[d.key]
    const band = score >= 78 ? 2 : score >= 58 ? 1 : 0
    return { key: d.key, name: d.name, score, comment: comments[d.key][band] }
  })
  const overall = clamp(Math.round((emotionScore + empathyScore + clarityScore + paceScore + boundaryScore) / 5))

  const highlights: { quote: string; why: string }[] = []
  const goodLine = userMessages.find(
    (m) => (empathyHits > 0 && /听起来|辛苦|理解|难受|委屈|抱歉|对不起|我在|陪你|想听|想聊|愿意/.test(m)) || hasApology,
  )
  if (goodLine) {
    highlights.push({
      quote: goodLine.slice(0, 120),
      why: '这句话先接住了她的感受，或者愿意真诚地承担自己的部分，这是很好的开始。',
    })
  }

  const improvements: { quote: string; issue: string; better: string; why: string }[] = []
  const quoted = (re: RegExp) => userMessages.find((m) => re.test(m)) ?? ''
  const q1 = quoted(/在吗/)
  if (q1) {
    improvements.push({
      quote: q1.slice(0, 80),
      issue: '「在吗」信息量太少，对方不知道该怎么接。',
      better: '「今天聚会你推荐的那家奶茶真不错，我回去还惦记着。你是第一次去那边吗？」',
      why: '用共同经历 + 具体细节开头，给她一个好接的球。',
    })
  }
  const q2 = quoted(/多喝热水|早点睡|别想太多|别哭了|至于吗|你太敏感/)
  if (q2) {
    improvements.push({
      quote: q2.slice(0, 120),
      issue: '这句话在否定或者轻轻扫过她的感受。',
      better: '「听起来你真的挺难受的。你想让我听你说说，还是一起想想办法？」',
      why: '先接住情绪、再问需要，比急着给结论或让她「别想」更有用。',
    })
  }
  const q3 = quoted(/行行行|我错了行了吧|随便你|你又怎么了/)
  if (q3) {
    improvements.push({
      quote: q3.slice(0, 120),
      issue: '带着火气的敷衍或反问，会把她推得更远。',
      better: '「我想先听你说。是什么让你觉得我不在乎你？」',
      why: '先放下自证和输赢，才能听到她真正难受的地方。',
    })
  }
  const lastQuote = (userMessages[userMessages.length - 1] ?? '').slice(0, 120)
  if (improvements.length < 2) {
    if (persona.stage === 'conflict') {
      improvements.push({
        quote: lastQuote,
        issue: '道歉或回应时，可以更具体地说出你理解到的感受和影响。',
        better: '「我听到了，那件事让你觉得不被尊重。是我当时没顾及你的感受，对不起。」',
        why: '具体承认她的感受，比急着解释自己或求原谅更有用。',
      })
    } else if (persona.stage === 'cold') {
      improvements.push({
        quote: lastQuote,
        issue: '面对她的退后，回应里可以少一点追问、多一点尊重。',
        better: '「好，我明白了。谢谢你愿意说清楚，我尊重你的想法。」',
        why: '把她的答案当真，也给自己保留体面。',
      })
    } else if (persona.stage === 'dating' && persona.presetId === 'tired') {
      improvements.push({
        quote: lastQuote,
        issue: '「辛苦了」之后，可以再把她的感受说得更具体一点。',
        better: '「听起来今天真的把你耗干了。最想吐槽哪一段？我听着。」',
        why: '先说出她的感受，再邀请她讲，比只说「辛苦了」更让她觉得被理解。',
      })
    } else {
      improvements.push({
        quote: lastQuote,
        issue: '可以更具体地接住她的情绪，而不是只回应字面意思。',
        better: '「听起来你真的很委屈。愿意多跟我说说，最让你难受的是哪一部分吗？」',
        why: '说出感受 + 邀请她多说一点，她才会觉得你在听。',
      })
    }
  }
  if (improvements.length < 2) {
    const nextTip =
      persona.stage === 'dating' && persona.presetId === 'tired'
        ? {
            issue: '关心之后，可以再给她一个轻一点的选择，而不是替她决定。',
            better: '「你想先骂两句，还是我陪你安静待会儿？都行。」',
            why: '把选择权还给她，关心才不会变成压力。',
          }
        : persona.stage === 'conflict'
          ? {
              issue: '修复时，别急着要一句「没关系」。',
              better: '「你现在还没完全缓过来也没关系，我想先听你说。」',
              why: '允许她还有情绪，是道歉之后更重要的一步。',
            }
          : persona.stage === 'cold'
            ? {
                issue: '她已经在后退时，不要再连发消息追问。',
                better: '「不着急回我。等你想说的时候，我都在。」',
                why: '给对方空间，比追着要一个答案更体面。',
              }
            : {
                issue: '可以多给她一个能轻松接住的小钩子。',
                better: '「你刚才说的那件事，我越想越觉得有意思。后来呢？」',
                why: '少一点连续提问，多抓住她话里的细节，对话会更自然。',
              }
    improvements.push({ quote: lastQuote, ...nextTip })
  }
  if (questions > 4) {
    improvements.push({
      quote: (userMessages.find((m) => (m.match(/[?？]/g) ?? []).length >= 2) ?? userMessages[0] ?? '').slice(0, 120),
      issue: '这一轮问得比较多，容易像查户口。',
      better: '「你刚才说的那件事，我越想越觉得有意思。后来呢？」',
      why: '少一点连续提问，多抓住她话里的细节，对话会更自然。',
    })
  }

  const thoughts = [
    { thought: '她在观察你听不听得懂她的情绪。', emotion: '试探' },
    { thought: '她有点失望，也在犹豫要不要继续说下去。', emotion: '失望' },
    { thought: '她感觉到你在认真听，防备稍微松了一点。', emotion: '稍微信任' },
    { thought: '她还在等你给出一个具体的、不是敷衍的回应。', emotion: '期待' },
  ]
  const herPicked = herMessages.filter(Boolean).slice(-4)
  const innerMonologue = (herPicked.length ? herPicked : ['（对话刚刚开始）']).slice(0, 4).map((moment, i) => ({
    moment: moment.slice(0, 100),
    thought: pick(thoughts, i + 1).thought,
    emotion: pick(thoughts, i + 1).emotion,
  }))

  const nextPlan: string[] = []
  const lowest = [...dimensions].sort((a, b) => a.score - b.score)[0]
  const nextByDim: Record<string, string[]> = {
    emotion: ['练一练情绪翻译：把她的一句话改写成「观察 + 两种可能」。', '下一次先别急着解释，先问一句：「你最在意的是哪一部分？」'],
    empathy: ['下一轮先说出她的感受：「听起来你挺难过的」，再问需要什么。', '把「但是 / 你应该」换成「同时 / 你想不想听听我的想法？」'],
    clarity: ['把最想说的那句话删到 30 字以内，只留具体的事实和感受。', '少用反问句，多说具体的话，不加「你每次都……」这样的概括。'],
    pace: ['一次只做一件事：先听、再确认、再提出一个小邀请或一个具体道歉。', '如果她回得短，先停一停，不要连续追问。'],
    boundary: ['当她说「不」或要空间时，只回一句「好，我尊重你」，然后停下来。', '提醒自己：主动可以，但不能用追问和付出去换回应。'],
  }
  const lowestTips = nextByDim[lowest.key] ?? nextByDim.empathy
  nextPlan.push(lowestTips[0])
  if (persona.stage === 'conflict') nextPlan.push('道歉时具体说出：你做错了什么 + 对她的影响 + 你以后会怎么改，不加「但是」。')
  else if (persona.stage === 'cold') nextPlan.push('如果她已经明确说不合适，练习体面地接受，不追问、不纠缠。')
  else if (persona.stage === 'dating') nextPlan.push('今天试一次「先问需要」：你想让我听着，还是想一起想办法？')
  else if (persona.stage === 'new' || persona.stage === 'ambiguous') nextPlan.push('下次分享后，给她留一个轻松的小钩子；聊得顺时，再顺势提一个具体的邀约。')
  nextPlan.push('回到秘籍里翻一遍《共情回应四步法》，用同一个预设再练一次。')

  const summary =
    overall >= 78
      ? '这一轮的表现挺稳的：你能接住她的感受，表达也自然。继续把这些变成习惯。'
      : overall >= 60
        ? '这一轮有亮点，也有马上可以改进的地方。把下面的一个点练熟，下一轮会更自然。'
        : '这一轮有些地方没接好，但这只是练习，不代表你不行。先挑一条建议，下一轮只改一个点。'

  return {
    overall,
    summary,
    dimensions,
    highlights: highlights.slice(0, 3),
    improvements: improvements.slice(0, 5),
    innerMonologue,
    nextPlan: nextPlan.slice(0, 4),
    generatedAt: new Date().toISOString(),
    demo: true,
  }
}
