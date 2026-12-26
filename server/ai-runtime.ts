import { AsyncLocalStorage } from 'node:async_hooks'

/**
 * 一次 HTTP 请求期间使用的 AI 配置。
 * 只从当前登录用户自己的加密凭据解出，不读取站长/服务器的共享 Key。
 */
export interface AiRuntimeConfig {
  apiKey: string
  baseUrl: string
  model: string
  source: 'user'
}

const aiRuntime = new AsyncLocalStorage<AiRuntimeConfig | null>()

export function runWithAiConfig<T>(config: AiRuntimeConfig | null, fn: () => T): T {
  return aiRuntime.run(config, fn)
}

export function getAiRuntimeConfig(): AiRuntimeConfig | null {
  return aiRuntime.getStore() ?? null
}

export function isAiAvailable(): boolean {
  return !!getAiRuntimeConfig()?.apiKey
}
