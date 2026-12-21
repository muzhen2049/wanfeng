// 让编译到 dist-server 的 CommonJS 文件被 Node 正确识别（根 package.json 是 type: module）
import fs from 'node:fs'
import path from 'node:path'

const dir = path.resolve(process.cwd(), 'dist-server')
fs.mkdirSync(dir, { recursive: true })
fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ type: 'commonjs' }, null, 2) + '\n')
console.log('dist-server/package.json written (CommonJS)')
