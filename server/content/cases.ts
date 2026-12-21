export interface CaseMessage {
  from: 'me' | 'her' | 'note'
  text: string
  analysis?: string
  quality?: 'good' | 'risk' | 'neutral'
}

export interface ChatCase {
  id: string
  title: string
  subtitle: string
  stage: string
  tags: string[]
  intro: string
  messages: CaseMessage[]
  takeaways: string[]
  ask: string
}

export const chatCases: ChatCase[] = [
  {
    id: 'k01',
    title: '刚加上好友：从「在吗」到自然开场',
    subtitle: '同一段关系，两种开场，走向完全不同。',
    stage: '刚认识',
    tags: ['开场破冰', '聊天'],
    intro:
      '小岚是你上周在朋友桌游局认识的女生，昨天你加了她微信。第一句话，决定了这场聊天是「查户口」还是「有意思」。',
    messages: [
      { from: 'me', text: '在吗？', quality: 'risk', analysis: '信息量几乎为零，还迫使对方先回一句「在」。她会想：你想干嘛？' },
      { from: 'her', text: '在，怎么了？', quality: 'neutral', analysis: '她愿意回，是个不错的开始。' },
      { from: 'me', text: '你多大了？做什么工作？哪里人？', quality: 'risk', analysis: '查户口三连：一次问三个私人信息，像在填表。' },
      { from: 'her', text: '24，做设计的。', quality: 'neutral', analysis: '她只答不问——不是高冷，可能是不知道怎么接。' },
      { from: 'me', text: '哦哦，设计好啊，挺赚钱的吧', quality: 'risk', analysis: '「哦哦」显得没兴趣，谈钱又容易尴尬。' },
      { from: 'her', text: '还行吧。', quality: 'neutral' },
      { from: 'me', text: '那你平时喜欢干嘛？', quality: 'risk', analysis: '又是一道问答题。' },
      { from: 'her', text: '看看电影，逛逛街。', quality: 'neutral' },
      { from: 'me', text: '哦。', quality: 'risk', analysis: '对话死在这里：没有感受、没有分享、没有下一个接口。' },
      { from: 'note', text: '停一下。她不是高冷，只是这段对话里全是「你问她答」。现在，把时间倒回最开始——' },
      { from: 'me', text: '嗨～今天聚会你推荐的那家奶茶真不错，我回去路上还惦记着。你是第一次去那边吗？', quality: 'good', analysis: '共同经历 + 具体细节 + 一个轻问题。她在故事里，不是在被查户口。' },
      { from: 'her', text: '哈哈哈是吧！我常去，那家芋泥真的绝了', quality: 'good', analysis: '她笑了，还主动给了新细节「芋泥」——这就是可以接的球。' },
      { from: 'me', text: '芋泥我居然没买到，亏了。你平时还喜欢去哪家？我最近正愁周末没地方去。', quality: 'good', analysis: '接住细节 + 暴露一点自己 + 轻问题，不像在审问。' },
      { from: 'her', text: '我收藏了好几家，有一家舒芙蕾超好吃，下次可以带你试试', quality: 'good', analysis: '她开始主动分享，甚至说出「下次可以带你试试」。' },
      { from: 'me', text: '好，那我可记住了。周末有空的话，你带路，我请奶茶。', quality: 'good', analysis: '顺着她的话自然推进，有邀约的意思，也有余地。' },
      { from: 'her', text: '哈哈哈哈先看看你有没有表现好😂', quality: 'good', analysis: '进入暧昧的玩笑节奏。注意：这只是氛围，不代表已经确定什么。' },
    ],
    takeaways: [
      '开场白的任务不是「证明你有趣」，而是给对方一个好接的球。',
      '共同经历、公开兴趣、具体细节，是最自然的三个抓手。',
      '多陈述、轻提问、偶尔分享自己；连续问句容易像查户口。',
      '对方只答不问时，先检查是不是自己的问题方式太像填表。',
    ],
    ask: '把「在吗」改写成一句你自己的开场白，你会怎么说？',
  },
  {
    id: 'k02',
    title: '她说「今天好累」：讲道理还是接住她',
    subtitle: '她不一定需要解决方案，她先需要一个「我在」。',
    stage: '恋爱中·日常',
    tags: ['情绪安慰', '共情'],
    intro: '晚上十点，她发来一句「今天好累」。你刚好也忙了一天。接下来这段话，决定了她是更靠近你，还是把心门关上。',
    messages: [
      { from: 'her', text: '今天加班到这个点，我真的服了，领导又临时改需求😮‍💨', quality: 'neutral' },
      { from: 'me', text: '谁不累啊，我这边也忙了一天。', quality: 'risk', analysis: '比惨 + 否定了她的感受。' },
      { from: 'her', text: '嗯。', quality: 'neutral', analysis: '话变短了。' },
      { from: 'me', text: '你早点睡吧，多喝热水。', quality: 'risk', analysis: '模板式收尾：听起来像想赶紧结束对话。' },
      { from: 'her', text: '哦。', quality: 'neutral' },
      { from: 'note', text: '她不是要一个方案，也不是要比谁更累。她只是把一天积下来的情绪递给你，可你把它推开了。' },
      { from: 'me', text: '这么晚还在改啊……辛苦你了。是又在快要下班的时候改的吗？', quality: 'good', analysis: '先看见她的辛苦，再用具体问题打开话匣子。' },
      { from: 'her', text: '对啊！每次都这样，我改到第三版了，他说还是第一版好', quality: 'neutral' },
      { from: 'me', text: '这谁顶得住啊，都第三版了才说。换谁都想摔电脑。', quality: 'good', analysis: '共情，甚至帮她把情绪说出来；不是急着教她「下次怎么做」。' },
      { from: 'her', text: '对啊！我现在饿得要命', quality: 'good', analysis: '她愿意继续说下去。' },
      { from: 'me', text: '先别气坏了。要不要我给你点份热的？还是你先骂两句，我负责听着。', quality: 'good', analysis: '给选择、给行动，但不替她做决定。' },
      { from: 'her', text: '哈哈哈哈好，我想吃烧烤', quality: 'good' },
      { from: 'me', text: '好，你把想吃的发我。今天就先不想什么方案了，先把你哄开心。', quality: 'good', analysis: '关怀落到行动，而不是一句「多喝热水」。' },
    ],
    takeaways: [
      '她情绪上来时，先接情绪，再谈解决。',
      '「谁不累」会把对话推远；「听起来真的不容易」才会把人拉近。',
      '问需要：想吐槽，还是想一起想办法？',
      '关心要具体，但不要擅自替她做决定。',
    ],
    ask: '把「谁不累啊」改成一句能接住她的话，你会怎么说？',
  },
  {
    id: 'k03',
    title: '越聊越冷：追问三连是怎么把天聊死的',
    subtitle: '她主动分享，不代表你拥有了「盘问权」。',
    stage: '暧昧升温',
    tags: ['聊天', '边界'],
    intro: '她主动说今天去看了个展。本来是升温的好机会，可几句之后，对话变成了审讯现场。',
    messages: [
      { from: 'her', text: '今天去看了个展，挺有意思的', quality: 'neutral', analysis: '她主动分享，是个好信号。' },
      { from: 'me', text: '什么展？在哪？和谁去的？', quality: 'risk', analysis: '三连问，最后一句还越界地打听同行的人。' },
      { from: 'her', text: '一个摄影展，在美术馆。', quality: 'neutral' },
      { from: 'me', text: '男的女的？', quality: 'risk', analysis: '把好奇变成了盘问。你们还没到可以查岗的关系。' },
      { from: 'her', text: '我闺蜜啊。', quality: 'neutral' },
      { from: 'me', text: '哦哦，那你怎么不叫我？', quality: 'risk', analysis: '用责备代替邀请。她不是你的谁，没义务随时向你汇报。' },
      { from: 'her', text: '你不是在上班吗', quality: 'neutral' },
      { from: 'me', text: '算了，你玩吧。', quality: 'risk', analysis: '赌气式退场，把她推到了要哄你的位置上。' },
      { from: 'her', text: '？', quality: 'neutral' },
      { from: 'note', text: '问题不在「没有话题」，而是每一句都在向她要东西：要信息、要解释、要证明。她会感到被审问，而不是被邀请。' },
      { from: 'me', text: '抽空去看展挺好的。是什么展呀？我也好久没逛了。', quality: 'good', analysis: '接住她的分享，说一点自己的感受，只有一个问题。' },
      { from: 'her', text: '一个胶片摄影展，里面有张照片特别像我们路过的那片海', quality: 'good', analysis: '她主动多说了细节，还把你们联系了起来。' },
      { from: 'me', text: '你这么一说我也想起来了，那天那云确实好看。你最喜欢哪张？', quality: 'good', analysis: '接住共同记忆，再给一个不越界的轻问题。' },
      { from: 'her', text: '有一张傍晚的，橙色的，特别像那天的晚霞。好想再去一趟。', quality: 'good' },
      { from: 'me', text: '那下次有这种展，记得叫我一起。我也想看看到时你会喜欢哪一张。', quality: 'good', analysis: '自然表达想一起的意愿，没有逼她马上答应。' },
    ],
    takeaways: [
      '连续问句会像审讯；把「问信息」换成「接感受」。',
      '「和谁去的？男的女的？」在关系没到那一步时，是越界盘问。',
      '用邀请代替责备：「下次叫我一起」比「你怎么不叫我」舒服得多。',
      '她主动分享是好事，别用焦虑把它变成考试。',
    ],
    ask: '把「和谁去的？男的女的？」换成一句不越界的回应，你会怎么改？',
  },
  {
    id: 'k04',
    title: '邀约被「最近有点忙」：体面地给彼此台阶',
    subtitle: '她的答案，你不需要追问到底。',
    stage: '暧昧升温',
    tags: ['邀约', '边界'],
    intro: '你约她周六吃饭，她回了一句「最近有点忙」。接下来怎么接，决定了你们是还有以后，还是从此尴尬。',
    messages: [
      { from: 'me', text: '周六有空吗？想约你吃饭。', quality: 'neutral', analysis: '邀约没说清时间、地点和安排，对方做决定要问很多问题，成本有点高。' },
      { from: 'her', text: '周六啊……我可能有点忙，最近事挺多的。', quality: 'neutral', analysis: '她没把话说死，但已经给了「不太方便」的信号。' },
      { from: 'me', text: '那你什么时候有空？周日呢？下周呢？', quality: 'risk', analysis: '连问三个时间，压力拉满。' },
      { from: 'her', text: '还不确定，到时候看吧。', quality: 'neutral' },
      { from: 'me', text: '你是不是不想跟我出来？', quality: 'risk', analysis: '把自己的不安变成她的考题。' },
      { from: 'her', text: '没有啦，真的有点忙。', quality: 'neutral' },
      { from: 'me', text: '好吧。', quality: 'risk', analysis: '赌气式低落。沟通到这里，双方都很难受。' },
      { from: 'note', text: '如果她真的忙，被这样追问会更累；如果她是在委婉拒绝，这几句也把彼此弄得更尴尬。换一种方式，给双方都留一点余地。' },
      { from: 'me', text: '听说这周末有个插画市集，那个你之前提过的画师也会去。我打算周六下午两点左右去逛逛，要不要一起？逛完附近有家咖啡店，大概两小时就结束。', quality: 'good', analysis: '具体事由 + 明确时间 + 时长可控，还联系了她的兴趣。' },
      { from: 'her', text: '周六下午可能不太行，最近事情好多，不好意思呀', quality: 'neutral' },
      { from: 'me', text: '没事没事，你先把事情忙完。等你之后有空了，我们再去喝杯咖啡。', quality: 'good', analysis: '体面接住，不追问、不阴阳。' },
      { from: 'her', text: '好呀，谢谢你理解～等我这阵忙完请你呀', quality: 'good', analysis: '她给了积极的回应。不过这是好感信号，不需要立刻追问具体日期。' },
    ],
    takeaways: [
      '邀约要具体，别把「有空吗」和整张日程表一起丢给对方。',
      '被拒绝时，不连问、不控诉。',
      '「忙」可能是真的，也可能是婉拒；体面回应适用于两种情况。',
      '她给积极信号时，感谢和等待，比立刻锁定下一次更有分寸。',
    ],
    ask: '她回「最近有点忙」，写一条你自己会发的回复。它应该同时给双方留余地。',
  },
  {
    id: 'k05',
    title: '吵架后的修复：空泛道歉 vs 有效道歉',
    subtitle: '道歉不是「我错了行了吧」，是让她知道你懂了。',
    stage: '恋爱中·冲突',
    tags: ['冲突修复', '道歉'],
    intro: '你们约好七点看电影。你迟到了四十分钟，电影已经开场。更糟的是，你第一句话是：「路上堵，我也不是故意的。」',
    messages: [
      { from: 'her', text: '你知道我等了多久吗？电影都开场了。', quality: 'neutral' },
      { from: 'me', text: '路上堵啊，我也不是故意的。你至于吗？', quality: 'risk', analysis: '先找借口，再质问她的情绪——火上浇油。' },
      { from: 'her', text: '我至于？那你以后别约我好了。', quality: 'neutral' },
      { from: 'me', text: '行，你说的。', quality: 'risk', analysis: '赌气说狠话。赢了这一句，伤了这段关系。' },
      { from: 'her', text: '（已读，没有回复）', quality: 'neutral' },
      { from: 'note', text: '吵架不是辩论赛。你也许真的遇到了堵车，但她要听到的不是「原因」，而是「你在乎她的感受」。' },
      { from: 'me', text: '对不起，让你一个人在那儿等了四十分钟。你肯定又着急又生气，电影也错过了。', quality: 'good', analysis: '道歉先承认具体行为和她的感受，没有先找借口。' },
      { from: 'her', text: '你知道我站在那里有多尴尬吗？别人都在等人……', quality: 'neutral' },
      { from: 'me', text: '我知道。是我没算好时间，出门也晚了十分钟，不该推到堵车上。下次我会提前半小时出发；如果真的晚了，第一时间告诉你，让你决定是等还是改天。', quality: 'good', analysis: '承担该承担的 + 具体的改变。' },
      { from: 'her', text: '你每次都这么说。', quality: 'neutral', analysis: '她还留着情绪。这很正常，不要急着让她翻篇。' },
      { from: 'me', text: '你这么说我理解。上次答应你的事没做到，让你很难再相信。你希望我现在怎么补救？电影我重新买周日那个场次，或者你今天更想先回去休息，我都听你的。', quality: 'good', analysis: '不辩解，不逼原谅，给可选择的补救。' },
      { from: 'her', text: '算了吧，买晚上七点的那场吧。', quality: 'neutral', analysis: '她给了一个台阶。' },
      { from: 'me', text: '好，我现在买票。谢谢你愿意再给我一次机会。', quality: 'good' },
    ],
    takeaways: [
      '道歉 = 具体行为 + 对她的影响 + 不找借口 + 可执行的改变。',
      '「你至于吗」是争吵里最伤人的话之一，尽量别说。',
      '她还在生气不代表道歉没用；别逼她「都道歉了你还想怎样」。',
      '补救要具体，并且让她有选择。',
    ],
    ask: '把「行行行我错了」改写成一次具体、有担当的道歉。',
  },
  {
    id: 'k06',
    title: '暧昧升温：从一杯奶茶聊到一次见面',
    subtitle: '有来有回，借势推进，每一步都留有余地。',
    stage: '暧昧升温',
    tags: ['邀约', '暧昧'],
    intro: '你们已经聊了一个月。这天她主动分享了新开的奶茶店——看你怎样把一个日常话题，聊成一次自然的邀约。',
    messages: [
      { from: 'her', text: '今天试了那家新开的奶茶店，意外地好喝！', quality: 'neutral' },
      { from: 'me', text: '你说的是楼下那家「浮云」吗？我路过看到排队好长。', quality: 'good', analysis: '接住话题，说出共同场景。' },
      { from: 'her', text: '对对，我排了半小时，不过那个桂花奶绿真的值。', quality: 'good', analysis: '她给了更具体的细节，还表达了喜欢。' },
      { from: 'me', text: '桂花奶绿，我记下了。你平常喜欢偏甜的还是清爽一点的？', quality: 'good', analysis: '抓住细节 + 一个轻松的问题。' },
      { from: 'her', text: '清爽的！太甜我会腻。', quality: 'neutral' },
      { from: 'me', text: '那我跟你一个口味。下次我要是去，发现好喝，得跟你汇报一下。', quality: 'good', analysis: '用「下次」「汇报」轻轻建立一个共同的未来。' },
      { from: 'her', text: '哈哈哈好呀，你先去探路', quality: 'good' },
      { from: 'me', text: '不过光喝奶茶好像缺点什么，那边楼上有家小店听说也不错。这周末你有空吗？想不想一起去尝尝？', quality: 'neutral', analysis: '顺势发出邀约，有具体事由；「有空吗」略笼统，但整体自然。' },
      { from: 'her', text: '周末啊，我周六下午没事', quality: 'good', analysis: '她给了一个明确可用的时间。' },
      { from: 'me', text: '那就周六下午？三点左右，奶茶店门口见，喝完顺便去楼上逛逛。', quality: 'good', analysis: '把时间、地点落实清楚，不用对方费心猜。' },
      { from: 'her', text: '好呀～', quality: 'good' },
    ],
    takeaways: [
      '聊天升温的秘诀：接住她的细节，让她感觉「你懂我说的」。',
      '「共同未来」不用很重：一起尝个奶茶、顺便逛逛，就是自然的亲近。',
      '邀约要借势：聊到她感兴趣的事，再顺势提出具体的见面安排。',
      '别把「她答应见面」当成「她已经是你的谁」；每一步都继续尊重她的感受。',
    ],
    ask: '把一件她最近分享的小事，续写成一句带「下次一起」的轻松邀请。',
  },
]
