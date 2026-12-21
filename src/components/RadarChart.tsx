export interface RadarDimension {
  name: string
  score: number
}

export default function RadarChart({ dimensions }: { dimensions: RadarDimension[] }) {
  const size = 440
  const height = 360
  const cx = 220
  const cy = 180
  const radius = 108
  const labelRadius = 134
  const n = Math.max(3, dimensions.length)

  const point = (index: number, value: number) => {
    const angle = ((-90 + (360 / n) * index) * Math.PI) / 180
    const r = radius * value
    return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r] as const
  }
  const polygon = (value: number) =>
    dimensions.map((_, i) => point(i, value).join(',')).join(' ')

  const dataPolygon = dimensions
    .map((d, i) => point(i, Math.max(0.04, Math.min(1, d.score / 100))).join(','))
    .join(' ')

  const labelPositions = dimensions.map((d, i) => {
    const angle = ((-90 + (360 / n) * i) * Math.PI) / 180
    const x = cx + Math.cos(angle) * labelRadius
    const y = cy + Math.sin(angle) * labelRadius
    const anchor: 'start' | 'end' | 'middle' = x > cx + 20 ? 'start' : x < cx - 20 ? 'end' : 'middle'
    return { x, y: y + 4, anchor, name: d.name }
  })

  return (
    <div className="radar-chart">
      <svg viewBox={`0 0 ${size} ${height}`} role="img" aria-label="五维能力雷达图">
        {[0.2, 0.4, 0.6, 0.8, 1].map((level) => (
          <polygon
            key={level}
            points={polygon(level)}
            fill={level === 1 ? 'rgba(255,216,165,0.025)' : 'none'}
            stroke="var(--line)"
            strokeWidth="1"
          />
        ))}
        {dimensions.map((_, i) => {
          const [x, y] = point(i, 1)
          return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="var(--line)" strokeWidth="1" />
        })}
        <polygon
          points={dataPolygon}
          fill="rgb(154 104 48 / 18%)"
          stroke="var(--amber)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {dimensions.map((d, i) => {
          const [x, y] = point(i, Math.max(0.04, Math.min(1, d.score / 100)))
          return <circle key={d.name} cx={x} cy={y} r="3.5" fill="var(--paper-solid)" stroke="var(--amber)" strokeWidth="1.5" />
        })}
        {labelPositions.map((label) => (
          <text
            key={label.name}
            x={label.x}
            y={label.y}
            textAnchor={label.anchor}
            fill="var(--muted)"
            fontSize="13"
            fontFamily="inherit"
          >
            {label.name}
          </text>
        ))}
      </svg>
    </div>
  )
}
