<p align="center">
  <img src="docs/screenshots/social-preview.png" alt="晚风 Wanfeng · AI 恋爱沟通与个人形象练习场" width="920" />
</p>

# 晚风 Wanfeng

> 今晚的风，替你把话说软一点。

**一个真正能用的 AI 恋爱沟通与个人形象练习场。**  
从「这句话怎么接」到「什么发型、眉眼和穿搭适合我」——先学、再问、再练，也把自己照顾好。

<p>
  <a href="https://wanfeng-production.up.railway.app"><strong>🌐 在线体验 →</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/muzhen2049/wanfeng/issues/1"><strong>💬 体验申请 &amp; 反馈 →</strong></a>
  &nbsp;·&nbsp;
  <a href="README.en.md">English</a>
</p>

> 站点目前是 **邀请制**，避免陌生脚本滥用 AI 额度。想体验请到 [体验申请 & 反馈集中贴](https://github.com/muzhen2049/wanfeng/issues/1) 留言，作者会回复邀请码。

---

## 30 秒了解晚风

| 模块 | 它是什么 | 你会得到什么 |
| --- | --- | --- |
| 🧭 **恋爱军师** | 把她的原话、前因后果告诉它 | 先分清事实与猜测，再给能直接发出去的回复；三种语气，支持关联关系档案与聊天截图本地 OCR |
| 🎬 **沉浸式演练** | 和 AI 模拟的「她」练习对话 | 实时接话、军师救场、五维复盘、逐句改写、内心独白回放和下一步练习计划；另有七日故事分支 |
| 📚 **恋爱秘籍** | 科学打底的恋爱沟通课 | 10 个分类、69 条内容：16 篇体系短课 + 47 张情境速查卡 + 4 个案例拆解 + 2 个每日一练 |
| 🌱 **成长知识库** | 个人形象与自我成长的操作手册 | 12 大主题、151 个分类、209 篇实操文章，附 260 条来源与 207 条配图说明 |
| 📸 **形象诊断** | 上传面部照 + 全身照（也支持只填文字资料） | 适合的发型方向、眉形整理、可选极简淡妆、服装廓形/配色/版型建议和 3 套穿搭公式 |
| 🗂️ **有记忆** | 关于我、她和关系档案、成长记录 | 军师对话会带入你的背景；重开对话不用从头讲起 |

**不教 PUA、操控、欺骗或死缠烂打。** 晚风教的是共情、表达、真实与边界；它是练习和沟通参考，不是心理咨询或医疗诊断。

## 界面预览

<table>
  <tr>
    <td width="33%" align="center"><img src="docs/screenshots/02-home.png" alt="晚风首页" /><br /><sub>今晚 · 首页</sub></td>
    <td width="33%" align="center"><img src="docs/screenshots/05-advisor-reply.png" alt="恋爱军师回复" /><br /><sub>恋爱军师 · 接话建议</sub></td>
    <td width="33%" align="center"><img src="docs/screenshots/60-style-diagnosis.png" alt="形象诊断" /><br /><sub>形象诊断 · 照片给造型建议</sub></td>
  </tr>
  <tr>
    <td width="33%" align="center"><img src="docs/screenshots/40-growth-overview.png" alt="成长知识库" /><br /><sub>成长知识库 · 209 篇</sub></td>
    <td width="33%" align="center"><img src="docs/screenshots/19-report-top.png" alt="演练复盘" /><br /><sub>演练场 · 五维复盘</sub></td>
    <td width="33%" align="center"><img src="docs/screenshots/55-mobile-growth-home.png" alt="手机端" /><br /><sub>手机端适配</sub></td>
  </tr>
</table>

> 界面是「书店暖白 · 治愈电台」风格，桌面与 390px 手机端都已适配。更多截图见 [`docs/screenshots/`](docs/screenshots/)。

## 最近更新

- **2026-12-22 · 形象诊断上线**：DeepSeek Flash 视觉理解，面部照看发型 / 眉形 / 可选淡妆，全身照 + 身材数据看比例 / 版型 / 配色。照片**不保存到数据库、磁盘或历史记录**，只保留文字报告；不做颜值打分、健康诊断或身材羞辱。详见 [docs/09-style-diagnosis.md](docs/09-style-diagnosis.md)。
- **2026-12-22 · 恋爱秘籍同步**：Supabase 更新到 69 条（情境速查 39 → 47），仓库内保存了一份完整内容快照 [docs/data/handbook-snapshot.json](docs/data/handbook-snapshot.json)；可用 `node scripts/sync-handbook-snapshot.mjs` 重新导出。详见 [docs/08-handbook-sync-2026-12-22.md](docs/08-handbook-sync-2026-12-22.md)。
- **2026-12-21 · 正式上线**：Railway 部署、`https://wanfeng-production.up.railway.app` 可从公网访问；认证、AI 流式回复、成长知识库、账号与持久卷都已线上验收。

## 为什么不是「又一个聊天机器人」

- **先学 → 再问 → 再练**：有知识库打底，不只会临场编一句好听的话；错了还能在演练场里重来。
- **有记忆、有场景**：可以把「我」、关系档案、成长记录带进上下文；没有真实对话截图也能用文字练习。
- **把建议落到生活里**：除了说话，还覆盖形象、穿搭、社交心态与长期成长。
- **可验证的工程**：真实 DeepSeek Key + 浏览器端到端验收；完整部署在 Railway，SQLite 数据保存在持久卷；照片隐私边界写在代码和文档里。
- **克制的价值观**：明确拒绝 PUA、操控、骚扰；不卖焦虑，不承诺读心。

## 技术栈

- **前端**：React 18 + TypeScript + Vite + React Router + lucide-react
- **后端**：Node.js 22 + Express 4 + TypeScript（单进程同时提供 API 与生产静态资源）
- **AI**：DeepSeek Flash（OpenAI 兼容流式 SSE；`deepseek-flash` 支持图像理解，用于形象诊断）；无 Key 时自动进入演示模式
- **数据**：`node:sqlite`（账号、对话、档案、成长记录、文字版形象报告）；Supabase（恋爱秘籍、成长知识库只读内容）
- **其他**：Tesseract.js（聊天截图 OCR 在浏览器本地完成）、Railway Volume（`/app/data`）、Playwright 验收

## 本地快速开始

要求：**Node.js ≥ 22**（使用 Node 内置 `node:sqlite`，不需要安装数据库）。

```bash
cd wanfeng
cp .env.example .env          # Windows: Copy-Item .env.example .env
# 编辑 .env：至少设置一个自己的邀请码 WANFENG_INVITE_CODE
npm ci
npm run build
npm start
# 打开 http://localhost:8787
```

没有 `DEEPSEEK_API_KEY` 时，全站以**演示模式**运行：军师、演练、复盘使用内置示例思路，流程完全可走通。把 Key 填进 `.env` 后重新 `npm start`，就会切换到真实的 DeepSeek 流式对话与复盘。

<details>
<summary><strong>使用 Docker</strong></summary>

```bash
cp .env.example .env
# 编辑 .env
docker compose up -d --build
docker compose logs -f
# 打开 http://localhost:8787
```

数据存放在 Docker 命名卷 `wanfeng_data`，挂载到容器内 `/app/data`，重建容器不会丢失档案与成长记录。若不用 Compose，可直接 `docker build -t wanfeng .`，运行时记得挂 Volume 并把 `WANFENG_DATA_DIR` 设为 `/app/data`。
</details>

## 配置项（`.env`）

| 变量 | 必填 | 说明 |
| --- | --- | --- |
| `WANFENG_INVITE_CODE` | 建议 | 进入用的邀请码，支持英文逗号分隔多个；不设置时会自动生成并存进数据库 |
| `DEEPSEEK_API_KEY` | 否 | 不填 = 演示模式；填写后启用真实 AI |
| `DEEPSEEK_BASE_URL` | 否 | 默认 `https://api.deepseek.com`，任意 OpenAI 兼容的 `/chat/completions` 服务可试 |
| `DEEPSEEK_MODEL` | 否 | 默认 `deepseek-flash`；当前账号可用 `deepseek-flash`、`deepseek-v4-pro` |
| `DEEPSEEK_THINKING` | 否 | `disabled`（项目默认）= 关闭 V4 思考模式，更快更省；`enabled` 开启 |
| `PORT` | 否 | 默认 8787 |
| `WANFENG_DATA_DIR` | 否 | SQLite 数据目录，默认 `./data`（Docker 用 `/app/data`） |
| `HANDBOOK_SUPABASE_KEY` | 使用秘籍/成长知识库时必填 | Supabase 服务端 Secret key；只在服务端只读访问内容表，不要放到浏览器或前端环境变量 |
| `AI_DAILY_LIMIT` | 否 | 每个用户每天 AI 调用上限，默认 120（演示模式不计） |

**不要把真实 API Key 提交到仓库或贴在公开聊天里。** 写进本机 `.env`，或在托管平台 Variables 里配置；`.env` 已在 `.gitignore` 中排除。仓库里的 `.env.example` 只有占位值。

## 验证与测试

先启动服务（`npm start`），然后在 `wanfeng` 目录运行：

| 命令 | 验证内容 | 依赖 |
| --- | --- | --- |
| `npm run build` | 前端 TypeScript + Vite 构建 + 服务端编译 | Node.js 22 |
| `npm run test:api` | 登录、秘籍、搜索、进度、档案、军师 SSE、演练、救场、复盘、成长记录、形象诊断校验 | 服务运行中 |
| `npm run test:ui` | Playwright + 本机 Chrome：真实登录全流程、桌面+手机截图、0 控制台错误 | 本机 Chrome、`playwright-core` |
| `npm run test:ocr` | 生成中文聊天截图 → 上传 → 本地 OCR → 填入输入框；验证无外网请求 | 本机 Chrome |
| `npm run test:growth` | 成长知识库浏览器验收（Supabase 版：12 主题、209 篇、筛选、搜索、来源、手机端） | 服务运行中、本机 Chrome |
| `npm run test:story` | 七日演练场分支回归；加 `-- --ui` 可跑浏览器验收 | Node.js 22 |

形象诊断真实视觉链路与隐私检查见 [docs/09-style-diagnosis.md](docs/09-style-diagnosis.md)；整体测试记录见 [docs/04-test-report.md](docs/04-test-report.md)。

## 项目结构

```text
wanfeng/
├─ server/                   后端 Node/TypeScript
│  ├─ index.ts               Express API 入口（认证、秘籍、档案、军师、演练、形象诊断）
│  ├─ config.ts / db.ts      环境变量、SQLite 表结构与查询工具
│  ├─ ai.ts                  DeepSeek 流式/非流式客户端（支持文本 + 图片 content parts）
│  ├─ style-analysis.ts      形象诊断：图片校验、视觉 Prompt、结构化报告、历史记录
│  ├─ prompts.ts             军师/演练/救场/复盘的系统提示词
│  └─ content/               Supabase 读取层 + 演练/复盘内容 + 知识检索
├─ src/                      前端 React + Vite
│  ├─ pages/                 登录、今晚、秘籍、军师、演练、成长知识库、形象诊断、档案
│  ├─ components/            Layout、Markdown、雷达图、复盘报告等
│  ├─ lib/                   API/SSE 封装、类型、OCR 封装
│  └─ styles.css / growth.css / style.css
├─ public/tesseract/         自托管 OCR worker / 内核 / 中文+英文模型（不依赖外网 CDN）
├─ scripts/                  冒烟、浏览器验收、OCR、mock LLM、手册快照导出
├─ docs/                     需求/架构/部署/测试报告/数据说明/截图
├─ Dockerfile / docker-compose.yml / compose.production.yml
└─ .env.example
```

## 文档

- [需求文档（访谈结论、功能范围、验收标准）](docs/01-requirements.md)
- [技术架构（数据表、API、提示词、记忆与流式）](docs/02-architecture.md)
- [部署手册（Railway 步骤 + DeepSeek Key + Docker）](docs/03-deployment.md)
- [测试与验收报告](docs/04-test-report.md)
- [成长知识库调研报告（来源核验、方法、版权与边界）](docs/05-growth-research.md)
- [成长观点库说明（分类、字段、价值观审核）](docs/06-claim-bank.md)
- [成长知识库的 Supabase 接入说明](docs/07-supabase-growth.md)
- [恋爱秘籍 Supabase 更新记录（2026-12-22，69 条）](docs/08-handbook-sync-2026-12-22.md)
- [形象诊断说明（上传照片、隐私边界、视觉提示词与验收）](docs/09-style-diagnosis.md)

## 上线状态与参与

- **公网地址**：<https://wanfeng-production.up.railway.app>（邀请制）
- **当前版本**：[v0.1.0](https://github.com/muzhen2049/wanfeng/releases/tag/v0.1.0)；Railway 项目 `wanfeng`，持久卷 `/app/data`（500MB），美国东部 `iad` 区域
- **仓库**：<https://github.com/muzhen2049/wanfeng>（公开）
- **体验 & 反馈**：[Issue #1 · 体验申请 & 反馈集中贴](https://github.com/muzhen2049/wanfeng/issues/1)
- **维护者更新上线**：`git push` 之后运行 `npx --yes @railway/cli redeploy --from-source --service wanfeng --yes`（当前尚未在 Railway 授权 GitHub App 自动触发）

如果晚风对你有帮助，欢迎在体验后回来留一条真实反馈，或把仓库分享给正在为沟通、形象和自我成长困惑的朋友。Star 不是目标，真正帮到人、收到改进意见才更重要。

---

晚风是练习与沟通参考，不是心理咨询或医疗诊断。如果关系里出现威胁、暴力、自伤或严重心理困扰，请先保护人身安全，联系可信任的人或专业机构；紧急情况请拨打 110 / 120。
