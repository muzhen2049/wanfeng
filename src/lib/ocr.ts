// 聊天截图 OCR：在浏览器本地完成，图片不上传服务器。
// 资源全部自托管在 /tesseract/ 下（不依赖外网 CDN）。

type OcrProgress = (message: string, percent?: number) => void

let workerPromise: Promise<any> | null = null
let currentProgress: OcrProgress | null = null

async function getWorker(onProgress: OcrProgress): Promise<any> {
  currentProgress = onProgress
  if (!workerPromise) {
    onProgress('正在加载本地识别引擎…')
    const mod = await import('tesseract.js')
    const createWorker = (mod as unknown as { createWorker: (...args: any[]) => Promise<any> }).createWorker
    workerPromise = createWorker(['chi_sim', 'eng'], 1, {
      workerPath: '/tesseract/worker.min.js',
      langPath: '/tesseract/lang',
      corePath: '/tesseract/core',
      workerBlobURL: false,
      logger: (m: { status?: string; progress?: number }) => {
        if (!currentProgress) return
        const map: Record<string, string> = {
          'loading tesseract core': '正在加载识别内核…',
          'initializing tesseract': '正在初始化…',
          'loading language traineddata': '正在加载中文识别数据…',
          'initializing api': '正在准备识别…',
          'recognizing text': '正在识别截图文字…',
        }
        const msg = map[m.status ?? ''] ?? '正在识别截图文字…'
        const pct = typeof m.progress === 'number' ? Math.round(m.progress * 100) : undefined
        currentProgress(msg, pct)
      },
    })
  }
  return workerPromise
}

async function downscaleIfNeeded(file: File): Promise<Blob | File> {
  try {
    const bitmap = await createImageBitmap(file)
    const maxSide = 2200
    if (Math.max(bitmap.width, bitmap.height) <= maxSide) return file
    const ratio = maxSide / Math.max(bitmap.width, bitmap.height)
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * ratio)
    canvas.height = Math.round(bitmap.height * ratio)
    const ctx = canvas.getContext('2d')
    if (!ctx) return file
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
    return blob ?? file
  } catch {
    return file
  }
}

export async function recognizeChatImage(file: File, onProgress: OcrProgress): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('请选择一张图片文件。')
  if (file.size > 15 * 1024 * 1024) throw new Error('图片大于 15MB，先用截图工具截小一点再试。')
  const worker = await getWorker(onProgress)
  const input = await downscaleIfNeeded(file)
  const result = await worker.recognize(input)
  const raw = String(result?.data?.text ?? '')
    .replace(/\r/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  // Tesseract 的中文结果会在字与字之间插入空格；这里只做保守的排整，不改动可能的错别字。
  const text = raw
    .replace(/([\u4e00-\u9fff])[ \t]+(?=[\u4e00-\u9fff])/g, '$1')
    .replace(/([\u4e00-\u9fff])[ \t]*[:：][ \t]*(?=[\u4e00-\u9fff])/g, '$1：')
    .replace(/([\u4e00-\u9fff])[ \t]*[,，][ \t]*(?=[\u4e00-\u9fff])/g, '$1，')
    .replace(/[ \t]+([，。！？：；、])/g, '$1')
    .replace(/([，。！？：；、])[ \t]+/g, '$1')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  if (!text) throw new Error('没有识别出文字。可以换一张更清晰的截图，或直接把聊天内容粘贴进来。')
  return text
}
