# 晚风 · 测试与验收报告

日期：2026-12-17（东八区）
环境：Windows + Node v22.16.0 + 本机 Chrome（Playwright Core headless）
服务：生产构建后 `node dist-server/index.js` → http://127.0.0.1:8787（先完成演示模式验收；随后配置真实 DeepSeek Key 并在 8788 独立实例上完成真实 API 验收，见 §5B）

## 1. 结果总览

| 验证 | 结果 | 说明 |
| --- | --- | --- |
| 前端 + 后端 TypeScript 类型检查 | ✅ | `tsc -p tsconfig.json --noEmit`、`tsc -p tsconfig.server.json --noEmit` 均 0 错误 |
| 生产构建 `npm run build` | ✅ | Vite 转换 1905 个模块；主 JS 442 KB（gzip 138 KB）；CSS 68.9 KB；生成自托管 OCR 资源；后端编译到 `dist-server/` |
| 编译版单进程启动 `npm start` | ✅ | `node dist-server/index.js` 提供 API + 前端静态文件 + OCR 资源；`/api/health` 200 |
| API 冒烟（演示模式）`npm run test:api` | ✅ 全部通过 | 见 §2 |
| 浏览器真实交互全流程 `npm run test:ui` | ✅ 全部通过 | 桌面 1440×1000 + 手机 390×844；**0 控制台错误**；手机 **0 横向溢出**；38 张截图 |
| 截图本地 OCR `npm run test:ocr` | ✅ 通过 | 首次 1.9 秒；无外网请求、无控制台错误；见 §4 |
| 有 Key 的接口代码路径（本地 mock） | ✅ 通过 | 启动独立实例 `aiEnabled=true`，完整跑通流式军师、演练、救场、JSON 复盘，`demo=false`；见 §5 |
| **真实 DeepSeek API（deepseek-flash）** | ✅ 通过 | 用户级环境变量中的 Key 配置进 `.env`；全量冒烟通过、在线 UI 验收通过、`demo=false`；见 §5B |
| 真实模式在线 UI（`scripts/live-ui-check.mjs`） | ✅ 通过 | 「晚风已接通模型 / 晚风 · 在线」、无演示横幅、0 控制台错误 |
| **成长知识库 · 价值观审核观点库（v2）** | ✅ 通过 | 5 大类 / 41 小类 / 164 条经审核观点、17 篇长文、24 个来源；真实 API 冒烟 + 浏览器验收 + 手机 0 横向溢出；见 §5C |
| Docker 镜像实构 | ⏳ 未测 | Dockerfile / Compose 已写；本机 Docker Desktop 守护进程未启动（`npipe` 连接失败） |
| 公网真实部署 | ⏳ 未测 | 需用户本人注册 Railway 并授权 |

## 2. API 冒烟覆盖（`scripts/smoke.mjs`）

1. `/api/health`、`/api/meta`（模式、3 种语气、6 个演练预设）；
2. 中文昵称登录、错误邀请码 401；登录 Cookie；
3. `/api/handbook`：9 短课 / 20 速查卡 / 6 案例 / 14 练习 / 今日练习；搜索命中；
4. 短课完成标记、练习回答保存与完成；
5. 我的档案保存；创建「小满 · 暧昧升温」关系档案；
6. 军师第一轮 SSE：meta + 多个 delta + done；第二轮沿同一 conversationId 继续（多轮），消息落库 4 条且内容一致；PATCH 改语气为「温柔哥哥」；列表显示关联关系；
7. 演练：用 `tired` 预设创建（自动带出人设：苏念 / 理性独立），流式回复，军师救场，结束并生成报告；
8. 报告：5 个维度、总分、亮点、逐句改写、内心独白、下一步计划齐全；结束状态落库；结束后再发消息 409；
9. 成长记录与统计更新（均分 66）；每日练习记录；
10. 数据隔离：另开一个用户，访问上一个用户的军师会话与演练均返回 404；
11. 自定义人设（外冷内热 / 追求中）创建成功并生成演示开场；
12. 登出后访问受保护接口 401。

**最终输出：`ALL SMOKE TESTS PASSED ✅`**

## 3. 浏览器全流程（`scripts/visual.mjs`）

使用本机 Chrome（Playwright Core，无下载浏览器）真实渲染生产构建产物并点击操作：

- 未登录访问 `/` 自动跳转 `/login`；用邀请码 + 昵称「阿泽」登录进入首页；
- 填写「关于我」三栏并保存；首次保存关系档案「小满」；
- 新建军师对话 → 关联小满 · 暧昧升温 → 发消息 → 等到流式回复完成（助手气泡 429 字，演示模式已正确命中「回消息慢」话题）；
- 浏览秘籍四个视图、短课详情、情境速查卡详情、案例逐句拆解、每日一练、保存回答、展开参考思路；
- 演练：选择「她说今天好累」→ 开始演练（苏念）→ 回复 → 收到角色回复 → 点「军师救场」看到情境提示 → 「结束并复盘」→ 报告页；
- 回看成长记录、重新打开首页/档案；
- 手机尺寸 390×844 检查：首页、秘籍、速查卡详情、军师空对话、复盘报告、档案、历史抽屉。逐页计算 `document.documentElement.scrollWidth - window.innerWidth` 均为 **0px**；
- 控制台 errors：**0**（已把未登录时的 401 探测改成公开 `/api/auth/session` 200）。

截图：`docs/screenshots/`（共 38 张，18.6 MB）。关键几张：

| 截图 | 内容 |
| --- | --- |
| `01-login.png` | 登录页（深夜暖光 / 电台视觉） |
| `02-home.png` | 首页 |
| `05-advisor-reply.png` | 军师流式回复（演示模式） |
| `08-scenario-detail.png` | 情境速查卡详情 |
| `10-case-detail.png` | 聊天案例逐句拆解 |
| `16-practice-session.png` / `18-practice-hint.png` | 演练对话 / 军师救场 |
| `19-report-top.png`、`19b-report-full.png` | 复盘报告（雷达、改写、内心独白、计划） |
| `24-advisor-ocr.png` | 截图上传后的本地 OCR 结果 |
| `30-mobile-home.png`、`33-mobile-advisor.png`、`34-mobile-report.png` | 手机适配 |

### 本轮从截图里发现并修掉的问题

- 雷达图最左侧标签「分寸与边界」被裁切 → 放大 viewBox，重新居中；
- 军师/演练聊天区桌面首屏过高、输入框需要滚动才能看到 → 调整高度到视口内；手机端隐藏大标题、重排欢迎区，空对话不再自动滚到欢迎语中间；
- 演示模式「回消息特别慢」未命中「冷淡」话题 → 扩充匹配规则；
- 演示复盘的建议与预设不匹配 → 按 relation stage / tired 预设重写默认建议；内心独白去掉了重复的「她可能」；
- 档案保存提示不易被看到 → 使用明确成功样式；
- 未登录探测产生 401 控制台噪音 → 新增公开 `/api/auth/session`。

## 4. OCR 验证（`scripts/ocr-test.mjs`）

- 用 Playwright 生成一张白底、36px 中文的模拟聊天截图（「她：今天加班到好晚，好累啊。/ 我：谁不累啊，我也累。/ 她：哦。」）；
- 在军师页点击图片上传按钮（通过隐藏 file input）→ 启动自托管 tesseract.js worker；
- 首次识别耗时 **1.9 秒**（加载 20.16 MB 的完整 `chi_sim` 模型 + 2.95 MB `eng` + SIMD LSTM 内核），后续复用 worker 会更快；
- 识别结果自动去掉中文字间多余空格，填入输入框：
  ```
  【聊天截图识别内容，可能有误，请核对】
  她：今天加班到好晚，好累啊。
  我：谁不累咛，我也累。
  她：哼。
  ```
  仍有少量同音/字形误识别（「咛」「哼」），提示语已要求用户核对；这是 OCR 的已知限制，不是发送前的确定事实。
- 监听所有网络请求：**除 127.0.0.1 外为 0**（无 CDN、无外网）；控制台错误 0；
- 验证了三件事：图片不上传服务器、不依赖外网 CDN、结果可编辑后再发。

模型选择：先用精简模型 `4.0.0_best_int`（1.7 MB）时「好累」被识别成「好票」，换完整 `4.0.0`（20.2 MB）后「好累」识别正确；最终保留完整中文模型 + 精简英文模型，自托管在 `public/tesseract/`（约 32 MB）。

## 5. 「有 Key」路径的本地 mock 验证（`scripts/mock-llm.mjs`）

无真实 Key，为验证 `AI_ENABLED=true` 时的代码路径，启动了一个本地 OpenAI 兼容服务（仅测试用）：

- 测试实例端口 8788，`WANFENG_DATA_DIR=./data-live-test`，`DEEPSEEK_BASE_URL=http://127.0.0.1:8790`，`DEEPSEEK_MODEL=mock-chat`，`DEEPSEEK_API_KEY=test-key`；
- `/api/meta` → `aiEnabled: true`，`modeLabel: 晚风 · 在线`；
- 跑与 demo 相同的冒烟脚本（该实例另加断言：`report.demo` 必须与 `aiEnabled` 相反）→ **全通过**；
- 军师 SSE：mock 把一个 SSE 事件拆成两次 HTTP 写入模拟网络分片，晚风解析拼接出 131 字完整回复并落库；
- 演练角色扮演 SSE 正常流式返回；救场返回提示文本；复盘使用 `response_format: json_object` → normalizer → 5 维度、`overall=78`、`demo=false`、成长记录生效；
- 验证了 401 认证错误等 `AiError` 转换逻辑的存在（mock 校验 Authorization 头）。

**结论**：此 mock 验证了有 Key 时的网络调用、SSE 解析与 JSON 复盘归一化路径；之后已用真实 DeepSeek 完成验收（§5B）。

## 5B. 真实 DeepSeek API 验收（2026-12-17）

配置来源：系统**用户级**环境变量中已存在 `DEEPSEEK_API_KEY`（35 位，`sk-` 前缀）。验收时把它写入 `wanfeng/.env`（已被 `.gitignore` 排除，不在本文、日志或聊天中输出），并设置：

```
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-flash
DEEPSEEK_THINKING=disabled
```

### 接口与模型适配

- `GET https://api.deepseek.com/models` → 200，可用模型为 **deepseek-flash、deepseek-v4-pro**。原代码默认的 `deepseek-chat` 在该账号不在可用列表里，所以项目默认与 `.env` 都改为 `deepseek-flash`。
- `deepseek-flash` **默认开启思考**：响应 `message.reasoning_content` 有内容，并计入 `completion_tokens`；官方文档说明思考模式下 `temperature` 等参数不生效。不加处理时「晚风」的 `max_tokens=1400/600` 可能被思维链耗尽而截断正文。
- 直接验证请求体 `thinking: {"type":"disabled"}`：同一模型不再返回 `reasoning_content`，仅返回 `content`；最小请求（输入 12 tokens / 输出 3 tokens）约 0.23 秒。
- `server/config.ts` 新增 `AI_THINKING`（来自 `DEEPSEEK_THINKING`），`server/ai.ts` 的流式与非流式请求都带上 `thinking: {type: 'disabled'}`；未设置该变量时不传，兼容其他 OpenAI 兼容端点。

### 真实 API 全量冒烟（独立实例 8788）

环境：`PORT=8788`、`WANFENG_DATA_DIR=./data-live-real`、`WANFENG_INVITE_CODE=REAL-LIVE-CODE`、真实 `DEEPSEEK_API_KEY`（其余读写项目 `.env`）；执行 `BASE_URL=http://127.0.0.1:8788 SMOKE_INVITE=REAL-LIVE-CODE node scripts/smoke.mjs`：

```
✓ meta: 晚风 · 在线 | tones 3 | presets 6
✓ advisor SSE: conversation 241ec3f0… reply chars = 806
✓ advisor multi-turn persisted, tone switched, list ok
✓ practice SSE reply: 吐槽可能得吐槽到明天早上。上午的方案被打回来两次，下午又临时加了需求。
✓ hint: 她不是要你分析方案，是想有人接住她的疲惫。……
✓ report: overall 78 | dims 80/72/82/75/85 | improvements 3 | mono 4 | demo false
✓ growth history + stats updated; avg score = 78
✓ per-user data isolation verified (cross-account reads return 404)
✓ custom persona session created, demo opening: 还没睡？我刚下班。
ALL SMOKE TESTS PASSED ✅
```

- 真实军师首轮 806 字，分为「先分清事实和推测 / 她那边可能的几种情况 / 可以怎么回 / 下一步」等小节，没有 demo 免责声明；关联了档案中的「小满」；第二轮多轮对话落库一致；
- 真实演练回复口语自然；复盘 JSON 解析与归一化正常（五维、3 条改进、4 条内心独白、下一步计划）；
- 真实测试用独立 `data-live-real` 数据目录，结束后已删除；主展示数据库没有真实测试垃圾数据。

### 真实模式 UI 验收（`scripts/live-ui-check.mjs`，主实例 8787）

```
login status: 晚风已接通模型
home mode labels: [ '晚风 · 在线', '在线' ]
demo banners on home: 0
demo banners on advisor: 0
console errors: 0
LIVE UI CHECK PASSED
```

新增截图：`docs/screenshots/25-live-login.png`、`26-live-home.png`、`27-live-advisor-empty.png`。

> 真实模式测试后，主库中此前演示模式留下的对话/演练记录已清掉，只保留「阿泽」的档案与关系档案、以及用户自己刚登录的账号；主服务 8787 现在以真实 `deepseek-flash` 在线运行。

## 5C. 成长知识库验收（v2 · 价值观审核观点库，2026-12-17）

> 历史记录。2026-12-21 成长知识库已切换为 Supabase 实操知识库，验证见 §5D。

> v1 的 30 天计划验收记录已过时；按用户第二轮反馈，计划页面、接口、数据表、首页进度均已删除。下面只记录 v2。

### 构建

`npm run build` 通过：Vite 转换 1909 个模块；主 JS 465.3 KB（gzip 145.0 KB），CSS 91.4 KB（gzip 17.5 KB，含新增观点库/审核页样式）；后端编译成功。

### 真实 DeepSeek API 冒烟（独立实例 8788 + `data-live-growth2`）

```
✓ growth KB: 164 approved claims / 41 subcategories / 17 articles / 24 sources;
  search hit: 拍照先学观察光，而不是先买设备。
✓ advisor SSE: reply chars = 706（真实 deepseek-flash）
✓ report: overall 78 | dims 80/78/82/75/80 | improvements 2 | mono 3 | demo false
ALL SMOKE TESTS PASSED ✅
```

- `/api/growth` 返回 5 个大类、41 个小类、164 条 `reviewStatus:'approved'` 的观点、17 篇原创长文（14 方法 + 3 案例）、24 个来源、8 条审核规则与 8 个被拒示例；
- 每条观点都校验：有效小类、至少一个有效来源、带审核版本；`days/weeks/progress` 字段不存在（断言通过）；
- 搜索「拍照 观察光」命中 `type:'growth'` 的观点；成长观点与长文已进入军师/秘籍检索；
- 历史数据隔离、真实多轮军师、演练、JSON 复盘等全套回归仍通过；测试后 `data-live-growth2` 已删除，主库未污染。
- 主库：旧 `growth_plan_progress` 已 `DROP TABLE`；`profilePayload` 不再包含 `growthPlanDone/growthPlanTotal`。

### 浏览器验收（`scripts/visual-growth.mjs`，主服务 8787）

```
banner: … 经过价值观审核的观点 | 164 条 | 去看看
category rows: 5 | subcategory links: 41 | hero: 164条
initial visible claims: 24
photography claims: 4 | first: 拍照先学观察光，而不是先买设备。
search 边界 claims: 6
after load more: 48
audit rules: 8 | rejected examples: 8
articles: 17 | related claims on article: 4 | sources: 24
mobile 390×844 horizontal overflow: 0px（五个页面 + 观点列表）
mobile nav items: 6
console errors: 0
GROWTH VISUAL CHECK PASSED
```

- 首页 banner 已改为「经过价值观审核的观点 · 164 条」，无「30 天」残留；分类地图 5 大类 → 41 个小类，包含「摄影」「诗词」「发型」「护肤」「倾听」「边界感」等；
- 观点库：摄影小类筛选 4 条（首条是「拍照先学观察光，而不是先买设备。」）；搜索「边界」6 条；「再看 24 条」后 48 条；
- 审核标准：8 条规则、8 个被拒示例、164/164 通过；深度文章 17 篇、详情页显示 4 条同主题观点（已无 plan 链接）；来源 24 个；
- 手机：总览、长文列表、审核标准、长文详情、首页、观点列表均 0 横向溢出，底栏 6 项。
- 截图（v2）：`40-growth-overview.png`、`41-growth-claims-list.png`、`42-growth-claim-filter.png`、`43-growth-claims-search.png`、`44-growth-audit.png`、`45-growth-article.png`、`46-growth-sources.png`、`47-home-with-growth.png`、`51-mobile-growth-overview.png`、`52-mobile-growth-articles.png`、`53-mobile-growth-audit.png`、`54-mobile-growth-article.png`、`55-mobile-growth-home.png`、`56-mobile-growth-claims.png`。旧 v1 30 天截图已删除。
- 文档：[06-claim-bank.md](06-claim-bank.md) 记录 5 大类/41 小类/164 条观点、字段、审核标准与 v2 验收。

### 调研与来源核验

- 详细记录见 [05-growth-research.md](05-growth-research.md)：24 个来源中，官方/频道/视频页直接可访问并核验的标 `verified`；被 403/连接失败阻断的标 `limited`（The School of Life、Smarthistory、Gentleman's Gazette、KnowYourself）；没有可靠官方直链的「上进的Snoopy」标 `unverified`，不引用其具体方法。
- 官方来源：Robin James 的 Re-Styled 三集（yt-dlp 读取标题/时长/日期/说明/章节）、Mark Manson Models 与两篇 newsletter、Art of Manliness 31 天系列、Gottman 健康关系习惯文章；B站 5 个代表视频页的标题/UP主/播放数据也逐条验证。
- 未做：未逐字转录或搬运任何视频字幕/画面，未复制第三方文章/图片；视频内容判断基于公开元信息与说明，未逐帧观看。

## 5D. 成长知识库接入 Supabase 验收（2026-12-21）

- 接入范围：只切成长知识库内容（`wanfeng_growth_*` 四张表），账号/对话/演练/档案仍存 SQLite。
- 数据：`/api/growth` 返回 12 个一级主题（树共 151 个节点）、209 篇实操文章、260 条来源、207 条图示元数据；`stats = { articles:209, categories:151, topCategories:12, modules:89, styles:50, sources:260, images:207, hanCount:120855, sourcedArticles:191, checkedFrom:'2026-12-19', checkedTo:'2026-12-21' }`。
- 冒烟（隔离实例 8788 + 真实 DeepSeek）：`ALL SMOKE TESTS PASSED ✅`。覆盖新 `/api/growth`、`/api/meta` growth 计数、所有文章的分类/来源/图示可解析、handbook 16/39/4/2、profile 统计 16/2、军师/演练/复盘回归。`visual-growth.mjs` 主服务 8787 通过：主题 12、首屏 24、护肤根筛选 39 → 二级 4、50 种风格中「干净清爽」1 篇、搜索「敏感」17 篇、加载更多 48、详情来源 1 / 图示 2 / 示例性质提示、来源首屏 30 / 搜索 NHS 23、内容说明 6 项统计、手机 0 横向溢出、0 console errors。
- 浏览器验收新截图见 `docs/screenshots/40-*.png … 47-*.png` 与 `51–56-mobile-growth-*.png`；旧本地观点库截图已移除。
- 图片限制：Supabase 只有图示元数据，`wanfeng_growth_image_assets` 为 0 / storage 字段为 null，页面如实标注「图片文件尚未上传到 Storage」，未伪造配图。
- 接入细节见 [07-supabase-growth.md](07-supabase-growth.md)；旧 05/06 文档已标历史。

## 6. 尚未覆盖 / 已知边界

- `deepseek-v4-pro`、`DEEPSEEK_THINKING=enabled` 的思考模式质量/耗时/费用未做对比测试（当前采用 deepseek-flash + disabled）；
- Docker 镜像在本机的实际 build（本机 Docker Desktop 未运行）；
- 真实 Railway 环境的构建耗时、免费档冷启动时间、跨境网络访问 DeepSeek 的稳定性；
- 真实用户规模和更大内容库下的 SQLite 性能/并发、长期数据备份策略；
- 浏览器内的 OCR 对深色截图、小字、语音转文字混杂等场景的准确率只做过合成样张；
- 没有做可访问性自动化审计（aria-label、键盘操作、对比度等已按规范写，但没有完整 axe 扫描）。
- 成长知识库的视频类来源本轮只核验了标题/说明/章节与公开数据，未逐帧观看或转录字幕；The School of Life、Smarthistory、Gentleman's Gazette、KnowYourself 受 403/连接限制，标为部分核验；上进的Snoopy 待人工核验。

## 7. 复跑命令

```bash
# 1) 启动生产服务（先 npm run build）
npm start
# 2) 另开终端，在 wanfeng 目录
npm run test:api
npm run test:ui
npm run test:ocr
node scripts/live-ui-check.mjs   # 真实 Key 模式下确认「在线」UI（主服务运行中）

# 3) 有 Key 路径的 mock 测试（需两个终端）
node scripts/mock-llm.mjs                       # 终端 A：8790
# 终端 B：用临时数据目录启动 8788 实例：
$env:PORT='8788'; $env:WANFENG_DATA_DIR='./data-live-test'; $env:DEEPSEEK_API_KEY='test-key'; `
$env:DEEPSEEK_BASE_URL='http://127.0.0.1:8790'; $env:DEEPSEEK_MODEL='mock-chat'; `
$env:WANFENG_INVITE_CODE='TEST-LIVE-CODE'; node dist-server/index.js
$env:BASE_URL='http://127.0.0.1:8788'; $env:SMOKE_INVITE='TEST-LIVE-CODE'; node scripts/smoke.mjs
```
