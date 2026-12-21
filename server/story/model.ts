// 仅包含前后端共用的故事词表和数据结构。
export const places = ['书店', '校园', '咖啡厅', '江边', '夜晚房间'] as const
export const faces = ['平静', '微笑', '开心', '惊讶', '低落', '认真'] as const
export const skills = ['表达能力', '倾听能力', '情绪稳定', '社交勇气', '边界意识', '自我管理'] as const
export const endings = ['相互喜欢', '继续了解', '成为朋友', '和平告别', '自我成长'] as const
export type Place = typeof places[number]
export type Face = typeof faces[number]
export type Skill = typeof skills[number]
export type Ending = typeof endings[number]
export type Period = '白天' | '黄昏' | '夜晚'
export type Category = '日常' | '机会' | '考验' | '转折' | '特殊'
export type Limit = '正常' | '朋友' | '拒绝邀约' | '暂停联系'
export interface Background {
  me: string
  name: string
  personality: string
  stage: string
  past: string
  recent: string
  goal: string
}
export interface Scene {
  narration: string
  line: string
  face: Face
  choices: string[]
}
export interface Result {
  reaction: string
  face: Face
  memory: string
  limit: Limit
  agreement: string
  skill: Skill
  feedback: string
  diary: string
  ending?: Ending
  review?: string
}
export interface Moment extends Scene {
  day: number
  place: Place
  period: Period
  rain: boolean
  channel: '见面' | '手机' | '独处'
  title: string
  eventId?: string
  category?: Category
  action?: string
  result?: Result
}
export interface Branch {
  id: string
  root: string
  label: string
  background: Background
  moments: Moment[]
  version: number
  demo: boolean
}
export interface SavedBranch extends Branch {
  schedules: ('main' | 'event')[][]
  reroll?: { day: number; excluded: string[] }
}
export interface StorySummary {
  id: string
  root: string
  label: string
  name: string
  day: number
  title: string
  updated: string
  ending?: Ending
}
