import { useId } from 'react'

export default function BrandMark({ size = 38 }: { size?: number }) {
  const id = useId()
  const gradient = id + '-gradient'
  const mask = id + '-mask'
  return (
    <svg
      className="brand-mark"
      width={size}
      height={size}
      viewBox="0 0 44 44"
      role="img"
      aria-label="晚风 logo"
    >
      <defs>
        <radialGradient id={gradient} cx="32%" cy="28%" r="80%">
          <stop offset="0" stopColor="#ffe7bc" />
          <stop offset="0.55" stopColor="#f6b568" />
          <stop offset="1" stopColor="#bd6c5f" />
        </radialGradient>
        <mask id={mask}>
          <rect width="44" height="44" fill="white" />
          <circle cx="30" cy="14" r="14" fill="black" />
        </mask>
      </defs>
      <circle cx="21" cy="23" r="16" fill={`url(#${gradient})`} mask={`url(#${mask})`} />
      <circle cx="8" cy="31" r="1.1" fill="#ffe7bc" opacity="0.8" />
      <circle cx="37" cy="34" r="0.9" fill="#ffe7bc" opacity="0.55" />
      <path d="M35 7l0.8 2.2 2.2 0.8-2.2 0.8L35 13l-0.8-2.2-2.2-0.8 2.2-0.8z" fill="#ffe7bc" opacity="0.7" />
    </svg>
  )
}
