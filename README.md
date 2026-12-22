# 晚风 · 恋爱秘籍 / 成长知识库 / 形象诊断 / 恋爱军师 / 沉浸式演练场

> 今晚的风，替你把话说软一点。

> **在线访问：** https://wanfeng-production.up.railway.app （需要邀请码 + 昵称登录）

「晚风」是一个前后端完整、可以真正用起来的**恋爱沟通智能体**：

- **先学**：恋爱秘籍（Supabase）—— 10 个分类、16 篇体系短课 + 47 张情境速查卡 + 4 个聊天拆解案例 + 2 个每日一练（共 69 条，2026-12-22 更新）；
- **再问**：恋爱军师 —— 把她的原话、之前发生了什么告诉它，它帮你分清事实与猜测，再给能直接用的回复；三种语气可切换，支持关联「她」的档案和聊天截图本地 OCR；
- **再练**：沉浸式演练场 —— 和 AI 模拟的她聊天，卡住了叫「军师救场」，结束后拿到雷达评分、逐句点评改写、她的内心独白回放与下一步练习计划；
- **边成长**：成长知识库（Supabase）—— 12 个主题、151 个分类（三级可筛）、209 篇实操文章：从个人形象诊断、护肤与个人卫生、发型设计、衣品配饰，到气质、兴趣审美、摄影与线上形象、场景实战改造；附 260 条来源、207 条配图/版权说明。
- **看自己**：形象诊断（`/style`）—— 上传正面面部照和全身照，可选填身高、体重、肩宽、胸围、腰围、臀围与风格目标；DeepSeek 视觉模型给出适合的发型方向、眉形整理、可选极简淡妆和可直接照穿的穿搭方案。照片不写入数据库/磁盘/日志，只保存文字报告（可删除）；不做颜值打分、健康诊断或身材羞辱。
- **有记忆**：我的档案、她和关系档案、成长记录，会进入军师的上下文；重开对话也不用从头讲起。

界面是「书店暖白 · 治愈电台」风格，完成桌面与手机端适配。
**不教 PUA、操控、欺骗或死缠烂打；教的是共情、表达、真实与边界。**

![晚风首页](docs/screenshots/02-home.png)

![成长知识库](docs/screenshots/40-growth-overview.png)

![形象诊断](docs/screenshots/60-style-diagnosis.png)

## 如果那天 · 七日演练场

登录后从站内导航进入 [演练场](http://localhost:8787/practice)。选择「开启故事」，可以带入关系档案或手动写下近况和目标。故事会使用创建时的档案快照。在线模式会把背景、历史和选择发给已配置的对话模型，请使用化名。演示故事会一直使用本地剧情。

每局有七天，每天有 1 到 3 个主要互动和最多 2 个随机事件。每次成功提交后服务端自动存档。点击「继续故事」就能找回各条分支。故事里的反应仅供练习，真实关系需要双方沟通确认。

- 「回到那一刻」保留所选场景和此前经历，允许换一种回答。
- 「开启平行世界」保留所选幕之前的经历，从该幕开始重新安排当天剩余剧情。原存档依然可以用「对比」查看。
- 「成长相册」收录已完成的分支。选定一幕后，浏览器会用结局插画、场景、天气和可选的对话摘录合成 1200 × 800 的纪念画。可以下载 PNG。选中的幕和是否附上原话仅保存为本机浏览器偏好。
- 「自由演练」保留原来的单场对话和历史记录。

### 回归测试

先执行 `npm run build`，再运行 `npm run test:story`。测试会在 19873 端口启动临时演示服务，使用独立数据库。加上 `-- --ui` 会使用本机 Chrome 或 Edge 测试三个屏幕宽度并写入 `output/playwright`。

如需真实模型测试，运行 `node scripts/story-live.mjs --live` 会用虚构资料和独立数据库验证七天剧情与第三天的咖啡厅约定，最多消耗 16 次模型调用。默认测试不访问模型。

## 快速启动（本机）

要求：**Node.js ≥ 22**（本项目使用 Node 内置的 `node:sqlite`，无需安装数据库或编译原生模块）。

```bash
cd wanfeng
cp .env.example .env          # Windows: Copy-Item .env.example .env
# 编辑 .env：至少设置一个自己的邀请码 WANFENG_INVITE_CODE
npm ci
npm run build
npm start
# 打开 http://localhost:8787
```

没有 `DEEPSEEK_API_KEY` 时，全站以 **演示模式** 运行：军师、演练、复盘使用内置的示例思路，流程完全可走通，界面会一直明确提示「演示模式」。把 Key 填进 `.env` 后重新 `npm start`，就会切换到真实的 DeepSeek 流式对话与复盘。

> 本地 `.env` 已生成一个随机邀请码（不要把它提交到代码仓库）。重新部署时请重新设计一个别人猜不到的邀请码。

### 使用 Docker

```bash
cp .env.example .env
# 编辑 .env
docker compose up -d --build
docker compose logs -f
# 打开 http://localhost:8787
```

数据存放在 Docker 命名卷 `wanfeng_data`，挂载到容器内 `/app/data`，重建容器不会丢失档案与成长记录。若不用 Compose，可直接 `docker build -t wanfeng .`，运行时记得挂 Volume 并把 `WANFENG_DATA_DIR` 设为 `/app/data`。

## 配置项（`.env`）

| 变量 | 必填 | 说明 |
| --- | --- | --- |
| `WANFENG_INVITE_CODE` | 建议 | 朋友进入用的邀请码，支持英文逗号分隔多个；不设置时会自动生成并存进数据库，至少设一个别人猜不到的 |
| `DEEPSEEK_API_KEY` | 否 | 不填 = 演示模式；填写后启用真实 AI |
| `DEEPSEEK_BASE_URL` | 否 | 默认 `https://api.deepseek.com`，任何 OpenAI 兼容的 `/chat/completions` 服务都可试 |
| `DEEPSEEK_MODEL` | 否 | 默认 `deepseek-flash`（当前 DeepSeek 账号可用模型为 `deepseek-flash`、`deepseek-v4-pro`，可在 `GET /models` 查看） |
| `DEEPSEEK_THINKING` | 否 | `disabled`（项目默认）= 关闭 V4 思考模式，流式回复更快、更省 token；`enabled` 开启；留空不传该参数 |
| `PORT` | 否 | 默认 8787 |
| `WANFENG_DATA_DIR` | 否 | SQLite 数据目录，默认 `./data`（Docker 用 `/app/data`） |
| `HANDBOOK_SUPABASE_KEY` | 使用秘籍/成长知识库时必填 | Supabase 服务端 Secret key；服务端只读访问 `love_guide_*`（恋爱秘籍）和 `wanfeng_growth_*`（成长知识库）。只在服务端使用，不要暴露到浏览器或前端环境变量 |
| `AI_DAILY_LIMIT` | 否 | 每个用户每天 AI 调用上限，默认 120（演示模式不计） |

**不要把真实 API Key 发在聊天里。** 写进本机 `.env`，或在托管平台的 Variables 面板里配置。

> 本机 `.env` 已从系统的用户级环境变量读取并配置了真实 `DEEPSEEK_API_KEY`，使用 `deepseek-flash` + `DEEPSEEK_THINKING=disabled`；`.env` 已被 `.gitignore` 排除，也不会进入源码 zip。部署到 Railway 时需要在平台上单独填写这些变量。

## 现在已经能做什么

- **登录**：邀请码 + 昵称，自动建档；每个用户的数据按 `user_id` 隔离；Cookie 是 `HttpOnly`，支持 HTTPS 下 `Secure`。
- **首页「今晚」**：时间问候、电台视觉、三个入口、今日一练、成长记录、常见问题快捷入口。
- **恋爱秘籍**：从 Supabase 的 `love_guide_categories` / `love_guide_articles` 实时读取 10 个分类、69 条内容（16 短课 / 47 情境速查 / 4 案例拆解 / 2 每日一练，2026-12-22 更新）；支持按类别筛选、全文搜索、完成标记、练习回答与打卡。GitHub 留档快照在 `docs/data/handbook-snapshot.json`，更新后可用 `node scripts/sync-handbook-snapshot.mjs` 重新导出。
- **成长知识库**：从 Supabase 的 `wanfeng_growth_categories / articles / sources / images` 只读读取 12 个一级主题、89 个二级分类、50 个三级风格、209 篇实操文章（约 12 万字），以及 260 条来源、207 条图示元数据。`/growth` 有主题地图、主题→小类→三级风格逐级筛选、搜索、分批加载；文章详情显示正文、示例性质、来源、图示说明、同主题文章；「内容说明」页展示数据来源、示例类型分布、来源日期和图片许可。军师对话也会检索 Supabase 成长文章。
- **恋爱军师**：新对话/历史会话/删除；三种语气（直率教练、毒舌损友、温柔哥哥）；关联关系档案；流式 Markdown；复制回复；对话持久化；截图 OCR 只在浏览器内完成并把文字填入输入框供核对。
- **演练场**：6 个预设 + 自定义（名字、性格、阶段、难度、心情、目标、背景、开场白）；AI 扮演「她」流式回复；军师救场；结束并复盘；复盘持久化。
- **五件套复盘**：总分与总评、五维雷达（情绪识别/共情回应/表达清晰/推进节奏/分寸与边界）、亮点、逐句点评 + 高情商改写、她的内心独白回放（明确标注「模拟推测」）、下一步练习计划；可回看对话。
- **我的档案**：关于我（3 个文本域）；多个「她」的关系档案可增删改；成长统计、演练历史、学习记录；退出登录。
- **隐私与安全**：拒绝/转向 PUA、操控、骚扰类请求；不宣称读心；不制造焦虑；不替代专业心理咨询；紧急情况给 110/120 提示。

## 验证与测试

先启动服务（`npm start`），然后在 `wanfeng` 目录：

| 命令 | 验证内容 | 依赖 |
| --- | --- | --- |
| `npm run test:api` | 登录、秘籍四类内容、搜索、进度、档案、军师 SSE、演练、救场、复盘、成长记录、登出 | 服务运行中 |
| `npm run test:ui` | Playwright + 本机 Chrome：真实登录走全流程、桌面+手机截图、0 控制台错误、手机 0 横向溢出 | 本机 Chrome、`playwright-core` |
| `npm run test:ocr` | 生成中文聊天截图 → 上传 → 本地 OCR → 填入输入框；验证无外网请求、控制台无错误 | 本机 Chrome |
| `node scripts/mock-llm.mjs` + 另一端口启动环境变量指向它的服务，再跑 `test:api` | 用本地 OpenAI 兼容 mock 验证「有 Key」的代码路径：SSE、JSON 复盘、`demo=false` | 仅用于集成测试，不代表真实模型质量 |
| `node scripts/live-ui-check.mjs` | 真 Key 模式下确认登录页/侧栏显示「在线」、无演示横幅、无控制台错误 | 服务运行中、本机 Chrome |
| `node scripts/visual-growth.mjs` | 成长知识库浏览器验收（Supabase 版）：12 主题地图、209 篇、护肤→二级筛选 39→4 篇、50 种风格三级筛选、搜索「敏感」17 篇、加载更多 48 篇、文章详情来源/图示/示例性质、260 条来源、内容说明页、手机 390px 无横向溢出 | 服务运行中、本机 Chrome |
| `npm run test:growth` | 同上的快捷命令（`scripts/visual-growth.mjs`） | 服务运行中、本机 Chrome |

截图保存在 `docs/screenshots/`。测试与验收详情见 [docs/04-test-report.md](docs/04-test-report.md)。

> 2026-12-17 已用真实 DeepSeek Key 通过全量 API 冒烟（流式军师、多轮、演练、救场、JSON 复盘 `demo=false`）与在线模式 UI 验收，见 `docs/screenshots/25-live-login.png`、`26-live-home.png`、`27-live-advisor-empty.png`。**Docker 镜像尚未实际构建**（本机 Docker 守护进程未启动），Dockerfile / Compose 已按标准写好。

## 项目结构

```
wanfeng/
├─ server/                   后端 Node/TypeScript
│  ├─ index.ts               Express API 入口（登录、秘籍、档案、军师、演练）
│  ├─ config.ts / db.ts      环境变量、SQLite 表结构与查询工具
│  ├─ ai.ts                  DeepSeek（OpenAI 兼容）流式/非流式客户端
│  ├─ prompts.ts             军师/演练/救场/复盘的系统提示词
│  ├─ demo.ts                无 Key 时的演示内容（明确标注，不冒充模型）
│  ├─ report.ts              复盘 JSON 解析与结构归一化
│  └─ content/               Supabase 读取层（handbook.ts / growth-supabase.ts）+ 6 个演练预设 + 演练/复盘内容 + 知识检索
├─ src/                      前端 React + Vite
│  ├─ pages/                 登录、今晚、秘籍（含详情）、军师、演练（首页/设置/对话/复盘）、档案
│  ├─ components/            Layout、Markdown、雷达图、复盘报告等
│  ├─ lib/                   API/SSE 封装、类型、OCR 封装
│  └─ styles.css             深夜暖光主题与响应式
├─ public/tesseract/         自托管 OCR worker / 内核 / 中文+英文模型（不依赖外网 CDN）
├─ scripts/                  冒烟测试、浏览器验收、OCR 测试、mock LLM、后端构建后处理
├─ docs/                     需求文档、架构文档、部署手册、测试报告、截图
├─ Dockerfile / docker-compose.yml
├─ tsconfig*.json / vite.config.ts / package.json
└─ .env.example
```

## 文档

- [需求文档（访谈结论、功能范围、验收标准）](docs/01-requirements.md)
- [技术架构（数据表、API、提示词、记忆与流式）](docs/02-architecture.md)
- [部署手册（Railway 推荐步骤 + DeepSeek Key + Docker）](docs/03-deployment.md)
- [测试与验收报告](docs/04-test-report.md)
- [成长知识库调研报告（来源核验、方法、版权与边界）](docs/05-growth-research.md)
- [成长观点库说明（分类、字段、价值观审核、移除 30 天计划的说明）](docs/06-claim-bank.md)
- [成长知识库的 Supabase 接入说明（数据表、字段映射、接口与验收）](docs/07-supabase-growth.md)
- [恋爱秘籍 Supabase 更新记录（2026-12-22，69 条）](docs/08-handbook-sync-2026-12-22.md)
- [形象诊断说明（上传照片、隐私边界、视觉提示词与验收）](docs/09-style-diagnosis.md)

## 当前状态与下一步

**已完成**：完整前后端本地可运行；**真实 DeepSeek 在线模式已配置并通过端到端实测**；演示模式全流程仍保留作无 Key 兜底；**恋爱秘籍与成长知识库已接 Supabase**（成长库 209 篇 / 151 分类 / 260 来源 / 207 图示；实测全量冒烟与浏览器验收通过）；生产构建（前端静态包 + 编译后的后端单进程）；API/浏览器/OCR/mock-live/真实 API 五种测试通过。

**还差一步（需要你本人参与）**：公网部署。

1. 注册 **Railway**（推荐，官方 Free 套餐：每月 $5 用量、0.5 GB 持久卷、0.5 GB 内存、无需信用卡；空闲 5–10 分钟会休眠，Hobby $5/月可始终开机、选新加坡区域）→ 连接 GitHub 仓库或 CLI 部署 → 设置环境变量与 Volume `/app/data` → 生成公网链接。详细步骤见部署手册。
2. 在 Railway 的 Variables 里填写 `DEEPSEEK_API_KEY`（用本机已配的那把 Key，不要发在聊天里）、`DEEPSEEK_MODEL=deepseek-flash`、`DEEPSEEK_THINKING=disabled`、`WANFENG_INVITE_CODE` 等；部署后按部署手册的 6 项验收清单检查 `/api/meta` 的 `aiEnabled` 与一次真实对话。

> 价格/政策会变，以上平台信息查于 2026-12-17，**以官网实际页面为准**。之前考虑过的 Zeabur 已公告 2026-12-31 停止运营，不推荐。若 Railway 注册/验证不顺利，部署手册里也有备选方案与自备服务器方式。

---

晚风是练习与沟通参考，不是心理咨询或医疗诊断。如果关系里出现威胁、暴力、自伤或严重心理困扰，请先保护人身安全，联系可信任的人或专业机构；紧急情况请拨打 110 / 120。
