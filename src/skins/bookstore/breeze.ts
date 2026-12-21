import sceneUrl from './glance.png'

type Context = CanvasRenderingContext2D

function layer(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas.getContext('2d')!
}

function fade(context: Context, gradient: CanvasGradient) {
  context.globalCompositeOperation = 'destination-in'
  context.fillStyle = gradient
  context.fillRect(0, 0, context.canvas.width, context.canvas.height)
  context.globalCompositeOperation = 'source-over'
}

// 从山脊以上取云，首尾交叠 84 像素，避免循环时出现接缝。
function cloudLayer(image: HTMLImageElement, near: boolean) {
  const strip = layer(600, 260)
  strip.drawImage(image, 0, -215)
  const edge = strip.createLinearGradient(516, 0, 600, 0)
  edge.addColorStop(0, 'black')
  edge.addColorStop(1, 'transparent')
  fade(strip, edge)
  if (near) {
    const distance = strip.createLinearGradient(0, 158, 0, 209)
    distance.addColorStop(0, 'black')
    distance.addColorStop(1, 'transparent')
    fade(strip, distance)
  }
  return strip.canvas
}

function createClouds(image: HTMLImageElement, sky: Context) {
  const near = cloudLayer(image, true)
  const far = cloudLayer(image, false)
  const horizon = sky.createLinearGradient(0, 0, 0, 260)
  horizon.addColorStop(0, 'transparent')
  horizon.addColorStop(0.16, 'black')
  horizon.addColorStop(0.9, 'black')
  horizon.addColorStop(1, 'transparent')
  const treeline = sky.createLinearGradient(545, 0, 600, 0)
  treeline.addColorStop(0, 'black')
  treeline.addColorStop(1, 'transparent')

  function drift(strip: HTMLCanvasElement, offset: number) {
    for (let x = 1032 - offset % 516; x > -strip.width; x -= 516) {
      sky.drawImage(strip, x, 0)
    }
  }

  return (context: Context, time: number) => {
    sky.clearRect(0, 0, 600, 260)
    drift(far, time * 2.6)
    drift(near, time * 7.5)
    fade(sky, horizon)
    fade(sky, treeline)
    context.drawImage(sky.canvas, 0, 215)
  }
}

// 原图坐标：枝叶中心、半径、枝梢摆幅。靠近镜头的枝条摆幅更大。
const branches = [
  [559, 26, 83, 62, 6], [707, 31, 105, 66, 5], [866, 27, 81, 69, 3],
  [1004, 67, 74, 110, 4], [1157, 64, 81, 99, 4], [1346, 29, 111, 69, 4],
  [1421, 47, 54, 63, 4], [1652, 106, 42, 91, 3],
  [756, 150, 80, 73, 2], [699, 222, 90, 75, 3], [738, 289, 45, 53, 2],
  [938, 263, 54, 99, 3], [896, 349, 37, 83, 2], [630, 436, 40, 61, 2],
  [878, 556, 62, 117, 2], [45, 652, 111, 113, 3], [40, 786, 74, 88, 2],
]

function createBranch(image: HTMLImageElement, [x, y, rx, ry, sway]: number[]) {
  const crop = layer(rx * 2, ry * 2)
  crop.drawImage(image, rx - x, ry - y)
  crop.scale(rx, ry)
  const edge = crop.createRadialGradient(1, 1, 0.72, 1, 1, 1)
  edge.addColorStop(0, 'black')
  edge.addColorStop(1, 'transparent')
  fade(crop, edge)

  return (context: Context, time: number) => {
    const phase = time * 1.8 + x * 0.012 + y * 0.008
    const gust = 0.72 + 0.28 * Math.sin(time * 0.83 + x * 0.006)
    const swing = gust * sway * (Math.sin(phase) + 0.26 * Math.sin(phase * 2.7))
    context.save()
    context.translate(x, y - ry)
    context.rotate(swing / ry)
    context.drawImage(crop.canvas, -rx, 0)
    context.restore()
  }
}

function sunlight(context: Context, x: number, y: number, radius: number, intensity: number) {
  const glow = context.createRadialGradient(x, y, 0, x, y, radius)
  glow.addColorStop(0, `rgba(255, 220, 125, ${intensity})`)
  glow.addColorStop(1, 'rgba(255, 212, 92, 0)')
  context.fillStyle = glow
  context.fillRect(x - radius, y - radius, radius * 2, radius * 2)
}

function drawLight(context: Context, time: number) {
  context.save()
  context.globalCompositeOperation = 'screen'
  const breeze = Math.sin(time * 1.35)
  sunlight(context, 990, 212, 114, 0.1 + 0.06 * breeze)
  sunlight(context, 1435, 337, 80, 0.09 - 0.04 * breeze)
  context.save()
  context.translate(698, 802)
  context.scale(1, 0.45)
  for (let i = 0; i < 15; i++) {
    const phase = time * 1.6 + i * 1.7
    const x = Math.sin(i * 5) * 170 + 12 * Math.sin(phase)
    const y = Math.cos(i * 3) * 222 + 9 * breeze
    sunlight(context, x, y, 28 + i * 2, 0.12 + 0.1 * Math.sin(phase))
  }
  context.restore()
  for (let i = 0; i < 44; i++) {
    const phase = time * (0.42 + i % 5 * 0.1) + i * 7
    const x = 532 + (i * 227) % 1120 + 24 * Math.sin(phase)
    const y = 100 + (i * 137) % 725 + 14 * Math.cos(phase * 0.71)
    const brightness = Math.max(0, Math.sin(phase * 1.3))
    if (!brightness || (x > 1050 && x < 1250 && y < 365) || (x > 1430 && y > 340 && y < 490)) continue
    sunlight(context, x, y, 6, 0.38 * brightness)
    context.fillStyle = `rgba(255, 248, 193, ${brightness})`
    context.beginPath()
    context.arc(x, y, 0.8 + i % 3 * 0.55, 0, Math.PI * 2)
    context.fill()
  }
  context.restore()
}

// 以叶脉为轴翻转，向光面和背光面分别着色。
function drawLeaves(context: Context, time: number) {
  const origins = [753, 1410, 936, 824, 1650, 1040]
  origins.forEach((origin, index) => {
    const progress = (time / (12 + index) + index / origins.length) % 1
    const phase = progress * Math.PI * 6 + index * 3
    const x = origin - progress ** 1.6 * 240 + 53 * Math.sin(phase)
    const y = progress * 1030 - 44 + 17 * Math.sin(phase * 2)
    const tilt = Math.cos(phase * 1.65)
    const size = 0.55 + index % 3 * 0.24
    context.save()
    context.translate(x, y)
    context.rotate(0.7 + 1.12 * Math.cos(phase))
    context.scale(size, size * tilt)
    context.fillStyle = tilt > 0 ? '#98a82e' : '#698233'
    context.beginPath()
    context.moveTo(-13, 0)
    context.bezierCurveTo(-6, -7, 1, -10, 13, 1)
    context.quadraticCurveTo(0, 10, -13, 0)
    context.fill()
    context.fillStyle = tilt > 0 ? '#d7d349' : '#a6af38'
    context.beginPath()
    context.moveTo(-13, 0)
    context.bezierCurveTo(-6, -7, 1, -10, 13, 1)
    context.quadraticCurveTo(1, -3, -13, 0)
    context.fill()
    context.restore()
  })
}

export function animateBookstore(canvas: HTMLCanvasElement, sky: HTMLCanvasElement) {
  const context = canvas.getContext('2d')
  const clouds = sky.getContext('2d')
  if (!context || !clouds) return

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const image = new Image()
  let frame = 0
  let time = 0
  let last = 0
  let paint: (() => void) | undefined

  function tick(now: number) {
    if (now - last >= 1000 / 30 - 1) {
      time += Math.min(now - last, 100) / 1000
      last = now
      paint?.()
    }
    frame = requestAnimationFrame(tick)
  }

  function resume() {
    cancelAnimationFrame(frame)
    if (document.hidden || reduced.matches || !paint) return
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }

  image.onload = () => {
    const drawClouds = createClouds(image, clouds)
    const branchesInWind = branches.map(branch => createBranch(image, branch))
    paint = () => {
      context.drawImage(image, 0, 0)
      drawClouds(context, time)
      for (const drawBranch of branchesInWind) drawBranch(context, time)
      drawLight(context, time)
      drawLeaves(context, time)
    }
    resume()
  }
  image.src = sceneUrl
  reduced.addEventListener('change', resume)
  document.addEventListener('visibilitychange', resume)
  return () => {
    image.onload = null
    cancelAnimationFrame(frame)
    reduced.removeEventListener('change', resume)
    document.removeEventListener('visibilitychange', resume)
  }
}
