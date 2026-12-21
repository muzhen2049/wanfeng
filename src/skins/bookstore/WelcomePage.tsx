import { useEffect, useRef, useState } from 'react'
import { Link, Outlet } from 'react-router-dom'
import { ArrowLeft, Volume2, VolumeX } from 'lucide-react'
import lettering from './lettering.png'
import music from './breeze.mp3'
import { animateBookstore } from './breeze'
import './welcome.css'

const musicPreference = 'wanfeng_welcome_music'

export function WelcomeMusic() {
  const player = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const label = playing ? '暂停背景音乐' : '播放背景音乐'

  useEffect(() => {
    const audio = player.current!
    audio.volume = 0.45
    try {
      if (localStorage.getItem(musicPreference) !== 'off') {
        void audio.play().catch(() => setPlaying(false))
      }
    } catch {
      // 存储被禁用时，等待用户手动开启。
    }
    return () => audio.pause()
  }, [])

  function toggleMusic() {
    const audio = player.current!
    const shouldPlay = audio.paused
    if (shouldPlay) {
      void audio.play().catch(() => setPlaying(false))
    } else {
      audio.pause()
    }
    try {
      localStorage.setItem(musicPreference, shouldPlay ? 'on' : 'off')
    } catch {
      // 当前页面仍可控制音乐。
    }
  }

  return (
    <>
      <audio
        ref={player}
        src={music}
        loop
        preload="none"
        onPlaying={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      <button className="bookstore-control bookstore-music" type="button" onClick={toggleMusic} aria-label={label} title={label}>
        {playing ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
      </button>
    </>
  )
}

export function BookstoreLayout() {
  const landscape = useRef<HTMLCanvasElement>(null)
  const sky = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (landscape.current && sky.current) return animateBookstore(landscape.current, sky.current)
  }, [])

  return (
    <main className="bookstore-welcome" aria-label="晚风">
      <canvas ref={sky} className="bookstore-sky" width="600" height="260" aria-hidden="true" />
      <div className="bookstore-scene" aria-hidden="true">
        <canvas ref={landscape} width="1671" height="941" />
      </div>
      <Outlet />
    </main>
  )
}

export default function WelcomePage() {
  return (
    <>
      <h1 className="bookstore-lettering">
        <img src={lettering} alt="因为喜欢你，我开始认真地喜欢这个世界。" width="768" height="512" />
      </h1>
      <Link className="bookstore-enter" to="/home">点击进入</Link>
    </>
  )
}

export function BookstorePanel() {
  return (
    <>
      <Link className="bookstore-control bookstore-back" to="/" aria-label="返回封面" title="返回封面">
        <ArrowLeft aria-hidden="true" />
      </Link>
      <div className="bookstore-center">
        <section className="bookstore-glass">
          <h1 className="bookstore-title">晚风</h1>
          <Outlet />
        </section>
      </div>
    </>
  )
}

