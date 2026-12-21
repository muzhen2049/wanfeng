import { createContext, useContext } from 'react'
import type { HandbookData, Meta, ProfileData } from './types'

export interface AppContextValue {
  meta: Meta | null
  profile: ProfileData | null
  handbook: HandbookData | null
  handbookError: string
  loading: boolean
  bootError: string
  refreshProfile: () => Promise<ProfileData>
  refreshHandbook: () => Promise<HandbookData>
  refreshAll: () => Promise<boolean>
  logout: () => Promise<void>
}

export const AppContext = createContext<AppContextValue | null>(null)

export function useApp(): AppContextValue {
  const value = useContext(AppContext)
  if (!value) throw new Error('useApp 必须在 AppProvider 内使用')
  return value
}
