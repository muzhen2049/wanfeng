// 验证「上传聊天截图 → 浏览器本地 OCR → 填进输入框」这条链路。
// 需要先启动后端、并且 dist 里已包含 /tesseract 自托管资源。

import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'

const BASE = process.env.BASE_URL || 'http://127.0.0.1:8787'
const OUT = path.resolve(process.cwd(), 'docs', 'screenshots')
const SAMPLE = path.resolve(process.cwd(), '.tmp', 'ocr-sample.png')
fs.mkdirSync(path.dirname(SAMPLE), { recursive: true })
fs.mkdirSync(OUT, { recursive: true })

function readInvite() {
  const p = path.resolve(process.cwd(), '.env')
  for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*WANFENG_INVITE_CODE\s*=\s*(.*)\s*$/)
    if (m) return m[1].trim()
  }
  throw new Error('没有找到 WANFENG_INVITE_CODE')
}

const executablePath = ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'].find((p) => fs.existsSync(p))
if (!executablePath) throw new Error('没有找到可用 Chrome/Edge')

const browser = await chromium.launch({ executablePath, headless: true })
const context = await browser.newContext({ viewport: { width: 1100, height: 850 }, locale: 'zh-CN' })
const page = await context.newPage()

const errors = []
const externalRequests = []
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text())
})
page.on('pageerror', (err) => errors.push('pageerror: ' + err.message))
page.on('request', (req) => {
  if (!req.url().startsWith(BASE) && !req.url().startsWith('data:') && !req.url().startsWith('blob:')) externalRequests.push(req.url())
})

try {
  console.log('1. 生成一张中文聊天示例截图')
  const maker = await context.newPage()
  await maker.setViewportSize({ width: 760, height: 360 })
  await maker.setContent(`
    <html><body style="margin:0;background:#f2f2f2;">
      <div style="width:700px;margin:20px;padding:30px 36px;background:#ffffff;border:1px solid #ddd;border-radius:18px;font-family:'Microsoft YaHei',Arial,sans-serif;font-size:36px;line-height:1.8;color:#111111;">
        <div>她：今天加班到好晚，好累啊。</div>
        <div>我：谁不累啊，我也累。</div>
        <div>她：哦。</div>
      </div>
    </body></html>`)
  await maker.screenshot({ path: SAMPLE })
  await maker.close()
  console.log('  sample:', SAMPLE, fs.statSync(SAMPLE).size, 'bytes')

  console.log('2. 登录并进入军师页')
  await page.goto(BASE + '/login', { waitUntil: 'networkidle' })
  await page.getByPlaceholder('例如 WF-XXXX-XXXX').fill(readInvite())
  await page.getByPlaceholder('2–20 个字，可以只是一个昵称').fill('阿泽')
  await page.getByRole('button', { name: /进入晚风/ }).click()
  await page.getByRole('link', { name: '恋爱军师' }).click()
  await page.waitForURL(BASE + '/advisor')
  await page.waitForSelector('.chat-shell')

  console.log('3. 上传截图，等待本地 OCR…')
  const t0 = Date.now()
  await page.locator('input[type=file]').setInputFiles(SAMPLE)
  await page.waitForSelector('.ocr-notice', { timeout: 180000 })
  const notice = await page.locator('.ocr-notice').innerText()
  const textareaValue = await page.locator('.composer-input').inputValue()
  console.log('  elapsed:', ((Date.now() - t0) / 1000).toFixed(1), 's')
  console.log('  notice:', notice)
  console.log('  recognized text:\n' + textareaValue.split('\n').map((l) => '    ' + l).join('\n'))
  await page.screenshot({ path: path.join(OUT, '24-advisor-ocr.png'), fullPage: false })

  const compact = textareaValue.replace(/\s+/g, '')
  if (!compact.includes('加班') || !compact.includes('累')) {
    throw new Error('OCR 结果没有识别出预期关键词「加班」「累」')
  }
  if (!textareaValue.includes('聊天截图识别内容')) throw new Error('没有添加截图识别说明')
  if (externalRequests.length > 0) throw new Error('OCR 期间出现了外部请求：' + externalRequests.slice(0, 5).join(', '))
  if (errors.length > 0) throw new Error('控制台出现错误：' + errors.slice(0, 3).join(' | '))
  console.log('✅ OCR 自托管链路通过：无外网请求、无控制台错误')

  // 4. 手机宽度也看一下带截图的输入区
  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForSelector('.chat-shell')
  await page.screenshot({ path: path.join(OUT, '33b-mobile-advisor-empty.png') })
  console.log('📸 33b-mobile-advisor-empty.png')
} catch (err) {
  console.error('OCR TEST FAILED', err)
  console.error('console errors:', errors)
  console.error('external requests:', externalRequests)
  await page.screenshot({ path: path.join(OUT, 'ocr-failure.png') }).catch(() => {})
  process.exitCode = 1
} finally {
  await browser.close()
}
