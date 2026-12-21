export type ToneId = 'coach' | 'savage' | 'gentle'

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

export const REPORT_DIMENSIONS = [
  { key: 'emotion', name: '情绪识别' },
  { key: 'empathy', name: '共情回应' },
  { key: 'clarity', name: '表达清晰' },
  { key: 'pace', name: '推进节奏' },
  { key: 'boundary', name: '分寸与边界' },
] as const

export interface ReportDimension {
  key: string
  name: string
  score: number
  comment: string
}

export interface PracticeReport {
  overall: number
  summary: string
  dimensions: ReportDimension[]
  highlights: { quote: string; why: string }[]
  improvements: { quote: string; issue: string; better: string; why: string }[]
  innerMonologue: { moment: string; thought: string; emotion: string }[]
  nextPlan: string[]
  generatedAt: string
  demo: boolean
}
