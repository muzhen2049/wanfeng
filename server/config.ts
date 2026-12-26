import fs from 'node:fs'
import path from 'node:path'

// 读取本地 .env（不存在也不影响；Docker 环境直接用环境变量）
const envFile = path.resolve(process.cwd(), '.env')
if (fs.existsSync(envFile)) {
  try {
    process.loadEnvFile(envFile)
  } catch (err) {
    console.warn('[config] 读取 .env 失败，将只使用系统环境变量：', (err as Error).message)
  }
}

export const ROOT_DIR = process.cwd()
export const PORT = Number(process.env.PORT || 8787)
export const DATA_DIR = path.resolve(ROOT_DIR, process.env.WANFENG_DATA_DIR || 'data')
export const DB_PATH = path.join(DATA_DIR, 'wanfeng.db')
export const DIST_DIR = path.join(ROOT_DIR, 'dist')

export const AI_CONFIG = {
  apiKey: (process.env.DEEPSEEK_API_KEY || '').trim(),
  baseUrl: (process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com').trim().replace(/\/+$/, ''),
  model: (process.env.DEEPSEEK_MODEL || 'deepseek-flash').trim(),
}
// BYOK：用户自己的 Key 在数据库里用该主密钥加密。只放在服务端环境变量，不进入前端。
export const BYOK_ENCRYPTION_SECRET = (process.env.WANFENG_BYOK_SECRET || '').trim()
// 可选的公开体验邀请码提示（真正的校验仍是 WANFENG_INVITE_CODE 列表）。
export const PUBLIC_INVITE_HINT = (process.env.WANFENG_PUBLIC_INVITE_CODE || '').trim()
// DeepSeek V4 系列默认会开启思考（reasoning_content）。对“恋爱军师 / 演练”这种要快、要口语的
// 场景，默认通过环境变量显式关闭；不设置则保持服务端默认，兼容其他 OpenAI 兼容端点。
const rawThinking = (process.env.DEEPSEEK_THINKING || '').trim().toLowerCase()
export const AI_THINKING: 'enabled' | 'disabled' | null =
  rawThinking === 'enabled' || rawThinking === 'disabled' ? rawThinking : null
export const AI_ENABLED = AI_CONFIG.apiKey.length > 0
export const AI_DAILY_LIMIT = Math.max(1, Number(process.env.AI_DAILY_LIMIT || 120) || 120)
export const INVITE_CODES_ENV = (process.env.WANFENG_INVITE_CODE || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)
export const COOKIE_NAME = 'wanfeng_session'
export const SESSION_DAYS = 30

export function isHttps(req: { headers: Record<string, unknown>; secure?: boolean }): boolean {
  if (req.secure) return true
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim()
  return proto === 'https'
}
