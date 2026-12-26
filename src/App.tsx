import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AppContext, useApp, type AppContextValue } from './lib/app-context'
import { ApiError, api } from './lib/api'
import type { HandbookData, Meta, ProfileData } from './lib/types'
import BrandMark from './components/Brand'
import Layout from './components/Layout'
import WelcomePage, { BookstoreLayout, BookstorePanel, WelcomeMusic } from './skins/bookstore/WelcomePage'
import LoginPage from './pages/LoginPage'
import HomePage from './pages/HomePage'
import HandbookPage from './pages/HandbookPage'
import CoursePage from './pages/CoursePage'
import ScenarioPage from './pages/ScenarioPage'
import CasePage from './pages/CasePage'
import ExercisePage from './pages/ExercisePage'
import GrowthPage from './pages/GrowthPage'
import GrowthArticlePage from './pages/GrowthArticlePage'
import StylePage from './pages/StylePage'
import AiSettingsPage from './pages/AiSettingsPage'
import AdvisorPage from './pages/AdvisorPage'
import PracticeHomePage from './pages/PracticeHomePage'
import { StoryLayout, Lobby, Library, NewStory } from './story/Story'
import StoryPlay from './story/StoryPlay'
import PracticeSetupPage from './pages/PracticeSetupPage'
import PracticeSessionPage from './pages/PracticeSessionPage'
import ProfilePage from './pages/ProfilePage'

function SplashScreen({ text = '正在为你调频…' }: { text?: string }) {
  return (
    <div className="boot-screen">
      <div className="boot-logo">
        <BrandMark size={64} />
      </div>
      <p className="boot-brand">晚风</p>
      <p className="boot-text">
        <span className="spinner spinner-small" /> {text}
      </p>
    </div>
  )
}

function BootErrorScreen({ message }: { message: string }) {
  return (
    <div className="boot-screen">
      <div className="boot-logo">
        <BrandMark size={64} />
      </div>
      <p className="boot-brand">晚风</p>
      <p className="boot-error">{message}</p>
      <button className="btn btn-primary" onClick={() => window.location.reload()}>
        再试一次
      </button>
    </div>
  )
}

function AppProvider({ children }: { children: ReactNode }) {
  const [meta, setMeta] = useState<Meta | null>(null)
  const [profile, setProfile] = useState<ProfileData | null>(null)
  const [handbook, setHandbook] = useState<HandbookData | null>(null)
  const [handbookError, setHandbookError] = useState('')
  const handbookRequest = useRef(0)
  const { pathname } = useLocation()
  const [loading, setLoading] = useState(true)
  const [bootError, setBootError] = useState('')

  const refreshProfile = useCallback(async () => {
    const p = await api<ProfileData>('/api/profile')
    setProfile(p)
    return p
  }, [])

  const refreshHandbook = useCallback(async (signal?: AbortSignal) => {
    const request = ++handbookRequest.current
    setHandbookError('')
    try {
      const data = await api<HandbookData>('/api/handbook', { signal })
      if (request === handbookRequest.current && !signal?.aborted) setHandbook(data)
      return data
    } catch (err) {
      if (request === handbookRequest.current && !signal?.aborted) {
        setHandbookError(err instanceof Error ? err.message : '恋爱秘籍暂时无法加载。')
      }
      throw err
    }
  }, [])

  const userId = profile?.user.id
  const handbookView = pathname === '/handbook' || pathname === '/handbook/'
    ? 'index'
    : pathname.startsWith('/handbook/') ? 'detail' : pathname === '/home' ? 'home' : null

  useEffect(() => {
    if (!userId || !handbookView) return
    const controller = new AbortController()
    void refreshHandbook(controller.signal).catch(() => {})
    return () => controller.abort()
  }, [userId, handbookView, refreshHandbook])

  const refreshAll = useCallback(async () => {
    try {
      const m = await api<Meta>('/api/meta')
      setMeta(m)
      const p = await api<ProfileData>('/api/profile')
      setProfile(p)
      setBootError('')
      return true
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setProfile(null)
        setHandbook(null)
        return false
      }
      throw err
    }
  }, [])

  const logout = useCallback(async () => {
    try {
      await api('/api/auth/logout', { method: 'POST' })
    } finally {
      handbookRequest.current++
      setProfile(null)
      setHandbook(null)
      setHandbookError('')
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    async function boot() {
      try {
        const m = await api<Meta>('/api/meta')
        if (cancelled) return
        setMeta(m)
        const session = await api<{ authenticated: boolean }>('/api/auth/session')
        if (cancelled) return
        if (!session.authenticated) {
          setProfile(null)
          setHandbook(null)
          return
        }
        const p = await api<ProfileData>('/api/profile')
        if (cancelled) return
        setProfile(p)
      } catch (err) {
        if (!cancelled) {
          if (err instanceof ApiError && err.status === 401) {
            setProfile(null)
            setHandbook(null)
          } else {
            setBootError(err instanceof Error ? err.message : '加载失败了，请刷新重试。')
          }
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void boot()
    return () => {
      cancelled = true
    }
  }, [])

  const value: AppContextValue = {
    meta,
    profile,
    handbook,
    handbookError,
    loading,
    bootError,
    refreshProfile,
    refreshHandbook,
    refreshAll,
    logout,
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

function ProtectedLayout({ children }: { children?: ReactNode }) {
  const { loading, profile, meta, bootError } = useApp()
  const location = useLocation()

  if (loading) return children ? null : <SplashScreen />

  if (bootError && !profile && !meta) return <BootErrorScreen message={bootError} />
  if (!profile) return <Navigate to="/login" replace state={{ from: location }} />
  if (!meta) return <BootErrorScreen message={bootError || '晚风的服务信息没加载出来，刷新一下试试。'} />

  return children ?? <Layout />
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <Routes>
          <Route element={<BookstoreLayout />}>
            <Route path="/" element={<WelcomePage />} />
            <Route element={<BookstorePanel />}>
              <Route path="/login" element={<LoginPage />} />
            </Route>
          </Route>
          <Route path="/menu" element={<Navigate to="/home" replace />} />
          <Route path="/practice" element={<ProtectedLayout><StoryLayout /></ProtectedLayout>}>
            <Route index element={<Lobby />} />
            <Route path="story/new" element={<NewStory />} />
            <Route path="stories" element={<Library />} />
            <Route path="album" element={<Library album />} />
            <Route path="story/:id" element={<StoryPlay />} />
          </Route>
          <Route element={<ProtectedLayout />}>
            <Route path="/home" element={<HomePage />} />
            <Route path="/handbook" element={<HandbookPage />} />
            <Route path="/handbook/course/:id" element={<CoursePage />} />
            <Route path="/handbook/scenario/:id" element={<ScenarioPage />} />
            <Route path="/handbook/case/:id" element={<CasePage />} />
            <Route path="/handbook/exercise/:id" element={<ExercisePage />} />
            <Route path="/growth" element={<GrowthPage />} />
            <Route path="/growth/library/:id" element={<GrowthArticlePage />} />
            <Route path="/style" element={<StylePage />} />
            <Route path="/ai-settings" element={<AiSettingsPage />} />
            <Route path="/advisor" element={<AdvisorPage />} />
            <Route path="/advisor/:id" element={<AdvisorPage />} />
            <Route path="/practice/free" element={<PracticeHomePage />} />
            <Route path="/practice/new" element={<PracticeSetupPage />} />
            <Route path="/practice/:id" element={<PracticeSessionPage />} />
            <Route path="/me" element={<ProfilePage />} />
            <Route path="*" element={<Navigate to="/home" replace />} />
          </Route>
        </Routes>
        <WelcomeMusic />
      </AppProvider>
    </BrowserRouter>
  )
}
