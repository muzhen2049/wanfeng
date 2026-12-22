import { Link, NavLink, Outlet } from 'react-router-dom'
import { BookOpen, MessageCircle, Moon, ScanFace, Sparkles, Sprout, UserRound } from 'lucide-react'
import BrandMark from './Brand'
import { useApp } from '../lib/app-context'

const navItems = [
  { to: '/home', label: '今晚', short: '今晚', icon: Moon, end: true },
  { to: '/handbook', label: '恋爱秘籍', short: '秘籍', icon: BookOpen, end: false },
  { to: '/growth', label: '成长知识库', short: '成长', icon: Sprout, end: false },
  { to: '/style', label: '形象诊断', short: '形象', icon: ScanFace, end: false },
  { to: '/advisor', label: '恋爱军师', short: '军师', icon: MessageCircle, end: false },
  { to: '/practice', label: '演练场', short: '演练', icon: Sparkles, end: false },
  { to: '/me', label: '我的档案', short: '档案', icon: UserRound, end: false },
]

export default function Layout() {
  const { meta } = useApp()
  const online = !!meta?.aiEnabled

  return (
    <>
      <div className="app-bg" aria-hidden="true" />
      <div className="app-shell">
        <aside className="sidebar">
          <Link to="/" className="brand" aria-label="返回晚风封面">
            <BrandMark size={42} />
            <span className="brand-text">
              <span className="brand-name">晚风</span>
            </span>
          </Link>
          <p className="brand-line">
            今晚的风，
            <br />
            替你把话说软一点。
          </p>

          <nav className="side-nav" aria-label="主导航">
            {navItems.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => `side-link${isActive ? ' is-active' : ''}`}
                >
                  <Icon size={19} strokeWidth={1.7} />
                  <span>{item.label}</span>
                </NavLink>
              )
            })}
          </nav>

          <div className="sidebar-foot">
            <div className={`mode-pill ${online ? 'is-live' : 'is-demo'}`}>
              <span className="mode-dot" />
              {online ? '晚风 · 在线' : '演示模式'}
            </div>
            <p className="sidebar-note">
              {online ? '已接入 DeepSeek，会结合你的档案给出建议。' : '还没配置模型 Key，当前用内置示例思路陪你走流程。'}
            </p>
          </div>
        </aside>

        <header className="mobile-header">
          <Link to="/" className="mobile-brand" aria-label="返回晚风封面">
            <BrandMark size={30} />
            <span>晚风</span>
          </Link>
          <span className={`mode-pill mobile-mode ${online ? 'is-live' : 'is-demo'}`}>
            <span className="mode-dot" />
            {online ? '在线' : '演示模式'}
          </span>
        </header>

        <main className="main">
          <div className="page">
            <Outlet />
          </div>
        </main>

        <nav className="mobile-nav" aria-label="底部导航">
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `mobile-link${isActive ? ' is-active' : ''}`}
              >
                <Icon size={21} strokeWidth={1.8} />
                <span>{item.short}</span>
              </NavLink>
            )
          })}
        </nav>
      </div>
    </>
  )
}
