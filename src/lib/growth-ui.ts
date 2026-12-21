import {
  Activity,
  BookOpen,
  Camera,
  Droplets,
  MessageCircle,
  Palette,
  Scissors,
  Shirt,
  Smile,
  Sparkles,
  Wand2,
  Wind,
} from 'lucide-react'

/** Supabase 里 12 个一级主题（chapter_id）的图标。找不到的 id 回退到 BookOpen。 */
export const GROWTH_ROOT_ICONS: Record<string, typeof Sparkles> = {
  P01: Sparkles,
  P02: Droplets,
  P03: Scissors,
  P04: Smile,
  P05: Activity,
  P06: Shirt,
  P07: Palette,
  P08: Wind,
  P09: MessageCircle,
  P10: BookOpen,
  P11: Camera,
  P12: Wand2,
}

export function growthRootIcon(id: string): typeof Sparkles {
  return GROWTH_ROOT_ICONS[id] ?? BookOpen
}

/** Supabase 里一部分小类（如 50 种形象风格）带了三级标签；给它们一个稳定的颜色。 */
const DIM_CLASSES = ['dim-image', 'dim-taste', 'dim-expression', 'dim-emotion', 'dim-self'] as const

export function growthColorClass(chapterId: string): string {
  const index = Math.max(0, Number.parseInt(chapterId.replace(/\D/g, ''), 10) - 1) % DIM_CLASSES.length
  return DIM_CLASSES[Number.isFinite(index) ? index : 0]
}

export function growthReadingMinutes(hanCount: number): number {
  return Math.max(1, Math.ceil(hanCount / 500))
}

export function growthExcerpt(content: string, max = 110): string {
  const compact = content.replace(/\s+/g, ' ').trim()
  return compact.length <= max ? compact : compact.slice(0, max).replace(/\s+\S*$/, '') + '…'
}
