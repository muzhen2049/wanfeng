// 成长知识库浏览器验收（2026-12-21 · Supabase 实操知识库）
// 登录 → 首页入口 → 主题地图 → 文章筛选/搜索/加载更多 → 文章详情 → 来源 → 内容说明 → 手机 390px
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'

const BASE = process.env.BASE_URL || 'http://127.0.0.1:8787'
const OUT = path.resolve(process.cwd(), 'docs', 'screenshots')

function readEnvValue(key) {
  const lines = fs.readFileSync(path.resolve(process.cwd(), '.env'), 'utf8').split(/\r?\n/)
  const line = lines.find((l) => l.trim().startsWith(key + '='))
  return line ? line.slice(line.indexOf('=') + 1).trim() : ''
}

const invite = process.env.VISUAL_INVITE || readEnvValue('WANFENG_INVITE_CODE')
const nickname = process.env.VISUAL_NICKNAME || '阿泽'
if (!invite) throw new Error('missing invite code')
const executablePath = ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'].find((p) => fs.existsSync(p))
if (!executablePath) throw new Error('no Chrome/Edge')

const browser = await chromium.launch({ executablePath, headless: true })
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'zh-CN' })
const page = await context.newPage()
const errors = []
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
page.on('pageerror', (e) => errors.push(e.message))
page.on('response', (res) => { if (res.status() >= 400) errors.push(`[${res.status()}] ${res.url()}`) })

async function shot(name) {
  await page.screenshot({ path: path.join(OUT, name) })
  console.log('  📸', name)
}
async function getText(selector) {
  return (await page.locator(selector).first().innerText()).replace(/\s+/g, ' ').trim()
}
async function hasText(text) {
  return (await page.getByText(text, { exact: false }).count()) > 0
}

try {
  console.log('1. 登录，检查首页成长入口')
  await page.goto(BASE + '/login', { waitUntil: 'networkidle' })
  await page.getByPlaceholder('例如 WF-XXXX-XXXX').fill(invite)
  await page.getByPlaceholder('2–20 个字，可以只是一个昵称').fill(nickname)
  await page.getByRole('button', { name: /进入晚风/ }).click()
  await page.waitForURL((url) => url.pathname === '/home' || url.pathname === '/menu')
  await page.goto(BASE + '/home', { waitUntil: 'networkidle' })
  await page.waitForSelector('.home-page')
  const banner = await getText('.growth-home-banner')
  console.log('  banner:', banner.slice(0, 160))
  if (!banner.includes('209 篇')) throw new Error('home banner should show 209 articles from Supabase')
  if (banner.includes('价值观审核的观点')) throw new Error('old local claims text should be gone')
  await shot('47-home-with-growth.png')

  console.log('2. 成长知识库总览：Supabase 主题地图')
  await page.goto(BASE + '/growth', { waitUntil: 'networkidle' })
  await page.waitForSelector('.growth-page')
  await page.waitForSelector('.growth-article-card')
  await page.waitForTimeout(200)
  const topics = await page.locator('.growth-topic-card').count()
  const initialArticles = await page.locator('.growth-article-card').count()
  const heroMark = await getText('.growth-hero-mark')
  console.log('  topics:', topics, '| first page articles:', initialArticles, '| hero:', heroMark)
  if (topics !== 12) throw new Error('expected 12 top-level topics, got ' + topics)
  if (initialArticles !== 24) throw new Error('expected first 24 articles, got ' + initialArticles)
  if (!heroMark.includes('209')) throw new Error('hero should show 209 articles')
  if (!(await hasText('Supabase 已连接'))) throw new Error('missing Supabase connection badge')
  if ((await page.locator('.claim-card').count()) > 0) throw new Error('old claim cards should be gone')
  const mapText = await getText('.growth-topic-map')
  if (!mapText.includes('护肤与个人卫生') || !mapText.includes('摄影与线上形象')) throw new Error('topic map missing expected roots')
  await shot('40-growth-overview.png')

  await page.locator('.growth-claims').scrollIntoViewIfNeeded()
  await page.waitForTimeout(150)
  await shot('41-growth-articles.png')

  console.log('3. 分类筛选：护肤 → 二级分类 → 4 篇；P07 三级风格')
  const rootChip = page.locator('.growth-claims .filter-row').first().locator('.chip-btn').filter({ hasText: '护肤与个人卫生' }).first()
  await rootChip.click()
  await page.waitForTimeout(180)
  const rootBand = await getText('.growth-claims .section-band')
  console.log('  root filter band:', rootBand.slice(0, 100))
  if (!rootBand.includes('39 篇')) throw new Error('root filter should show 39 skincare articles: ' + rootBand)
  const subRow = page.locator('.growth-claims .growth-subcategory-row').first()
  const moduleChip = subRow.locator('.chip-btn').filter({ hasText: '肤质与护肤需求判断' }).first()
  await moduleChip.click()
  await page.waitForTimeout(180)
  const moduleBand = await getText('.growth-claims .section-band')
  console.log('  module filter band:', moduleBand.slice(0, 100))
  if (!moduleBand.includes('4 篇')) throw new Error('module filter should show 4 articles: ' + moduleBand)
  await shot('42-growth-category-filter.png')

  await page.getByRole('button', { name: '重置筛选' }).click()
  await page.waitForTimeout(120)
  const p07Chip = page.locator('.growth-claims .filter-row').first().locator('.chip-btn').filter({ hasText: '50种形象风格' }).first()
  await p07Chip.click()
  await page.waitForTimeout(150)
  const styleModule = page.locator('.growth-claims .growth-subcategory-row').first().locator('.chip-btn').filter({ hasText: '50种逐一风格卡' }).first()
  await styleModule.click()
  await page.waitForTimeout(150)
  const styleCount = await page.locator('.growth-claims .growth-style-row .chip-btn').count()
  console.log('  style chips (incl. 全部):', styleCount)
  if (styleCount !== 51) throw new Error('expected 50 styles + 全部, got ' + styleCount)
  const styleChip = page.locator('.growth-claims .growth-style-row .chip-btn').filter({ hasText: '干净清爽' }).first()
  await styleChip.click()
  await page.waitForTimeout(150)
  const styleBand = await getText('.growth-claims .section-band')
  console.log('  style filter band:', styleBand.slice(0, 100))
  if (!styleBand.includes('1 篇')) throw new Error('style filter should show 1 article: ' + styleBand)
  const styleTitle = await getText('.growth-article-card h2')
  console.log('  style article title:', styleTitle.slice(0, 60))
  if (!styleTitle.includes('干净清爽')) throw new Error('style article title mismatch')

  console.log('4. 关键词搜索与加载更多')
  await page.goto(BASE + '/growth', { waitUntil: 'networkidle' })
  await page.waitForSelector('.growth-article-card')
  await page.locator('.growth-claim-search input').fill('敏感')
  await page.waitForTimeout(180)
  const searchCount = await page.locator('.growth-article-card').count()
  console.log('  search 敏感 first page results:', searchCount)
  if (searchCount < 1) throw new Error('search 敏感 should find articles')
  await shot('43-growth-search.png')
  await page.locator('.growth-claim-search input').fill('')
  await page.waitForTimeout(180)
  const more = page.getByRole('button', { name: /再看 24 篇/ })
  if ((await more.count()) < 1) throw new Error('load more button not found')
  await more.click()
  await page.waitForTimeout(150)
  const afterMore = await page.locator('.growth-article-card').count()
  console.log('  after load more:', afterMore)
  if (afterMore !== 48) throw new Error('load more should show 48 articles')

  console.log('5. 文章详情：内容、来源、图示、示例性质')
  const first = page.locator('.growth-article-card').first()
  const firstTitle = (await first.locator('h2').innerText()).trim()
  await first.click()
  await page.waitForSelector('.growth-article-page')
  await page.waitForTimeout(180)
  const detailTitle = await getText('.growth-article-page .article-title')
  console.log('  detail:', detailTitle.slice(0, 60))
  if (!detailTitle.includes(firstTitle.slice(0, 12))) throw new Error('detail title mismatch')
  const refCount = await page.locator('.growth-source-ref').count()
  const imgCount = await page.locator('.growth-image-card').count()
  console.log('  source refs:', refCount, '| image captions:', imgCount, '| example note:', (await hasText('示例性质：')))
  if (refCount < 1) throw new Error('article should show source references')
  if (imgCount < 1) throw new Error('article should show image metadata')
  if (!(await hasText('示例性质：'))) throw new Error('article should show example type')
  if (!(await hasText('图片文件尚未上传到 Storage'))) throw new Error('missing image storage note')
  await shot('44-growth-article.png')

  console.log('6. 来源与内容说明')
  await page.goto(BASE + '/growth?tab=sources', { waitUntil: 'networkidle' })
  await page.waitForSelector('.growth-source-list')
  const sourceCount = await page.locator('.growth-source-card').count()
  console.log('  visible sources:', sourceCount, '| intro contains 260:', (await getText('.growth-source-intro')).includes('260'))
  if (sourceCount !== 30) throw new Error('expected first 30 sources, got ' + sourceCount)
  await page.locator('.growth-claim-search input').fill('NHS')
  await page.waitForTimeout(180)
  const sourceSearchCount = await page.locator('.growth-source-card').count()
  console.log('  NHS source results:', sourceSearchCount)
  if (sourceSearchCount < 1) throw new Error('source search NHS should return sources')
  await page.locator('.growth-claim-search input').fill('')
  await page.waitForTimeout(150)
  await page.locator('.growth-source-list-spaced').scrollIntoViewIfNeeded()
  await page.waitForTimeout(120)
  await shot('45-growth-sources.png')

  await page.getByRole('tab', { name: /内容说明/ }).click()
  await page.waitForSelector('.growth-about')
  const aboutText = await getText('.growth-about')
  console.log('  about has counts:', aboutText.includes('209'), aboutText.includes('151'), aboutText.includes('207'))
  if (!aboutText.includes('209') || !aboutText.includes('151')) throw new Error('about counts missing')
  if (!aboutText.includes('图片文件尚未上传')) throw new Error('about should mention image files not uploaded')
  if (!aboutText.includes('30 天计划不在本版中')) throw new Error('about should state no 30-day plan')
  const statsCount = await page.locator('.growth-about-stats > div').count()
  if (statsCount !== 6) throw new Error('expected 6 about stats, got ' + statsCount)
  await page.locator('.growth-about-stats').scrollIntoViewIfNeeded()
  await page.waitForTimeout(120)
  await shot('46-growth-about.png')

  console.log('7. 手机 390×844')
  await page.setViewportSize({ width: 390, height: 844 })
  const mobile = [
    ['/growth', '.growth-topic-grid', '51-mobile-growth-overview.png'],
    ['/growth?tab=about', '.growth-about', '53-mobile-growth-about.png'],
    ['/growth?tab=sources', '.growth-source-list', '56-mobile-growth-sources.png'],
    ['/growth/library/WF2-P01-M01-001', '.growth-article-page', '54-mobile-growth-article.png'],
    ['/home', '.home-page', '55-mobile-growth-home.png'],
  ]
  for (const [url, sel, file] of mobile) {
    await page.goto(BASE + url, { waitUntil: 'networkidle' })
    await page.waitForSelector(sel)
    await page.waitForTimeout(150)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    console.log(`  ${file}: horizontal overflow = ${overflow}px`)
    if (overflow > 1) throw new Error('mobile horizontal overflow: ' + overflow)
    if (!['.home-page', '.growth-article-page'].includes(sel)) {
      await page.locator(sel).scrollIntoViewIfNeeded()
      await page.waitForTimeout(120)
    }
    await shot(file)
  }
  await page.goto(BASE + '/growth', { waitUntil: 'networkidle' })
  await page.waitForSelector('.growth-article-card')
  await page.locator('.growth-claims').scrollIntoViewIfNeeded()
  await page.waitForTimeout(150)
  const overflowClaims = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  console.log('  52-mobile-growth-articles.png: horizontal overflow =', overflowClaims + 'px')
  if (overflowClaims > 1) throw new Error('mobile claims overflow: ' + overflowClaims)
  await shot('52-mobile-growth-articles.png')
  const mobileNav = await page.locator('.mobile-link').count()
  console.log('  mobile nav items:', mobileNav)

  console.log('\nconsole errors:', errors.length)
  for (const e of errors) console.log('  ', e)
  if (errors.length) throw new Error('console errors present')
  console.log('GROWTH VISUAL CHECK PASSED')
} catch (err) {
  console.error('GROWTH VISUAL FAILED', err)
  try { await page.screenshot({ path: path.join(OUT, 'growth-failure.png') }) } catch {}
  process.exitCode = 1
} finally {
  await browser.close()
}
