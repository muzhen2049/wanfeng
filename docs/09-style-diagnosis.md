# 晚风 · 形象诊断（照片 → 发型 / 眉眼 / 淡妆 / 穿搭）

> 2026-12-22 新增。入口：登录后侧栏 / 底部导航「形象诊断」，或直接打开 `/style`。
> **2026-12-26 更新**：照片诊断现在使用当前用户自己的 DeepSeek Key（BYOK）；需要在「模型设置」配置 `deepseek-flash`（支持图像理解）。无 Key 时不会调用站长额度，页面会引导去配置。详见 [docs/10-byok.md](10-byok.md)。
> 首页与成长知识库也已加入口。
>
> 核心：用户上传**正面面部照** + **全身照**（可只传一张），可选填身高、体重、肩宽、胸围、腰围、臀围、脸型和风格目标。晚风调用 DeepSeek Flash 视觉能力，返回可执行的发型、眉毛、可选极简淡妆与服装搭配建议。

![形象诊断页面](screenshots/60-style-diagnosis.png)

## 用户能看到什么

- **上传区**：面部照、全身照两个槽位；选图后在浏览器里压缩并预览，可更换/移除。
- **身材数据（选填）**：身高、体重、肩宽、胸围、腰围、臀围 + 自报脸型。
- **风格目标（选填，最多 4 个）**：干净清爽 / 温和斯文 / 文艺感 / 通勤可靠 / 运动活力 / 潮流街头 / 约会用心 / 正式场合。
- **补充文字**：日常场合、偏好、限制等，最多 500 字。
- **同意勾选**：确认已满 18 岁、照片属于本人或已获授权，且知道照片会发送给 DeepSeek 视觉模型。没有勾选不会发送请求。
- **报告**：
  - 总体方向 + 本次参考的资料标签；
  - 照片质量说明、使用限制；
  - 面部分析：可见特征、3–4 个发型方向（为什么适合 / 跟理发师怎么说 / 日常打理）、眉形步骤、可选淡妆步骤与提醒、脸部配色、避坑；
  - 身材与穿搭：比例描述、廓形、上衣/裤装/外套/鞋/配色/面料建议、容易踩坑的穿法、3 套全身搭配公式；
  - 按优先级排列的下一步行动。
- **最近诊断**：保存最近 10 份文字报告，可重新打开查看、逐条删除；不保存照片。

## 输入与上传限制

| 项目 | 规则 |
| --- | --- |
| 图片格式 | JPG / PNG / WebP（浏览器先解码，再统一转 JPEG） |
| 原始文件 | ≤ 30 MB（浏览器端限制） |
| 浏览器压缩 | 面部照最长边 ≤ 1100px、质量 0.86；全身照最长边 ≤ 1400px、质量 0.84；短边至少 220px |
| 服务端校验 | data URL；解码后 ≤ 4 MB；**用文件魔数判断实际格式**，不信任声明的 MIME；空文件/坏格式返回 400 |
| JSON 请求体 | 仅 `/api/style/analyze` 使用 `express.json({ limit: '12mb' })`（其余接口仍为 1MB；实测两张压缩图共 185 KB） |
| 文字 | 补充偏好 ≤ 500 字符；数值有合理范围（如身高 120–230cm，体重 30–250kg） |
| 输入下限 | 至少一张照片，或任意脸型/身材数据/风格目标/文字；仅输入无效内容不会调用模型 |

## 模型与 Prompt 设计

- **模型**：`deepseek-flash`（DeepSeek-V4.1-Flash）。2026-12-22 查询 `/models` 返回 `input_modalities: ["text","image"]`，项目实测可同时传入 text 与 `image_url`（内联 base64 data URL）。
- **消息格式**：`server/ai.ts` 的 `LlmMessage.content` 现在支持 OpenAI 兼容的 content block 数组：`{type:'text',text}` / `{type:'image_url',image_url:{url,detail}}`。其他纯文本调用完全不变。
- **温度 / 长度**：temperature 0.35、max_tokens 3200、JSON mode、timeout 130 秒（不开启思考模式，环境里沿用 `DEEPSEEK_THINKING=disabled`）。
- **知识参考**：每次从 Supabase 成长知识库按需检索 3–6 条相关文章节选（脸部：发型/眉毛/妆容/肤色；身材：比例/版型/配色/鞋配），拼接上限 7000 字，只作参考，要求不得编造出处。
- **JSON 规范化**：`normalizeStyleReport()` 对模型返回做类型、长度、数组上限和空字段兜底；无面部信息返回 `face=null`，无身材信息返回 `body=null`，不会用脸型去猜身材。
- **Prompt 边界**：只给造型建议；不评颜值/分数/排名；不推断身份、民族、性取向、人格、健康；不做医疗诊断；不推荐整形、医美、减肥药、极端节食、美白漂白；身材措辞中性尊重；妆容是可选的极简自然方案；照片不清晰/裁切/遮挡要明确说“看不清”并给补拍建议。

## 隐私与数据

**不会保存照片**：

- 浏览器只在页面内存里持有预览；用户点击“开始诊断”后，压缩后的 data URL 放进 `POST /api/style/analyze` 请求体。
- 服务端从头到尾只在请求处理期间的内存中校验并转发给 DeepSeek API；**不写入数据库、不写磁盘、不写日志、不写对话历史、不进报告**。
- 数据库 `style_analyses` 只保存：`id`、`user_id`、`summary`、`input_json`、`result_json`、`created_at`。
  - `input_json`：是否提供了面部照/全身照（布尔值）、数值数据、自报脸型、风格目标、补充文字。**不含图片、文件名、data URL、原始文件路径**。
  - `result_json`：AI 返回的文字报告（见 `server/style-analysis.ts` 接口）。
- 仅本人可见；跨账号查询/删除返回 404。每名用户最多保留最近 10 条；支持删除。
- 照片会被发送给第三方 DeepSeek 模型处理；页面在发送前已明确告知并要求 18+ 同意。若不想上传，也可只填脸型/身材数据/风格目标获取文字建议（此时明确标注为盲建议且置信度较低）。

> 本次实现没有新增密钥、没有把任何测试人像放入仓库或数据库；测试用公开示例照片仅在本地临时目录用于接口测试，未加入 Git。

## 代码位置

| 文件 | 作用 |
| --- | --- |
| `server/style-analysis.ts` | 输入清洗与图片魔数校验、视觉 Prompt、知识检索、LLM 调用、结果规范化、DB 读写 |
| `server/ai.ts` | `LlmContentPart`、`LlmImagePart` 类型；`LlmMessage.content` 支持多模态数组 |
| `server/db.ts` | 新表 `style_analyses` + 索引 `idx_style_user` |
| `server/index.ts` | 3 个路由 + 仅形象诊断请求的 JSON limit 为 12mb（其他接口仍 1mb） |
| `src/pages/StylePage.tsx` | 页面、上传压缩、表单、结果渲染、历史记录、删除、同意勾选 |
| `src/style.css` | 新页面样式与响应式布局 |
| `src/lib/types.ts` | `StyleAnalysisRecord` / `StyleReport` 等前端类型 |
| `src/App.tsx`、`src/components/Layout.tsx`、`src/pages/HomePage.tsx`、`src/pages/GrowthPage.tsx` | `/style` 路由、导航项、首页横幅、成长知识库入口 |
| `src/main.tsx` | 引入 `style.css` |
| `README.md`、`docs/screenshots/60-style-diagnosis.png`、本文件 | 说明与截图 |

## API

### `GET /api/style`

需要登录 Cookie。返回：

```json
{ "analyses": [{ "id": "style_…", "createdAt": "…", "summary": "…", "input": {…}, "report": {…} }] }
```

最近 10 条，新的在前。`input` 不含图片，`report` 只含文字。

### `POST /api/style/analyze`

需要登录 Cookie；用户必须已在「模型设置」配置自己的 DeepSeek Key，并选择支持图片理解的 `deepseek-flash`（站长公共 Key 不参与）。无 Key 返回 400 并提示配置；选择 `deepseek-v4-pro` 也会被拒绝并提示切换。请求体：

```json
{
  "faceImage": "data:image/jpeg;base64,…",
  "bodyImage": "data:image/jpeg;base64,…",
  "heightCm": 176,
  "weightKg": 68,
  "shoulderWidthCm": 46,
  "chestCm": 92,
  "waistCm": 80,
  "hipCm": 94,
  "faceShape": "不确定",
  "styleGoals": ["干净清爽", "温和斯文"],
  "notes": "日常上课，偶尔约会；不想染发。"
}
```

- 成功：`201 { "analysis": StyleAnalysisRecord }`
- 图片/数值无效：`400 { "error": "…" }`（在消耗 AI 次数前先校验）
- 未登录：`401`
- 当天 AI 次数用完：`429`
- 演示模式（无 DeepSeek key）：`503`
- 模型错误：`502/504`，错误来自 `AiError`，不包含图片内容

服务端消耗 1 次现有 `AI_DAILY_LIMIT`（线上/本地默认 120 次/天）；每次视觉诊断会消耗 1 次。

### `DELETE /api/style/:id`

需要登录 Cookie。仅能删除自己的记录；成功 `{ok:true}`，找不到返回 404。

## 验收记录（2026-12-22，隔离实例 8789 + Railway 同构代码）

- `npm run build` 通过：1927 modules，前端 JS 516.16 KB / CSS 133.42 KB，服务端 tsc + postbuild 通过。
- 真实接口测试（公开男性人像近照 + 全身照 + 176cm / 68kg / 肩宽46 / 胸92 / 腰80 / 臀94 + 目标干净清爽、温和斯文）：
  - `POST /api/style/analyze` → **201**，约 **14.6 秒**；返回报告结构：面部 3 个发型方向 + 3 个眉形步骤 + 3 个淡妆步骤，身材 3 套穿搭 + 5 个下一步，`face` / `body` 均存在。
  - 模型正确识别“面部照为正面近景但头发有裁切”“两张照片看起来不是同一人，分开解读”，没有编造。
  - 数据库 `style_analyses` 行：`input_json` 长度 202、`result_json` 长度 3269，**不含 `data:image` / `base64,`**。
- UI 浏览器验收（Playwright + Chrome，登录后）：
  - 桌面上传两张图，压缩后 128 KB（733×1100）和 57 KB（800×1200）；两次上传都成功显示预览；
  - 填完数据、选择目标、勾选同意 → 点击提交 → **12 秒**出报告，3 张发型卡、3 张穿搭卡、1 条历史记录，控制台 0 错误；
  - 刷新后历史仍在，点击可重新打开报告；删除后历史与当前报告清空；`dialog` 确认删除；
  - 390×844 手机：横向溢出 0px，底部 7 个导航项（今晚/秘籍/成长/形象/军师/演练/档案）正常；
  - 未登录 `GET /api/style` → 401；坏图片 `data:image/png;base64,AAAA` → 400（“面部照看起来是空文件”）；身高 999 → 400；两个新用户历史互相为空。
- 模型 API 最小验证：发送蓝圆图 → 200 并正确回答“图中主要是一个位于白色背景中央的蓝色圆形”。

## 已知限制与后续

- 照片只是“当前光线/角度下的可见信息”，不能替代理发师现场摸骨相、医生诊断或试穿；报告里已写明这一限制。
- 模型无法可靠读取衣服品牌、精确尺码；给出的是方向与搭配公式，购买前仍需看商品尺码表/试穿。
- 目前只支持 JPG/PNG/WebP；iPhone 的 HEIC 需要截图或转换后上传。
- 当前历史只在本机/线上 SQLite 各存一份（和原项目一致）；不存原图，无法“重看照片”或“重新分析旧照片”，这是有意的隐私取舍。
- 若以后修改 Prompt 或模型，请保持“不评颜值、不医美、不做健康/身份推断、不保存照片”的边界，并重新跑照片链路验收。
