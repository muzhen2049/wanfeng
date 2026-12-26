export type ToneId = 'coach' | 'savage' | 'gentle'

export interface ToneOption {
  id: ToneId
  name: string
  short: string
  description: string
}

export interface StageOption {
  id: string
  name: string
  description: string
}

export interface PersonaOption {
  id: string
  name: string
  tagline: string
  description: string
}

export interface DifficultyOption {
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
  personalityId: string
  personalityName: string
  stage: string
  stageName: string
  difficulty: string
  difficultyName: string
  mood: string
  goal: string
  scenario: string
  opening: string
}

export interface Meta {
  name: string
  tagline: string
  aiEnabled: boolean
  aiMode?: 'byok'
  byokRequired?: boolean
  byokSettingsPath?: string
  inviteHint?: string | null
  modeLabel: string
  model: string | null
  tones: ToneOption[]
  stages: StageOption[]
  practiceStages: StageOption[]
  personas: PersonaOption[]
  difficulties: DifficultyOption[]
  presets: PracticePreset[]
  limits: { messageMax: number; practiceMessageMax: number; aiDailyLimit: number | null }
  growth: { articles: number; categories: number; topCategories: number; sources: number; images: number } | null
}

export interface MyProfile {
  aboutMe: string
  patterns: string
  goals: string
  updatedAt?: string | null
}

export interface Relationship {
  id: number
  name: string
  stage: string
  stageName: string
  personality: string
  notes: string
  createdAt: string
  updatedAt: string
}

export interface PracticeHistoryItem {
  id: string
  title: string
  personaName: string
  stageName: string
  difficultyName: string
  overall: number
  summary: string
  nextPlan: string
  demo: boolean
  updatedAt: string
}

export interface ProfileData {
  user: { id: number; nickname: string; created_at: string }
  myProfile: MyProfile
  relationships: Relationship[]
  growth: {
    stats: {
      coursesDone: number
      coursesTotal: number
      exercisesDone: number
      exercisesTotal: number
      practiceCount: number
      avgScore: number | null
    }
    practiceHistory: PracticeHistoryItem[]
    exerciseHistory: { id: string; title: string; category: string; completedAt: string }[]
    courseHistory: { id: string; title: string; completedAt: string }[]
  }
  ai: {
    enabled: boolean
    usedToday: number
    dailyLimit: number | null
    configured?: boolean
    model?: string | null
    keyHint?: string | null
    updatedAt?: string | null
  }
}

export interface AiModelOption {
  id: string
  label: string
  note: string
}

export interface AiPublicStatus {
  configured: boolean
  provider: 'DeepSeek'
  keyHint: string | null
  model: string | null
  updatedAt: string | null
  defaultModel: string
  allowedModels: AiModelOption[]
  encryptionReady: boolean
}

export interface AiSettingsResponse {
  ai: AiPublicStatus
  usage?: { configured: boolean; usedToday: number; dailyLimit: number | null }
}

export interface HandbookArticle {
  id: string
  title: string
  categoryId: string
  category: string
  order: number
  subtitle: string
  excerpt: string
  body: string
  source: string
  sourceUrls: string[]
  minutes: number
}

export interface Course extends HandbookArticle {
  completed: boolean
}

export interface Exercise extends HandbookArticle {
  situation: string
  task: string
  reflection: string
  completed: boolean
  completedAt: string | null
}

export interface HandbookData {
  today: string
  todayExerciseId: string | null
  categories: { id: string; title: string }[]
  progress: { coursesDone: number; coursesTotal: number; exercisesDone: number; exercisesTotal: number }
  courses: Course[]
  scenarios: HandbookArticle[]
  cases: HandbookArticle[]
  exercises: Exercise[]
}

export interface SearchResult {
  type: 'course' | 'scenario' | 'case' | 'exercise'
  typeLabel: string
  id: string
  title: string
  subtitle: string
  snippet: string
}

export interface AdvisorConversationSummary {
  id: string
  title: string
  tone: ToneId
  relationshipId: number | null
  relationshipName: string | null
  lastMessage: string
  messageCount: number
  createdAt: string
  updatedAt: string
}

export interface ChatMessage {
  id: number
  role: 'user' | 'assistant'
  content: string
  createdAt?: string
}

export interface AdvisorConversationDetail {
  conversation: {
    id: string
    title: string
    tone: ToneId
    relationshipId: number | null
    createdAt: string
    updatedAt: string
  }
  messages: ChatMessage[]
}

export interface PersonaConfig {
  name: string
  personalityId: string
  personalityName: string
  personalityDescription: string
  stage: string
  stageName: string
  difficulty: string
  difficultyName: string
  mood: string
  goal: string
  scenario: string
  opening: string
  presetId?: string
  presetTitle?: string
}

export interface PracticeReport {
  overall: number
  summary: string
  dimensions: { key: string; name: string; score: number; comment: string }[]
  highlights: { quote: string; why: string }[]
  improvements: { quote: string; issue: string; better: string; why: string }[]
  innerMonologue: { moment: string; thought: string; emotion: string }[]
  nextPlan: string[]
  generatedAt: string
  demo: boolean
}

export interface PracticeSessionDetail {
  id: string
  title: string
  status: 'active' | 'ended'
  persona: PersonaConfig
  report: PracticeReport | null
  messages: ChatMessage[]
  createdAt: string
  updatedAt: string
}

export interface PracticeSessionSummary {
  id: string
  title: string
  status: 'active' | 'ended'
  personaName: string
  personalityName: string
  stageName: string
  difficultyName: string
  overall: number | null
  summary: string | null
  demo: boolean
  messageCount: number
  createdAt: string
  updatedAt: string
}

export type SseEvent =
  | { type: 'meta'; conversationId: string; isNew?: boolean; title?: string; tone?: string; relationshipId?: number | null; userMessageId?: number }
  | { type: 'delta'; text: string }
  | { type: 'done'; conversationId?: string; messageId?: number; createdAt?: string }
  | { type: 'error'; message: string }

// ---- 成长知识库 · Supabase 实操知识库（主题 → 分类 → 文章） ----

export interface GrowthCategoryNode {
  id: string
  name: string
  level: number
  parentId: string | null
  sortOrder: number
  articleCount: number
  totalArticleCount: number
  children: GrowthCategoryNode[]
}

export interface GrowthArticle {
  id: string
  chapterId: string
  moduleId: string
  styleId: string | null
  categoryId: string
  title: string
  content: string
  hanCount: number
  tags: string[]
  categoryPath: string[]
  sourceIds: string[]
  imageIds: string[]
  exampleType: string | null
  contentType: string | null
  edition: string | null
  sortOrder: number
  updatedAt: string | null
}

export interface GrowthSource {
  id: string
  title: string
  url: string
  checked: string | null
  type: string | null
}

export interface GrowthImage {
  id: string
  caption: string
  assetPath: string
  imageType: string | null
  license: string | null
  width: number | null
  height: number | null
  hasStoredAsset: boolean
}

export interface GrowthStats {
  articles: number
  categories: number
  topCategories: number
  modules: number
  styles: number
  sources: number
  images: number
  hanCount: number
  sourcedArticles: number
  checkedFrom: string | null
  checkedTo: string | null
}

export interface GrowthData {
  categories: GrowthCategoryNode[]
  articles: GrowthArticle[]
  sources: GrowthSource[]
  images: GrowthImage[]
  stats: GrowthStats
  editions: string[]
}

export interface StyleInputSummary {
  facePhoto: boolean
  bodyPhoto: boolean
  heightCm: number | null
  weightKg: number | null
  shoulderWidthCm: number | null
  chestCm: number | null
  waistCm: number | null
  hipCm: number | null
  faceShape: string
  styleGoals: string[]
  notes: string
}

export interface StyleHairIdea {
  style: string
  why: string
  barberNote: string
  maintenance: string
}

export interface StyleFaceResult {
  observed: string[]
  hair: StyleHairIdea[]
  brows: { advice: string; steps: string[]; caution: string }
  makeup: { level: string; steps: Array<{ step: string; why: string }>; caution: string }
  avoid: string[]
  palette: string[]
}

export interface StyleOutfitIdea {
  name: string
  items: string[]
  occasion: string
  why: string
}

export interface StyleBodyResult {
  proportion: string
  silhouettes: string[]
  tops: string[]
  bottoms: string[]
  outerwear: string[]
  shoes: string[]
  colors: string[]
  fabrics: string[]
  avoid: string[]
  outfits: StyleOutfitIdea[]
}

export interface StyleReport {
  summary: string
  photoAssessment: string
  face: StyleFaceResult | null
  body: StyleBodyResult | null
  nextSteps: string[]
  caveats: string[]
}

export interface StyleAnalysisRecord {
  id: string
  createdAt: string
  summary: string
  input: StyleInputSummary
  report: StyleReport
}
