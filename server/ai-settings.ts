import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { AI_CONFIG, BYOK_ENCRYPTION_SECRET } from './config'
import { get, nowIso, run } from './db'
import type { AiRuntimeConfig } from './ai-runtime'

export const AI_MODELS = [
  { id: 'deepseek-flash', label: 'deepseek-flash', note: '推荐 · 文本 + 图片理解（形象诊断可用）' },
  { id: 'deepseek-v4-pro', label: 'deepseek-v4-pro', note: '仅文本 · 不支持照片诊断' },
] as const

export class AiSettingsError extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.name = 'AiSettingsError'
    this.status = status
  }
}

export interface UserAiPublicStatus {
  configured: boolean
  provider: 'DeepSeek'
  keyHint: string | null
  model: string | null
  updatedAt: string | null
  defaultModel: string
  allowedModels: Array<{ id: string; label: string; note: string }>
  encryptionReady: boolean
}

interface StoredAiSettingsRow {
  encrypted_key: string
  key_hint: string
  model: string
  updated_at: string
}

function masterKey(): Buffer {
  if (!BYOK_ENCRYPTION_SECRET) {
    throw new AiSettingsError(
      '站点还没有配置 BYOK 加密主密钥，暂时无法保存个人 API Key。请管理员设置 WANFENG_BYOK_SECRET（至少 32 个随机字符）后重启服务。',
      503,
    )
  }
  return createHash('sha256').update(BYOK_ENCRYPTION_SECRET, 'utf8').digest()
}

function aad(userId: number): Buffer {
  return Buffer.from(`wanfeng:user-ai-key:${userId}`, 'utf8')
}

function encryptKey(apiKey: string, userId: number): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', masterKey(), iv)
  cipher.setAAD(aad(userId))
  const ciphertext = Buffer.concat([cipher.update(apiKey, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return ['v1', iv.toString('base64'), tag.toString('base64'), ciphertext.toString('base64')].join('.')
}

function decryptKey(blob: string, userId: number): string | null {
  try {
    const parts = blob.split('.')
    if (parts.length !== 4 || parts[0] !== 'v1') return null
    const decipher = createDecipheriv('aes-256-gcm', masterKey(), Buffer.from(parts[1], 'base64'))
    decipher.setAAD(aad(userId))
    decipher.setAuthTag(Buffer.from(parts[2], 'base64'))
    return Buffer.concat([decipher.update(Buffer.from(parts[3], 'base64')), decipher.final()]).toString('utf8')
  } catch {
    return null
  }
}

function maskKey(key: string): string {
  if (key.length <= 9) return '••••••••'
  return `${key.slice(0, 3)}…${key.slice(-4)}`
}

function rowFor(userId: number): StoredAiSettingsRow | undefined {
  return get<StoredAiSettingsRow>(
    'SELECT encrypted_key, key_hint, model, updated_at FROM user_ai_settings WHERE user_id = ?',
    userId,
  )
}

/** 仅供当前请求的服务端调用；明文绝不进入响应、日志或前端。 */
export function getUserAiRuntimeConfig(userId: number): AiRuntimeConfig | null {
  try {
    const row = rowFor(userId)
    if (!row) return null
    const apiKey = decryptKey(row.encrypted_key, userId)
    if (!apiKey) return null
    return { apiKey, baseUrl: AI_CONFIG.baseUrl, model: row.model || 'deepseek-flash', source: 'user' }
  } catch {
    return null
  }
}

export function getUserAiPublicStatus(userId: number): UserAiPublicStatus {
  try {
    const row = rowFor(userId)
    return {
      configured: !!row,
      provider: 'DeepSeek',
      keyHint: row?.key_hint ?? null,
      model: row?.model ?? null,
      updatedAt: row?.updated_at ?? null,
      defaultModel: 'deepseek-flash',
      allowedModels: AI_MODELS.map((m) => ({ ...m })),
      encryptionReady: !!BYOK_ENCRYPTION_SECRET,
    }
  } catch {
    return {
      configured: false,
      provider: 'DeepSeek',
      keyHint: null,
      model: null,
      updatedAt: null,
      defaultModel: 'deepseek-flash',
      allowedModels: AI_MODELS.map((m) => ({ ...m })),
      encryptionReady: !!BYOK_ENCRYPTION_SECRET,
    }
  }
}

async function verifyProviderKey(apiKey: string, model: string): Promise<void> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 18_000)
  let res: Response
  try {
    res = await fetch(`${AI_CONFIG.baseUrl}/models`, {
      headers: { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' },
      signal: controller.signal,
    })
  } catch (err) {
    if ((err as Error).name === 'AbortError') {
      throw new AiSettingsError('验证 API Key 超时了，请检查网络后再试。', 502)
    }
    throw new AiSettingsError('连接 DeepSeek 失败，暂时无法验证 API Key，请稍后再试。', 502)
  } finally {
    clearTimeout(timer)
  }
  if (res.status === 401 || res.status === 403) {
    throw new AiSettingsError('这个 API Key 验证失败：请检查是否复制完整、是否已失效或被撤销。', 400)
  }
  if (!res.ok) {
    throw new AiSettingsError(`验证 API Key 时 DeepSeek 返回了错误（${res.status}），请稍后再试。`, 502)
  }
  let payload: unknown
  try {
    payload = await res.json()
  } catch {
    throw new AiSettingsError('DeepSeek 返回的验证结果无法识别，请稍后再试。', 502)
  }
  const list = (payload && typeof payload === 'object' ? (payload as { data?: unknown }).data : null)
  const ids = Array.isArray(list)
    ? list.map((item) => (item && typeof item === 'object' ? (item as { id?: unknown }).id : '')).filter((id): id is string => typeof id === 'string')
    : []
  if (ids.length && !ids.includes(model)) {
    const safe = ids.filter((id) => /^[A-Za-z0-9._:-]{1,60}$/.test(id)).join('、')
    throw new AiSettingsError(`这个 API Key 当前不能使用 ${model}${safe ? `（可用模型：${safe}）` : ''}，请换一个模型。`, 400)
  }
}

export async function saveUserAiSettings(userId: number, input: unknown): Promise<UserAiPublicStatus> {
  if (!BYOK_ENCRYPTION_SECRET) {
    throw new AiSettingsError('站点还没有配置 BYOK 加密主密钥，暂时无法保存个人 API Key。请管理员设置 WANFENG_BYOK_SECRET 后重启服务。', 503)
  }
  const body = input && typeof input === 'object' ? (input as Record<string, unknown>) : {}
  const apiKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : ''
  const model = typeof body.model === 'string' && body.model.trim() ? body.model.trim() : 'deepseek-flash'
  if (!AI_MODELS.some((m) => m.id === model)) throw new AiSettingsError('请选择支持的模型：deepseek-flash 或 deepseek-v4-pro。', 400)
  if (apiKey.length < 20 || apiKey.length > 200) {
    throw new AiSettingsError('API Key 格式看起来不对，请确认复制的是 DeepSeek 开放平台的完整 API Key。', 400)
  }
  if (!/^sk-[A-Za-z0-9_-]+$/.test(apiKey)) {
    throw new AiSettingsError('DeepSeek API Key 通常以 sk- 开头，请确认没有把其他内容或空格一起复制进来。', 400)
  }
  await verifyProviderKey(apiKey, model)
  const encrypted = encryptKey(apiKey, userId)
  const now = nowIso()
  run(
    `INSERT INTO user_ai_settings (user_id, encrypted_key, key_hint, model, updated_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET encrypted_key = excluded.encrypted_key, key_hint = excluded.key_hint, model = excluded.model, updated_at = excluded.updated_at`,
    userId, encrypted, maskKey(apiKey), model, now,
  )
  return getUserAiPublicStatus(userId)
}

export function deleteUserAiSettings(userId: number): boolean {
  return run('DELETE FROM user_ai_settings WHERE user_id = ?', userId).changes > 0
}
