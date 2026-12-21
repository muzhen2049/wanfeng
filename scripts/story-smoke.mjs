// 需要先运行 npm run build。默认离线，--ui 会用本机 Chrome / Edge 验证桌面和手机页面。
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'

process.env.WANFENG_DATA_DIR = mkdtempSync(join(tmpdir(),'wanfeng-story-'))
process.env.DEEPSEEK_API_KEY = ''
process.env.WANFENG_INVITE_CODE = randomUUID()
process.env.PORT = '19873'
const { appointment, schedule } = await import('../dist-server/story/engine.js')
const { db } = await import('../dist-server/db.js')
db.close()
assert.equal(appointment('第3天在咖啡厅交换照片',3,2,false),'咖啡厅')
assert.equal(appointment('约好第三天在咖啡馆交换照片',3,2,true),'咖啡厅')
assert.equal(appointment('第3天在咖啡厅交换照片（已兑现）',3,2,false),undefined)
assert.equal(appointment('第3天在咖啡厅交换照片；第5天校园见面',5,2,false),'校园')
assert.equal(appointment('明天书店',3,2,false),'书店')
assert.equal(appointment('明天书店',4,2,false),undefined)
for (let i=0;i<500;i++) {
  const slots = schedule()
  for (let index=0;index<slots.length;index++) {
    const fork = schedule(slots.slice(0,index),slots[index],true)
    assert.deepEqual(fork.slice(0,index+1),slots.slice(0,index+1))
    assert([1,2,3].includes(fork.filter(x=>x==='main').length))
    assert([1,2].includes(fork.filter(x=>x==='event').length))
  }
}
const base = 'http://127.0.0.1:' + process.env.PORT
const path = '/api/practice/stories'
const child = spawn(process.execPath,['dist-server/index.js'],{windowsHide:true,stdio:'inherit'})
const login = {nickname:'晚风测试',inviteCode:process.env.WANFENG_INVITE_CODE}
let cookie = ''
async function api(route, body, status=200) {
  const res = await fetch(base + route, {method:body ? 'POST' : 'GET', headers:{Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify(body)})
  if (res.headers.has('set-cookie')) cookie = res.headers.get('set-cookie').split(';')[0]
  const data = await res.json()
  assert.equal(res.status,status,route + ' ' + data.error)
  return data.branch ?? data
}

async function ui(branch, index) {
  const { chromium } = await import('playwright-core')
  const executablePath = [process.env.BROWSER_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p && existsSync(p))
  const browser = await chromium.launch({executablePath,headless:true})
  mkdirSync('output/playwright',{recursive:true})
  try {
    for (const width of [1440,390,320]) {
      const context = await browser.newContext({viewport:{width,height:width===320?640:860},locale:'zh-CN'})
      const page = await context.newPage()
      const errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      await context.request.post(base+'/api/auth/login',{data:login})
      await page.goto(base+'/practice/album')
      await page.locator('.story-entry').first().click()
      const save = page.getByRole('button',{name:'保存纪念画'})
      const canvas = page.locator('.story-postcard canvas')
      await canvas.waitFor()
      await page.screenshot({path:'output/playwright/story-keepsake-'+width+'.png'})
      const first = await canvas.evaluate(el=>el.toDataURL())
      await page.locator('.story-postcard select').selectOption('0')
      await page.getByLabel('附上原话').uncheck()
      await canvas.waitFor()
      assert.notEqual(await canvas.evaluate(el=>el.toDataURL()),first)
      const downloading = page.waitForEvent('download')
      await save.click()
      const file = await downloading
      assert.equal(await file.failure(),null)
      assert.match(file.suggestedFilename(),/\.png$/)
      await page.reload()
      await canvas.waitFor()
      assert.equal(await page.locator('.story-postcard select').inputValue(),'0')
      assert.equal(await page.getByLabel('附上原话').isChecked(),false)
      await page.getByRole('button',{name:'关闭',exact:true}).click()
      await page.getByRole('button',{name:'减少场景动效'}).click()
      await page.reload()
      await page.getByRole('button',{name:'关闭',exact:true}).click()
      await page.getByRole('button',{name:'恢复场景动效'}).click()
      await page.getByRole('button',{name:'回溯'}).click()
      await page.getByRole('button',{name:'开启平行世界'}).nth(index).click()
      await page.locator('.story-choices').waitFor()
      const id = page.url().split('/').at(-1)
      const fork = await api(path+'/'+id)
      assert.deepEqual(fork.moments.slice(0,index),branch.moments.slice(0,index))
      assert.equal(fork.moments.length,index+1)
      await page.screenshot({path:'output/playwright/story-fork-'+width+'.png'})
      assert.equal(await page.locator('.story-game').evaluate(el=>el.scrollWidth>el.clientWidth),false)
      assert.deepEqual(errors,[])
      await context.close()
      console.log('UI OK',width)
    }
  } finally { await browser.close() }
}

try {
  for (let i=0;i<80;i++) {
    if (child.exitCode!==null) throw Error('临时服务启动失败')
    if (await fetch(base+'/api/health').catch(()=>null)) break
    await wait(100)
  }
  assert.equal((await api('/api/health')).aiEnabled,false)
  await api('/api/auth/login',login)
  const info = {name:'小舟',me:'摄影社成员',stage:'friend',past:'我们约好第三天在咖啡厅交换照片',recent:'昨天她发了一张照片',goal:'学会倾听',requestId:randomUUID()}
  const start = await api(path,info)
  assert.deepEqual(await api(path,info),start)
  const route = path+'/'+start.id
  let branch = start
  while (!branch.moments.at(-1).result?.ending) {
    const last = branch.moments.at(-1)
    const move = last.result ? {type:'next'} : {type:'act',action:last.choices[0]}
    branch = await api(route,{...move,version:branch.version})
    assert(branch.moments.length<=35)
  }
  assert.equal(branch.moments.filter(m=>m.result.diary).length,7)
  assert.equal(branch.moments.find(m=>m.day===3).place,'咖啡厅')
  assert.equal(branch.moments.find(m=>m.day===3).channel,'见面')
  const quiet = await api(path,{...info,past:'我们约好今天在书店见面',recent:'她说不要再联系我了',requestId:randomUUID()})
  assert.equal(quiet.moments[0].channel,'独处')
  const ids = branch.moments.flatMap(m=>m.eventId?[m.eventId]:[])
  assert.equal(new Set(ids).size,ids.length)
  for (let day=1;day<=7;day++) {
    const today = branch.moments.filter(m=>m.day===day)
    assert(today.filter(m=>m.category==='转折').length<=1)
    assert(today.filter(m=>m.eventId).length<=2)
    assert([1,2,3].includes(today.filter(m=>!m.eventId).length))
  }
  await api(route,{type:'next',version:1},409)
  // 确保即使随机开局没有事件，也能验证从同一天的中间分岔。
  let index = branch.moments.findIndex(m=>m.eventId)
  if (index<0) index = Math.max(0,branch.moments.findIndex((m,i)=>m.day===branch.moments[i-1]?.day))
  for (const type of ['parallel','rewind']) {
    const command = {type,index,version:branch.version,requestId:randomUUID()}
    const childBranch = await api(route,command)
    assert.deepEqual(await api(route,command),childBranch)
    assert.deepEqual(childBranch.moments.slice(0,index),branch.moments.slice(0,index))
    const selected = childBranch.moments.at(-1)
    const {result,action,...original} = branch.moments[index]
    assert.equal(selected.result,undefined)
    if (type==='rewind') assert.deepEqual(selected,original)
    else if (original.eventId) assert(selected.eventId && !branch.moments.some(m=>m.day===original.day && m.eventId===selected.eventId))
    assert.deepEqual(await api(route),branch)
  }
  await api('/api/auth/login',{...login,nickname:'独立测试'})
  await api(route,undefined,404)
  await api('/api/auth/login',login)
  assert.deepEqual(await api(route),branch)
  console.log('Story API OK',branch.moments.length,'scenes')
  if (process.argv.includes('--ui')) await ui(branch,index)
} finally { child.kill() }
