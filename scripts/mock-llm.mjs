// 仅用于集成测试：模拟 OpenAI 兼容的 /chat/completions 接口（http://127.0.0.1:8790）。
// 它验证的是晚风的网络调用、SSE 解析、JSON 复盘归一化，不代表真实模型质量。
import http from 'node:http'

const PORT = Number(process.env.MOCK_PORT || 8790)
const stats = { stream: 0, json: 0, text: 0, reject: 0 }

function reportJson(userContent) {
  const quote = (userContent.match(/我（用户）：(.+)/) || [])[1]?.trim().slice(0, 80) || '辛苦了。'
  return {
    overall: 78,
    summary: '这一轮你愿意先听她说，也给了她选择，方向是对的。下一步可以把关心说得再具体一点。',
    dimensions: [
      { key: 'emotion', name: '情绪识别', score: 80, comment: '你注意到了她语气里的疲惫，没有急着下判断。' },
      { key: 'empathy', name: '共情回应', score: 82, comment: '先接住了她的感受，再邀请她多说一点，做得不错。' },
      { key: 'clarity', name: '表达清晰', score: 76, comment: '表达自然，可以再具体一点，少一点模板感。' },
      { key: 'pace', name: '推进节奏', score: 74, comment: '节奏不急，留了她回应的空间。' },
      { key: 'boundary', name: '分寸与边界', score: 79, comment: '没有追问，也没有替她做决定。' },
    ],
    highlights: [{ quote, why: '你愿意先听她说，并把选择权留给她，而不是急着给方案。' }],
    improvements: [
      {
        quote,
        issue: '「辛苦了」之后，可以再把她的感受说得更具体一点。',
        better: '「听起来今天真的把你耗干了。最想吐槽哪一段？我听着。」',
        why: '先说出她的感受，再邀请她讲，比只说「辛苦了」更让她觉得被理解。',
      },
      {
        quote,
        issue: '可以再给她一个轻一点的选择，而不是替她决定。',
        better: '「你想先骂两句，还是我陪你安静待会儿？都行。」',
        why: '把选择权还给她，关心才不会变成压力。',
      },
    ],
    innerMonologue: [
      { moment: '她：今天开了一天会，脑子要炸了……好累。', thought: '她可能是想被听见，而不是听一个解决方案。', emotion: '疲惫' },
      { moment: '她：今天开了一天会，脑子要炸了……好累。', thought: '她也许在看你愿不愿意停下来，认真听她把话说完。', emotion: '期待' },
    ],
    nextPlan: [
      '下一轮先问一句：你想让我听着，还是想一起想办法？',
      '把「辛苦了」换成更具体的「听起来今天真的把你耗干了」。',
    ],
  }
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'GET' && req.url === '/stats') {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(stats))
    return
  }
  if (req.method !== 'POST' || !req.url.endsWith('/chat/completions')) {
    res.writeHead(404).end('not found')
    return
  }
  if (req.headers.authorization !== 'Bearer test-key') {
    stats.reject += 1
    res.writeHead(401, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ error: { message: 'mock: bad key' } }))
    return
  }
  let raw = ''
  for await (const chunk of req) raw += chunk
  let body
  try {
    body = JSON.parse(raw)
  } catch {
    res.writeHead(400).end('bad json')
    return
  }
  const messages = body.messages || []
  const sys = messages.find((m) => m.role === 'system')?.content || ''
  const userContent = [...messages].reverse().find((m) => m.role === 'user')?.content || ''
  const delay = (ms) => new Promise((r) => setTimeout(r, ms))

  if (body.stream) {
    stats.stream += 1
    const isPractice = sys.includes('晚风演练场') && sys.includes('扮演')
    const text = isPractice
      ? '嗯，我听到了。你先别急着想办法，愿意的话就跟我多说说今天发生了什么。'
      : '**先别急，我们慢慢看。**\n\n她可能只是累了，也可能在等你多问一句。这些只是可能，不是定论。\n\n**可以试试这样回**\n- 「我感觉你今天好像有点累，想聊聊吗？」\n- 「不着急回，你先忙，等你想说的时候我在。」\n\n**接下来**\n先确认一次，然后给她一点空间。'
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache' })
    const chars = Array.from(text)
    for (let i = 0; i < chars.length; i += 9) {
      const piece = chars.slice(i, i + 9).join('')
      const event = `data: ${JSON.stringify({ choices: [{ delta: { content: piece } }] })}\n\n`
      // 模拟网络分片：有些 SSE 事件会被拆成两次 HTTP 写入
      if (i % 18 === 0) {
        const cut = Math.floor(event.length / 2)
        res.write(event.slice(0, cut))
        await delay(2)
        res.write(event.slice(cut))
      } else {
        res.write(event)
      }
      await delay(3)
    }
    res.write('data: [DONE]\n\n')
    res.end()
    return
  }

  if (body.response_format?.type === 'json_object' && sys.includes('复盘')) {
    stats.json += 1
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(reportJson(userContent)) } }] }))
    return
  }

  stats.text += 1
  let content = '好的，我们一步一步来。先说说当时她的原话，以及你最希望关系往哪里走？'
  if (sys.includes('军师救场')) content = '- 她可能想被你听见，而不是被安排。\n- 你可以先接一句：「听起来今天真的把你耗干了。最想吐槽哪一段？我听着。」\n- 别急着讲道理。'
  if (sys.includes('演练现在开始')) content = '嗨，你好呀～'
  res.writeHead(200, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify({ choices: [{ message: { content } }] }))
})

server.listen(PORT, '127.0.0.1', () => console.log(`mock LLM listening on http://127.0.0.1:${PORT}`))
