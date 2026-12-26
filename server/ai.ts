import { AI_THINKING } from './config'
import { getAiRuntimeConfig, type AiRuntimeConfig } from './ai-runtime'

export type LlmTextPart = { type: 'text'; text: string }
export type LlmImagePart = {
  type: 'image_url'
  image_url: { url: string; detail?: 'low' | 'high' | 'original' | 'auto' }
}
export type LlmContentPart = LlmTextPart | LlmImagePart
export type LlmMessage = {
  role: 'system' | 'user' | 'assistant'
  content: string | LlmContentPart[]
}

export class AiError extends Error {
  status: number
  constructor(message: string, status = 502) {
    super(message)
    this.name = 'AiError'
    this.status = status
  }
}

interface ChatOptions {
  messages: LlmMessage[]
  temperature?: number
  maxTokens?: number
  jsonMode?: boolean
  timeoutMs?: number
}

function endpoint(config: AiRuntimeConfig): string {
  return `${config.baseUrl}/chat/completions`
}

async function safeErrorText(res: Response): Promise<string> {
  let text = ''
  try {
    text = await res.text()
  } catch {
    // ignore
  }
  let msg = text.slice(0, 500)
  try {
    const parsed = JSON.parse(text) as { error?: { message?: string } | string; message?: string }
    if (typeof parsed.error === 'string') msg = parsed.error
    else if (parsed.error && typeof parsed.error === 'object' && parsed.error.message) msg = parsed.error.message
    else if (parsed.message) msg = parsed.message
  } catch {
    // keep raw text
  }
  return msg.replace(/\s+/g, ' ').slice(0, 240)
}

function friendlyAiError(status: number, detail: string): string {
  if (status === 401) return '你的 DeepSeek API Key 无效或已失效，请到「模型设置」检查或更换。'
  if (status === 402) return '你的 DeepSeek 账户余额不足，请到 DeepSeek 开放平台充值后再试。'
  if (status === 429) return '你的 DeepSeek 账户额度或速率受限，请稍等一会儿，或到 DeepSeek 控制台查看额度。'
  if (status === 400) return `模型请求被拒绝：${detail || '请稍后再试'}`
  if (status >= 500) return '模型服务暂时不可用，请稍后重试。'
  return `模型服务返回错误（${status}）：${detail || '未知错误'}`
}

function requireRuntimeConfig(): AiRuntimeConfig {
  const config = getAiRuntimeConfig()
  if (!config?.apiKey) {
    throw new AiError('还没有配置你自己的 DeepSeek API Key，请先到「模型设置」配置。', 400)
  }
  return config
}

function withThinking(body: Record<string, unknown>): Record<string, unknown> {
  if (AI_THINKING) body.thinking = { type: AI_THINKING }
  return body
}

/** 非流式聊天补全（报告 / 救场提示 / 开场白用） */
export async function llmChat(options: ChatOptions): Promise<string> {
  const config = requireRuntimeConfig()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 60_000)
  try {
    const body: Record<string, unknown> = withThinking({
      model: config.model,
      messages: options.messages,
      stream: false,
      temperature: options.temperature ?? 0.7,
      max_tokens: options.maxTokens ?? 1200,
    })
    if (options.jsonMode) body.response_format = { type: 'json_object' }
    const res = await fetch(endpoint(config), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    })
    if (!res.ok) {
      const detail = await safeErrorText(res)
      throw new AiError(friendlyAiError(res.status, detail), 502)
    }
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>
    }
    const text = data.choices?.[0]?.message?.content?.trim() ?? ''
    if (!text) throw new AiError('模型没有返回内容，请再试一次。', 502)
    return text
  } catch (err) {
    if (err instanceof AiError) throw err
    if ((err as Error).name === 'AbortError') throw new AiError('模型响应超时了，请稍后重试。', 504)
    throw new AiError('连接模型服务失败，请检查网络后重试。', 502)
  } finally {
    clearTimeout(timer)
  }
}

/** 流式聊天补全；每收到一段文本就调用 onDelta，最后返回完整文本。 */
export async function llmChatStream(
  options: ChatOptions,
  onDelta: (text: string) => void,
): Promise<string> {
  const config = requireRuntimeConfig()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 120_000)
  try {
    const res = await fetch(endpoint(config), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify(withThinking({
        model: config.model,
        messages: options.messages,
        stream: true,
        temperature: options.temperature ?? 0.7,
        max_tokens: options.maxTokens ?? 1200,
      })),
      signal: controller.signal,
    })
    if (!res.ok || !res.body) {
      const detail = await safeErrorText(res)
      throw new AiError(friendlyAiError(res.status, detail), 502)
    }
    const reader = res.body.getReader()
    const decoder = new TextDecoder('utf-8')
    let buffer = ''
    let full = ''
    let finished = false
    while (!finished) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      let newlineIndex: number
      while ((newlineIndex = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, newlineIndex).replace(/\r$/, '').trim()
        buffer = buffer.slice(newlineIndex + 1)
        if (!line.startsWith('data:')) continue
        const payload = line.slice(5).trim()
        if (payload === '[DONE]') {
          finished = true
          break
        }
        try {
          const json = JSON.parse(payload) as {
            choices?: Array<{ delta?: { content?: string | null }; message?: { content?: string } }>
          }
          const delta = json.choices?.[0]?.delta?.content
          if (delta) {
            full += delta
            onDelta(delta)
          }
        } catch {
          // 忽略无法解析的心跳或不完整行
        }
      }
    }
    if (!full.trim()) throw new AiError('模型没有返回内容，请再试一次。', 502)
    return full
  } catch (err) {
    if (err instanceof AiError) throw err
    if ((err as Error).name === 'AbortError') throw new AiError('模型响应超时了，请稍后重试。', 504)
    throw new AiError('连接模型服务中断了，请稍后重试。', 502)
  } finally {
    clearTimeout(timer)
  }
}
