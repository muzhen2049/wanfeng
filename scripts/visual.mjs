// 真实浏览器验收脚本（Playwright Core + 本机 Chrome，不下载浏览器）
// 用法：node scripts/visual.mjs   （需先启动 http://127.0.0.1:8787）

import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'

const BASE = process.env.BASE_URL || 'http://127.0.0.1:8787'
const OUT = path.resolve(process.cwd(), 'docs', 'screenshots')
fs.mkdirSync(OUT, { recursive: true })

function readInvite() {
  const p = path.resolve(process.cwd(), '.env')
  for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*WANFENG_INVITE_CODE\s*=\s*(.*)\s*$/)
    if (m) return m[1].trim()
  }
  throw new Error('没有找到 WANFENG_INVITE_CODE')
}

const chromePaths = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
]
const executablePath = chromePaths.find((p) => fs.existsSync(p))
if (!executablePath) throw new Error('没有找到可用 Chrome/Edge')

const invite = readInvite()

async function shot(page, name, fullPage = false) {
  const file = path.join(OUT, name)
  await page.screenshot({ path: file, fullPage })
  console.log('  📸', name)
}

async function main() {
  const browser = await chromium.launch({ executablePath, headless: true })
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1, locale: 'zh-CN' })
  const page = await context.newPage()
  const consoleErrors = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(`[console] ${msg.text()}`)
  })
  page.on('pageerror', (err) => consoleErrors.push(`[pageerror] ${err.message}`))
  page.on('response', (res) => {
    if (res.status() >= 400 && !res.url().includes('/api/auth/login')) consoleErrors.push(`[http ${res.status()}] ${res.url()}`)
  })

  console.log('1. 登录页')
  await page.goto(BASE + '/', { waitUntil: 'networkidle' })
  await page.getByRole('link', { name: '点击进入' }).click()
  await page.waitForURL('**/login')
  console.log('  url:', page.url())
  console.log('  h1:', (await page.locator('h1').first().innerText()).replace(/\n/g, ' / '))
  await shot(page, '01-login.png')

  console.log('2. 登录进入晚风')
  await page.getByPlaceholder('例如 WF-XXXX-XXXX').fill(invite)
  await page.getByPlaceholder('2–20 个字，可以只是一个昵称').fill('阿泽')
  await page.getByRole('button', { name: /进入晚风/ }).click()
  await page.waitForURL(BASE + '/home')
  await page.waitForSelector('.home-page')
  await page.waitForTimeout(400)
  console.log('  home:', (await page.locator('.home-greeting').innerText()).replace(/\n/g, ' '))
  await shot(page, '02-home.png')

  console.log('3. 我的档案：填写 + 添加关系')
  await page.goto(BASE + '/me', { waitUntil: 'networkidle' })
  await page.waitForSelector('.profile-page')
  const meTextareas = page.locator('.profile-form-grid textarea')
  await meTextareas.nth(0).fill('27 岁，做产品，恋爱经验不多。遇到喜欢的人反而容易想太多，慢热。')
  await meTextareas.nth(1).fill('她一冷淡我就忍不住连发消息问；一着急就讲道理，忘了先听她说。')
  await meTextareas.nth(2).fill('先学会接住情绪，再表达自己。尊重她的节奏，也不委屈自己。')
  await page.getByRole('button', { name: /保存我的档案/ }).click()
  await page.waitForSelector('.saved-message')

  if ((await page.locator('.rel-card').count()) === 0) {
    const addRelBtn = page.getByRole('button', { name: /添加一个她|添加第一个她/ }).first()
    await addRelBtn.click()
    await page.waitForSelector('.modal-card')
    await page.locator('.modal-card input').first().fill('小满')
    const relSelect = page.locator('.modal-card select')
    await relSelect.selectOption('ambiguous')
    const relTextareas = page.locator('.modal-card textarea')
    await relTextareas.nth(0).fill('慢热内向，喜欢猫和摄影，需要安全感。嘴上说没事，其实希望被认真问一句。')
    await relTextareas.nth(1).fill('朋友聚会认识，已经聊了一个月。最近我有点急着邀约，她回消息变慢了一点。')
    await page.getByRole('button', { name: /收好她的档案/ }).click()
    await page.waitForSelector('.rel-card')
  }
  await page.waitForTimeout(300)
  await shot(page, '03-profile.png')
  await shot(page, '03b-profile-full.png', true)

  console.log('4. 恋爱军师：新对话 + 流式回复')
  await page.goto(BASE + '/advisor', { waitUntil: 'networkidle' })
  await page.waitForSelector('.chat-shell')
  await shot(page, '04-advisor-empty.png')
  const relOptions = await page.locator('#relationship-select option').allInnerTexts()
  console.log('  relationship options:', relOptions.join(' | '))
  await page.locator('#relationship-select').selectOption({ index: 1 })
  await page.getByPlaceholder(/说说她的原话/).fill('她回消息特别慢，我是不是应该再发一条问问她？我们最近本来聊得挺好的。')
  await page.getByRole('button', { name: '发送', exact: true }).click()
  await page.waitForFunction(() => {
    const els = [...document.querySelectorAll('.msg-bubble-assistant')]
    const last = els[els.length - 1]
    return last && !last.querySelector('.stream-cursor') && !last.querySelector('.typing-dots') && last.innerText.length > 80
  }, null, { timeout: 20000 })
  await page.waitForTimeout(500)
  console.log('  conversation url:', page.url())
  console.log('  reply length:', (await page.locator('.msg-bubble-assistant').last().innerText()).length)
  await shot(page, '05-advisor-reply.png')

  console.log('5. 恋爱秘籍：四类内容与搜索')
  await page.goto(BASE + '/handbook', { waitUntil: 'networkidle' })
  await page.waitForSelector('.handbook-page')
  await shot(page, '06-handbook-courses.png')
  await page.getByRole('tab', { name: /情境速查/ }).click()
  await page.waitForTimeout(250)
  await shot(page, '07-handbook-scenarios.png')
  await page.locator('.scenario-card').first().click()
  await page.waitForSelector('.scenario-detail')
  await shot(page, '08-scenario-detail.png')
  await shot(page, '08b-scenario-detail-full.png', true)
  await page.goto(BASE + '/handbook?tab=case', { waitUntil: 'networkidle' })
  await page.waitForSelector('.case-view')
  await shot(page, '09-handbook-cases.png')
  await page.locator('.case-card').first().click()
  await page.waitForSelector('.case-detail')
  await shot(page, '10-case-detail.png')
  await shot(page, '10b-case-detail-full.png', true)
  await page.goto(BASE + '/handbook/course/c01', { waitUntil: 'networkidle' })
  await page.waitForSelector('.course-detail')
  await shot(page, '11-course-detail.png')
  await page.locator('.article-actions .btn').first().click()
  await page.waitForTimeout(500)
  await page.goto(BASE + '/handbook?tab=exercise', { waitUntil: 'networkidle' })
  await page.waitForSelector('.exercise-view')
  await shot(page, '12-handbook-exercises.png')
  await page.locator('.exercise-row').first().click()
  await page.waitForSelector('.exercise-detail')
  await page.locator('#reflection').fill('事实：她回了一个「哦」，比平时短。可能：今天累了，也可能有点失落。确认：「我感觉你有点不开心，是我刚才没认真听吗？」')
  await page.getByRole('button', { name: /保存回答/ }).click()
  await page.waitForSelector('.saved-message')
  await shot(page, '13-exercise-detail.png')
  await page.getByRole('button', { name: /参考思路/ }).click()
  await shot(page, '13b-exercise-sample.png')

  console.log('6. 演练场：预设 → 对话 → 救场 → 复盘')
  await page.goto(BASE + '/practice', { waitUntil: 'networkidle' })
  await page.getByRole('link', { name: '自由演练' }).click()
  await page.waitForSelector('.practice-home')
  await shot(page, '14-practice-home.png')
  await page.locator('.preset-card').first().click()
  await page.waitForSelector('.practice-setup')
  await page.waitForTimeout(250)
  await shot(page, '15-practice-setup.png')
  // 用「她说今天好累」的预设（第 4 张卡：index 3）
  await page.goto(BASE + '/practice/new?preset=tired', { waitUntil: 'networkidle' })
  await page.waitForSelector('.practice-setup')
  await page.waitForTimeout(250)
  await shot(page, '15b-practice-setup-tired.png')
  await page.getByRole('button', { name: /开始演练/ }).click()
  await page.waitForURL('**/practice/*')
  await page.waitForSelector('.practice-chat-shell')
  const practiceId = page.url().split('/').pop()
  await page.waitForTimeout(300)
  await shot(page, '16-practice-session.png')
  await page.getByLabel('回复她').fill('辛苦了。今天是怎么累成这样？想跟我吐槽两句吗？')
  await page.getByRole('button', { name: '发送回复' }).click()
  await page.waitForFunction(() => {
    const els = [...document.querySelectorAll('.msg-bubble-assistant')]
    return els.length >= 2 && !document.querySelector('.stream-cursor') && !document.querySelector('.typing-dots')
  }, null, { timeout: 20000 })
  await page.waitForTimeout(300)
  await shot(page, '17-practice-reply.png')
  await page.getByRole('button', { name: /军师救场/ }).click()
  await page.waitForSelector('.hint-panel .prose', { timeout: 10000 })
  await shot(page, '18-practice-hint.png')
  await page.getByRole('button', { name: '收起军师提示' }).click()
  await page.locator('.finish-btn').click()
  await page.waitForSelector('.report-page', { timeout: 20000 })
  await page.waitForTimeout(400)
  console.log('  report url:', page.url())
  await shot(page, '19-report-top.png')
  await shot(page, '19b-report-full.png', true)
  await page.locator('.report-dims').scrollIntoViewIfNeeded()
  await shot(page, '20-report-dims.png')
  await page.locator('.improve-list').scrollIntoViewIfNeeded()
  await shot(page, '21-report-improve.png')
  await page.locator('.mono-grid').scrollIntoViewIfNeeded()
  await shot(page, '22-report-mono.png')

  console.log('7. 回到首页 / 档案看更新')
  await page.goto(BASE + '/me', { waitUntil: 'networkidle' })
  await page.waitForSelector('.profile-page')
  await page.waitForTimeout(300)
  await shot(page, '23-profile-after.png')

  console.log('8. 手机尺寸检查（390×844）')
  await page.setViewportSize({ width: 390, height: 844 })
  const mobilePages = [
    ['/home', '30-mobile-home.png', '.home-page'],
    ['/handbook', '31-mobile-handbook.png', '.handbook-page'],
    ['/handbook/scenario/s08', '32-mobile-scenario.png', '.scenario-detail'],
    ['/advisor', '33-mobile-advisor.png', '.advisor-page'],
    [`/practice/${practiceId}`, '34-mobile-report.png', '.report-page'],
    ['/me', '35-mobile-profile.png', '.profile-page'],
  ]
  for (const [url, file, sel] of mobilePages) {
    await page.goto(BASE + url, { waitUntil: 'networkidle' })
    await page.waitForSelector(sel)
    await page.waitForTimeout(250)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    console.log(`  ${file}: horizontal overflow = ${overflow}px`)
    await shot(page, file)
  }
  // 手机端打开历史抽屉
  await page.goto(BASE + '/advisor', { waitUntil: 'networkidle' })
  await page.waitForSelector('.history-toggle')
  await page.locator('.history-toggle').click()
  await page.waitForSelector('.advisor-history.is-open')
  await shot(page, '36-mobile-history.png')

  const visibleConsoleErrors = consoleErrors.filter((e) => !e.includes('favicon'))
  console.log('\nconsole errors:', visibleConsoleErrors.length)
  for (const e of visibleConsoleErrors) console.log('  ', e)
  console.log('screens saved to', OUT)

  await browser.close()
  if (visibleConsoleErrors.length > 0) process.exitCode = 2
}

main().catch((err) => {
  console.error('VISUAL TEST FAILED', err)
  process.exit(1)
})
