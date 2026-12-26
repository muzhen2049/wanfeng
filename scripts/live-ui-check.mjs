// 真模型模式下的浏览器在线状态验证（不发 AI 消息，只确认 UI 显示「在线」并无演示提示）
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'

const BASE = process.env.BASE_URL || 'http://127.0.0.1:8787'
const OUT = path.resolve(process.cwd(), 'docs', 'screenshots')
const envLines = fs.readFileSync(path.resolve(process.cwd(), '.env'), 'utf8').split(/\r?\n/)
const invite = envLines.find((l) => l.startsWith('WANFENG_INVITE_CODE='))?.split('=').slice(1).join('=')?.trim().split(',')[0].trim()
if (!invite) throw new Error('no invite code')

const executablePath = ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'].find((p) => fs.existsSync(p))
if (!executablePath) throw new Error('no Chrome/Edge')
const browser = await chromium.launch({ executablePath, headless: true })
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'zh-CN' })
const page = await context.newPage()
const errors = []
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
page.on('pageerror', (e) => errors.push(e.message))

try {
  await page.goto(BASE + '/', { waitUntil: 'networkidle' })
  await page.getByRole('link', { name: '点击进入' }).click()
  await page.waitForURL('**/login')
  await page.waitForSelector('.login-status')
  const loginStatus = await page.locator('.login-status').innerText()
  console.log('login status:', loginStatus)
  if (!loginStatus.includes('自带模型 Key')) throw new Error('登录页没有显示 BYOK 提示')
  await page.screenshot({ path: path.join(OUT, '25-live-login.png') })

  await page.getByPlaceholder('例如 WF-XXXX-XXXX').fill(invite)
  await page.getByPlaceholder('2–20 个字，可以只是一个昵称').fill('阿泽')
  await page.getByRole('button', { name: /进入晚风/ }).click()
  await page.waitForURL(BASE + '/home')
  await page.waitForSelector('.home-page')
  await page.waitForTimeout(300)
  const modeTexts = await page.locator('.mode-pill').allInnerTexts()
  console.log('home mode labels:', modeTexts)
  if (!modeTexts.join(' ').includes('在线')) throw new Error('首页/侧栏没有显示在线')
  const demoBanners = await page.locator('.demo-banner').count()
  console.log('demo banners on home:', demoBanners)
  await page.screenshot({ path: path.join(OUT, '26-live-home.png') })

  await page.goto(BASE + '/advisor', { waitUntil: 'networkidle' })
  await page.waitForSelector('.chat-shell')
  await page.waitForTimeout(300)
  const advDemo = await page.locator('.demo-banner').count()
  console.log('demo banners on advisor:', advDemo, '| step text:', await page.locator('.welcome-note').innerText())
  if (advDemo !== 0) throw new Error('在线模式的军师页不应出现演示模式横幅')
  await page.screenshot({ path: path.join(OUT, '27-live-advisor-empty.png') })

  await page.evaluate(() => fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }))
  console.log('console errors:', errors.length)
  for (const e of errors) console.log(' ', e)
  if (errors.length) throw new Error('console errors present')
  console.log('LIVE UI CHECK PASSED')
} finally {
  await browser.close()
}
