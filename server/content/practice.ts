export interface Persona {
  id: string
  name: string
  tagline: string
  description: string
}

export interface RelationshipStage {
  id: string
  name: string
  description: string
}

export interface Difficulty {
  id: string
  name: string
  description: string
}

export interface PracticePreset {
  id: string
  title: string
  subtitle: string
  emoji: string
  description: string
  personaName: string
  personality: string
  stage: string
  difficulty: string
  mood: string
  goal: string
  scenario: string
  opening: string
}

export interface PracticePresetFull extends Omit<PracticePreset, 'personality' | 'stage' | 'difficulty'> {
  personalityId: string
  personalityName: string
  stageName: string
  difficultyName: string
}

export const personas: Persona[] = [
  {
    id: 'slow',
    name: '慢热内向',
    tagline: '需要一点时间，才会慢慢打开',
    description:
      '不习惯一下子聊得很热络，需要安全感和时间；讨厌被逼问、油腻和忽冷忽热。她会认真回，但一开始可能话不多。',
  },
  {
    id: 'sunny',
    name: '开朗外向',
    tagline: '爱分享、会接梗，情绪写在脸上',
    description:
      '愿意主动分享，也喜欢有趣的互动；但再开朗也有细腻的一面，讨厌敷衍、说教和忽冷忽热。',
  },
  {
    id: 'rational',
    name: '理性独立',
    tagline: '习惯自己消化，不吃居高临下那一套',
    description:
      '遇到问题更习惯先自己扛，不喜欢被说教或替她做决定；吃真诚、有条理、尊重她的关心，不吃「我替你安排」。',
  },
  {
    id: 'sensitive',
    name: '敏感细腻',
    tagline: '会留意细节，也需要被认真确认',
    description:
      '能捕捉到语气和小细节的变化，容易多想；需要被温和确认。她最讨厌冷处理、敷衍，还有那句「你太敏感了」。',
  },
]

export const relationshipStages: RelationshipStage[] = [
  { id: 'new', name: '刚认识', description: '刚加好友，还不太熟' },
  { id: 'friend', name: '朋友渐熟', description: '聊得来，还在互相了解' },
  { id: 'ambiguous', name: '暧昧升温', description: '互有好感，还没确定关系' },
  { id: 'pursuing', name: '追求中', description: '你在明确追她，还没确定关系' },
  { id: 'dating', name: '恋爱中', description: '已经在一起' },
  { id: 'conflict', name: '吵架 / 冷战', description: '有矛盾，还没修复好' },
  { id: 'cold', name: '关系降温', description: '她变冷淡，或在往后退' },
  { id: 'ended', name: '已结束', description: '被拒绝，或已经分开' },
]

export const practiceStages = relationshipStages.filter((s) =>
  ['new', 'ambiguous', 'pursuing', 'dating', 'conflict', 'cold'].includes(s.id),
)

export const difficulties: Difficulty[] = [
  { id: 'easy', name: '简单', description: '她愿意接话、给台阶，适合第一次练。' },
  { id: 'normal', name: '标准', description: '像真实聊天，有冷有热，需要你主动推进。' },
  { id: 'hard', name: '困难', description: '回复简短、会反问、带点情绪，适合练修复和抗压。' },
]

export const practicePresets: PracticePreset[] = [
  {
    id: 'icebreak',
    title: '刚加上好友的第一次聊天',
    subtitle: '破冰',
    emoji: '🌱',
    description: '聚会后加上的微信，她刚通过验证。第一句怎么回，才不像查户口？',
    personaName: '小满',
    personality: 'slow',
    stage: 'new',
    difficulty: 'easy',
    mood: '有点好奇，也有一点防备',
    goal: '自然破冰，找到共同话题，让她愿意继续聊下去',
    scenario:
      '你们昨天在朋友组织的桌游局上见过。她通过了你的好友申请，你跟她说了一声「嗨」，她回了一句。',
    opening: '嗨，你是昨天一起玩桌游的那个吗？',
  },
  {
    id: 'invite',
    title: '暧昧期的周末邀约',
    subtitle: '邀约',
    emoji: '🍵',
    description: '聊了一个月，每天都分享日常。怎么自然地把线上聊天变成一次见面？',
    personaName: '林夏',
    personality: 'sunny',
    stage: 'ambiguous',
    difficulty: 'normal',
    mood: '对你有好感，但不想显得太主动',
    goal: '自然发出邀约，并得到她的真实回应',
    scenario:
      '你们已经连续聊了一个月，几乎每天都会分享日常，也说过想一起去喝奶茶，但一直没真正约过。周三晚上，她发来一条消息。',
    opening: '今天路过你之前推荐的那家奶茶店，排队都排到门外了😂 你喝过没？',
  },
  {
    id: 'short_reply',
    title: '她突然只回「嗯」「哦」',
    subtitle: '降温信号',
    emoji: '🌫️',
    description: '昨天你临时爽约了约好的展，今天她的回复明显变短。',
    personaName: '许知',
    personality: 'sensitive',
    stage: 'pursuing',
    difficulty: 'hard',
    mood: '失望、委屈，在等你怎么说',
    goal: '察觉她的情绪，真诚道歉，修复信任',
    scenario:
      '你们约好昨天下午看展，你临时因为加班爽约了，只丢下一句「下次再去」。今天你发消息问她在干嘛，她只回了一个字。',
    opening: '嗯。',
  },
  {
    id: 'tired',
    title: '她说「今天好累」',
    subtitle: '情绪安慰',
    emoji: '🌙',
    description: '加班到深夜，她发来一句「好累」。你是讲道理，还是接住她？',
    personaName: '苏念',
    personality: 'rational',
    stage: 'dating',
    difficulty: 'normal',
    mood: '被工作耗光了，想被关心，但不想听大道理',
    goal: '接住情绪、有效安慰，而不是急着解决问题',
    scenario: '你们在一起半年了。今晚十点，她还在公司加班。',
    opening: '今天开了一天会，脑子要炸了……好累。',
  },
  {
    id: 'cold_war',
    title: '冷战之后，她发来一段话',
    subtitle: '冲突修复',
    emoji: '🧊',
    description: '前天吵架后你们一直没说话。今晚，她终于发来消息。',
    personaName: '陈予',
    personality: 'rational',
    stage: 'conflict',
    difficulty: 'hard',
    mood: '委屈、失望，也在犹豫要不要继续',
    goal: '不急着辩解，听懂她的感受，做一次有效修复',
    scenario:
      '前天朋友聚会时，你当着大家的面说她「想太多」。她觉得不被尊重，回去后一直没理你。今晚她主动发来一段话。',
    opening:
      '我想了想，前天那件事我还是很难受。你当着朋友的面说我「想太多」的时候，我觉得特别没面子，也特别不被尊重。',
  },
  {
    id: 'step_back',
    title: '她说「我们是不是不太合适」',
    subtitle: '被拒绝 / 退后',
    emoji: '🍂',
    description: '追了两个月，她开始后退。今晚她发来一句话，你该怎么回？',
    personaName: '程一',
    personality: 'sensitive',
    stage: 'cold',
    difficulty: 'hard',
    mood: '有压力、有点内疚，但确实想退一步',
    goal: '体面回应，弄清她的真实想法，尊重她的选择',
    scenario:
      '你追了她两个月，她一直没明确答应。最近她回消息越来越慢，今天她主动发来了这句话。',
    opening:
      '我想跟你说件事。你一直对我挺好的，但我最近觉得有点压力……我觉得我们可能不太合适。',
  },
]

export function expandPreset(preset: PracticePreset): PracticePresetFull {
  return {
    ...preset,
    personalityId: preset.personality,
    personalityName: personas.find((p) => p.id === preset.personality)?.name ?? preset.personality,
    stageName: relationshipStages.find((s) => s.id === preset.stage)?.name ?? preset.stage,
    difficultyName: difficulties.find((d) => d.id === preset.difficulty)?.name ?? preset.difficulty,
  }
}
