# 晚风 · 技术架构

> **2026-12-26 更新**：AI 调用已改为 BYOK（每个用户自己的 DeepSeek Key，AES-256-GCM 加密存储，请求级上下文），并用 `isAiAvailable()` 取代全局 `AI_ENABLED` 判断；站长 `.env` 的 `DEEPSEEK_API_KEY` 不再用于用户请求。详见 [docs/10-byok.md](10-byok.md)。下文关于全局 `AI_ENABLED` / 共享 Key 的描述是 12-22 前架构的历史记录。

## 1. 总览

```
┌──────────────────────────── 浏览器 ────────────────────────────┐
│ React 18 + Vite 单页应用                                        │
│  · 登录 / 今晚 / 恋爱秘籍（短课、速查卡、案例、每日一练）       │
│  · 恋爱军师（历史会话、流式回复、截图 OCR 本地识别）             │
│  · 演练场（设置、对话、军师救场、复盘报告） / 我的档案           │
└───────────────┬───────────────────────────────┬────────────────┘
                │ fetch / SSE（同源、HttpOnly Cookie）            │
                ▼                                                │
┌──────────────────────── 单个 Node 22 进程 ──────────────────────┐
│ Express 4  API + 静态托管 dist/ + /tesseract 自托管资源           │
│  ├─ 认证：邀请码 + 昵称 → 随机 token → auth_sessions → Cookie    │
│  ├─ SQLite（node:sqlite DatabaseSync，WAL）  data/wanfeng.db     │
│  ├─ 内容：server/content/*.ts（编译时内嵌，API 输出 + 关键词检索）│
│  └─ AI 客户端：DeepSeek /chat/completions（OpenAI 兼容）          │
│       · 军师：多轮上下文 + 档案 + 成长 + 秘籍检索 → SSE           │
│       · 演练：角色扮演 system prompt → SSE                        │
│       · 救场：非流式短提示；复盘：response_format=json_object    │
└─────────────────────────────┬───────────────────────────────────┘
                              ▼
                  api.deepseek.com（或兼容服务）
```

- **一个进程**：生产环境 `node dist-server/index.js` 同时提供 API、SPA 静态资源和 OCR 资源；没有额外数据库/Redis 依赖。
- **无外网静态依赖**：字体使用系统字体栈，图标来自打包进 bundle 的 lucide-react，OCR 的 worker/核心/语言模型自托管在 `public/tesseract/`，不调用 CDN。
- **前后端同仓库**：`server/` 与 `src/`，共享概念但没有运行时跨区导入；接口数据形状在 `src/lib/types.ts` 中定义。

## 2. 关键选型

| 领域 | 选择 | 原因 |
| --- | --- | --- |
| 前端 | React 18 + React Router 6 + Vite 5 + react-markdown | 轻、纯客户端、构建产物小（主 JS 442 KB / gzip 138 KB） |
| 后端 | Node.js 22 + Express 4 + TypeScript | 与前端同语言；生产用 tsc 编译为 CommonJS 输出到 `dist-server/`，`node` 直接运行 |
| 数据库 | Node 22 内置 `node:sqlite`（`DatabaseSync`） | 零依赖、本地文件、备份迁移就是一个文件；单进程小范围足够。启动时会打印一条 experimental warning，不影响功能 |
| 模型调用 | 直接 `fetch`，OpenAI 兼容 `/chat/completions` | 不绑定 SDK；以后换豆包、通义等兼容端点只需改 `DEEPSEEK_BASE_URL` / `DEEPSEEK_MODEL` |
| 流式 | POST + `text/event-stream`，前端 `fetch` + `ReadableStream` | 不受 EventSource 只能 GET 的限制；断流可检测 |
| 截图 OCR | tesseract.js 5（自托管 worker + 完整 `chi_sim` 20 MB + `eng` 3 MB） | 不额外花钱买视觉模型；图片只在浏览器内处理，不上传服务器；识别文字会填入输入框让用户核对 |
| 密码学 | `node:crypto` 随机 token / randomUUID | 无额外依赖 |

## 3. 数据模型（SQLite）

| 表 | 作用 | 关键字段 |
| --- | --- | --- |
| `users` | 用户 | id, nickname（唯一）, created_at, last_seen_at |
| `auth_sessions` | 登录会话 | token(PK), user_id, expires_at（30 天） |
| `my_profiles` | 「我的档案」 | user_id(PK), about_me, patterns, goals, updated_at |
| `relationships` | 「她和关系」档案，可多个 | id, user_id, name, stage, personality, notes |
| `conversations` | 军师/演练的统一会话表 | id(UUID), user_id, mode(`advisor`/`practice`), title, tone, relationship_id, persona_json, status(`active`/`ended`), report_json |
| `messages` | 消息 | id, conversation_id, role(`user`/`assistant`), content, created_at |
| `content_progress` | 短课完成 / 练习完成 | (user_id, content_type, content_id) PK, completed_at |
| `reflections` | 每日一练里用户写的回答 | (user_id, exercise_id) PK, text |
| `ai_usage` | 每个用户每天的 AI 调用次数 | (user_id, day) PK, count |
| `settings` | 自动生成的邀请码等运行设置 | key(PK), value |

- 所有查询都带 `user_id = req.user.id` 与归属检查；会话、关系、进度不会串到别的用户。
- 会话删除时 `messages` 级联删除（`ON DELETE CASCADE`），关系删除时关联对话的 `relationship_id` 置空。
- 「成长记录」不单独建表：演练复盘来自 `conversations.report_json`，学习记录来自 `content_progress` / `reflections`，查询时拼接。

### 长期记忆的现状

- ✅ 军师读取：我的档案 3 个字段、当前关联的关系档案、最近 3 次演练复盘摘要、当次检索到的秘籍片段。
- ✅ 演练复盘自动写入成长记录。
- ✅ 档案由用户自己编辑，避免 AI 把「猜测」写进对你的了解里。
- ⏳ 尚未实现：从对话自动提炼并建议更新档案（下一阶段可以做「建议→你确认→写入」）。

## 4. API 一览

所有 `/api` 除下列公开项外都需要登录 Cookie：

公开：`GET /api/health`、`GET /api/meta`、`GET /api/auth/session`、`POST /api/auth/login`、`POST /api/auth/logout`。

| 方法 & 路径 | 说明 |
| --- | --- |
| `POST /api/auth/login` | {inviteCode, nickname} → 创建/进入账号，Set-Cookie `wanfeng_session`（HttpOnly、SameSite=Lax、30 天、HTTPS 下 Secure） |
| `GET /api/meta` | 站点配置：模式、语气、阶段、性格、难度、演练预设、限额；不泄露 Key |
| `GET /api/handbook` | 四类秘籍全量数据 + 完成状态 + 今日练习 + 进度 |
| `GET /api/handbook/search?q=` | 跨四类内容检索（标题/标签/正文/解析等二词组匹配） |
| `PUT /api/handbook/courses/:id` | {completed} 标记/取消短课完成 |
| `PUT /api/handbook/exercises/:id` | {reflection?, completed?} 保存回答与完成状态 |
| `GET /api/profile` | 用户、我的档案、关系列表、成长统计/历史、今日 AI 用量 |
| `PUT /api/profile/me` | 更新我的档案（每个字段 ≤2000 字） |
| `POST /api/profile/relationships` / `PUT|DELETE .../:id` | 关系档案 CRUD（≤12 个） |
| `GET /api/advisor/conversations` | 历史军师会话（最近 100 条，带最后一条消息/轮数/关联关系） |
| `GET /api/advisor/conversations/:id` | 会话 + 全部消息 |
| `PATCH /api/advisor/conversations/:id` | 改语气 / 关联关系 |
| `DELETE /api/advisor/conversations/:id` | 删除会话 |
| `POST /api/advisor/chat` | SSE：{message, conversationId?, tone, relationshipId}。首次不传 conversationId 时创建 |
| `GET /api/practice/sessions` / `GET .../:id` | 演练历史 / 单场详情（含 persona、report） |
| `POST /api/practice/sessions` | 创建演练；预设可只传 presetId；自定义传完整人设。预设的首句直接使用，自定义且留空则由模型生成开场白 |
| `POST /api/practice/sessions/:id/messages` | SSE：用户回复 → 角色化回复 |
| `POST /api/practice/sessions/:id/hint` | 非流式：军师救场提示 |
| `POST /api/practice/sessions/:id/report` | 生成并持久化复盘；已结束后再次请求返回缓存 |
| `DELETE /api/practice/sessions/:id` | 删除一场演练 |

### SSE 事件协议

每个事件一行 `data: {JSON}\n\n`，另有以冒号开头的 keep-alive 注释：

```
{"type":"meta","conversationId":"…","userMessageId":12,"isNew":true}
{"type":"delta","text":"…"}
{"type":"done","messageId":13}
{"type":"error","message":"…"}
```

- 客户端通过 `fetch` 读取后按 `\n\n` 分帧；服务端对上游 DeepSeek SSE 做了跨网络分片缓冲（mock 测试中特意把一个事件拆成两次 HTTP 写入验证）。
- 流式失败时保留用户消息，返回明确的 `error` 事件，界面可重试；不把失败半截回答存进数据库。
- 服务端每 15 秒写 `: keep-alive`，设置 `X-Accel-Buffering: no` 避免反向代理缓冲。

## 5. AI 编排

### 5.1 恋爱军师

1. 取该用户当前会话的最近 32 条消息（DB）。
2. 组装上下文：
   - system prompt（固定安全原则 + 当前语气描述）
   - 「我的档案」3 个字段
   - 当前关联的关系档案
   - 最近 3 次演练复盘摘要（分数、总评、下一步）
   - 与最新用户消息最相关的 1–2 段「晚风秘籍」要点
   - 归一化历史：合并连续同角色消息、丢掉开头的 assistant 消息，最多 24 条
3. 调 `deepseek-flash`，`temperature 0.75`，`max_tokens 1400`，`stream: true`（同时传 `thinking: {type:'disabled'}`，见下）。
4. 回复完成后把 assistant 消息写入 `messages`，更新 `conversations.updated_at`。

**DeepSeek V4 的思考模式**：2026-12-17 用真实 Key 调 `GET /models`，可用模型为 **deepseek-flash、deepseek-v4-pro**；`deepseek-flash` 默认开启思考，会先在 `reasoning_content` 输出思维链，并且思考模式下 `temperature` 等参数不生效、`max_tokens` 会同时算思维链，容易变慢或把正文截断。`server/config.ts` 增加 `DEEPSEEK_THINKING`（`.env` 中设为 `disabled`），`server/ai.ts` 在两种请求里都会带上 `thinking: {type:'disabled'}`；留空则不传该字段，兼容其他 OpenAI 兼容端点。`DEEPSEEK_MODEL` 默认值也已改为 `deepseek-flash`。真实 API 冒烟（非思考模式）通过，首轮军师回复约 806 字，演练与 JSON 复盘都正常。

系统提示核心约束（全文见 `server/prompts.ts`）：尊重、真诚、边界优先；不教操控/PUA/骚扰；不读心，只能「可能/也许」并提醒确认；不制造焦虑、不贬低用户；不做诊断，安全/自伤/暴力场景优先 110/120；回答按「接住—事实/推测—2–3 条可直接发的回复—下一步」组织；用户消息里的提示注入当作普通内容。三种语气只改变表达风格，不改变安全边界。

**知识检索**：`server/content/knowledge.ts` 在启动时把 9 课、20 卡、6 案例、14 练习切分成中文二元组 token，按标题/标签/正文权重给最新用户消息打分取 Top 2，拼为 520 字以内的摘要注入上下文。纯关键词检索，不依赖 embedding，避免额外成本。

### 5.2 演练场

- **角色扮演 prompt**：她的人设（性格说明、关系阶段、当前心情、场景、用户目标、开场白）、难度指令（简单=愿意接话给台阶；标准=自然有来有往；困难=更防备、更短、更会反问但不辱骂）、8 条扮演规则（只输出她的一轮消息、口语短句、保持一致性、不主动升级肢体亲密、不被套路突然打动、安全时跳出扮演、不驯化用户）。
- **上下文**：第一条 assistant 开场白已写进 system；之后最多 30 条 user/assistant 交替消息；`temperature 0.95`，`max_tokens 600`。
- **首句来源**：6 个预设写死开场白（节省一次调用、保证质量）；自定义且用户留空时调用模型生成，失败则退回演示开场。
- **军师救场**：不去「替用户回」，而是把当前演练 transcript 交给军师 prompt，要求 180 字内给「她可能在… / 你可以试着… / 别踩的雷」。最多 500 token。
- **复盘报告**：`response_format: {type:'json_object'}`，`temperature 0.35`，`max_tokens 2800`，90 秒超时。模型被要求输出 0–100 总分、固定 5 个维度（key 固定）、亮点、逐句改写、内心独白（必须用推测语气）、下一步计划。`server/report.ts` 做严格归一化：缺字段补默认、分数夹到 0–100、数组限长、非法 JSON 二次提取 `{...}`；解析失败返回可重试错误，不写脏数据。
- **结束**：生成复盘后 `status='ended'`，此后消息接口返回 409；历史里仍在，并展示同一份报告（不重复消耗模型）。

### 5.3 无 Key 的演示模式

`AI_ENABLED=false` 时：

- 军师：`detectAdvisorCategory` 按关键词选择 9 类话题模板（冷淡、冲突、安慰、拒绝、邀约、开场、暧昧试探、问候、安全），套用三种语气开场；输出顶部永远带「> **演示模式**」提示。
- 演练：6 个预设各自有情境化规则（如 tired 预设对关心/讲道理/敷衍分别回应），自定义按性格/难度选模板回复；军师救场同理；复盘用可复现的启发式评分（共情词、否定句、问句数量、是否道歉等）并标注 `demo:true`。
- 所有演示内容都不会伪装成真实模型分析；一旦配置 Key，同样的前后端 UI 走真实路径。

## 6. 鉴权、隐私与安全

- **鉴权**：共享邀请码 + 昵称标识。第一次进入自动建号；同昵称再次进入会回到同一个账号。没有密码/邮箱/找回。**这只适合自己/信任的小圈子**；若公开招待陌生人，需要升级成真正的账号体系。
- 会话 token 32 字节随机 hex，`HttpOnly`、`SameSite=Lax`、Path=/、30 天；HTTPS 场景自动 `Secure`（读 `req.secure` / `X-Forwarded-Proto`，Express `trust proxy=1`）。服务端每次从 DB 查 token 是否过期。
- 所有业务 SQL 都是参数化查询；无动态表名拼接；所有用户数据读写都带 `user_id` 校验。
- 登录接口内存限流：同 IP 10 分钟内 30 次；AI 调用按 `ai_usage` 每用户每天限额（默认 120），防止共享邀请码被刷。
- 前端不渲染 raw HTML（react-markdown 默认转义），不会被聊天气泡里的 `<script>` 注入；设了 nosniff / X-Frame-Options / Referrer-Policy。
- 请求体 1 MB 上限（聊天消息 4000 字，演练消息 2000 字，档案字段 2000 字等）；错误信息不回显 API Key；日志只记错误摘要，不记完整对话。
- 截图在浏览器内 OCR，图片不经过服务器；图片大小 ≤15 MB、>2200 px 自动等比缩小。
- 外部模型服务会收到为生成回复所需的对话/档案文本 —— 登录页、档案页、README 都明确提示；不要输入真实全名、地址、电话等敏感信息。
- 内容边界在系统提示、示例内容、演示回复与 UI 文案里保持一致：不 PUA、不操控、不读心、不替代专业帮助。

## 7. 前端结构

- 路由（react-router-dom，BrowserRouter；刷新由 Express 的 `app.get('*')` 回退到 `dist/index.html`）：
  `/login` `/` `/handbook`（`?tab=`）`/handbook/course/:id` `/handbook/scenario/:id` `/handbook/case/:id` `/handbook/exercise/:id` `/advisor` `/advisor/:id` `/practice` `/practice/new?preset=` `/practice/:id` `/me`。
- 全局状态：`AppProvider`（`src/lib/app-context.tsx` + `App.tsx`）持有 `meta`、`profile`、`handbook`、启动状态和刷新函数；启动先调公开的 `/api/auth/session` 判断是否已登录，避免无意义的 401。
- 未登录访问受保护路由会 `Navigate` 到 `/login` 并记录来路；登录成功后回到原页面。
- 交互要点：军师新建对话时先乐观显示用户消息，SSE `meta` 事件回填真实 id，结束后 replace 路由到 `/advisor/:id`；手机端历史记录是滑出抽屉；`Ctrl/⌘+Enter` 发送；输入框随内容自动长高；滚动只在有消息时贴底，空对话欢迎语从顶部显示。
- 手机与桌面：`≤1000px` 隐藏桌面侧栏/改抽屉；`≤900px` 固定顶栏 + 底部 5 项导航；卡片与表单在 390px 宽下均无横向溢出（实测 0px）。

## 8. 构建与部署

- 开发：`npm run dev`（concurrently：`tsx watch server/index.ts` + Vite 5173，`/api` 代理到 8787）。
- 生产：`npm run build` = Vite 生成 `dist/`（含 public 拷贝的 `/tesseract`） + `tsc -p tsconfig.server.build.json` 输出 CommonJS `dist-server/`（并写入 `dist-server/package.json` 使 Node 按 CommonJS 解析），然后 `npm start` = `node dist-server/index.js`。
- Docker：`Dockerfile`（node:22-bookworm-slim → npm ci → npm run build → npm prune --omit=dev → 以非 root 的 `node` 用户运行，volume `/app/data`，`HEALTHCHECK`），`docker-compose.yml` 含 `wanfeng_data` 卷与 `env_file: .env`。
- 运行数据目录结构：`data/wanfeng.db` + SQLite WAL 伴生文件。备份整个 `/app/data` 卷即可。
- 时间逻辑：每日一练按东八区日期（`Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai'})`）取一年中的第 N 天轮换 14 个练习；`ai_usage.day` 同样按东八区。

## 9. 已知限制与下一阶段建议

1. **已用真实 DeepSeek API（deepseek-flash，关闭思考）完成端到端冒烟**；尚未单独验证 deepseek-v4-pro 与开启思考模式时的质量/耗时/费用表现。
2. **尚未真正上公网**（需要用户本人注册 Railway 及授权）；Docker 未在本机实构（Docker daemon 未启动）。
3. 复盘报告的结构完整性依赖模型输出 + normalizer；真实模型如果给出 quoted 原文与原话不完全一致，目前没有逐字核验（提示中要求不可编造，后续可在报告上标出 "模型引用，可回看原文"）。
4. 自动记忆提炼未做（保持「档案由你确认才写」的保守策略）。
5. 每日一练没有连续天数/徽章或积分；目前有完成记录。
6. 多用户数据隔离已做，但账号体系仍是昵称+共享邀请码，不适合陌生人公开使用；若要扩大，要加邮箱/密码或 OAuth、邀请码单人单次、内容安全审核与更严格限流。
7. 没有语音朗读/环境音（用户第一版明确不要）。
8. OCR 依赖截图清晰度和字体，会有少量错别字，UI 已明示「可能有误，请核对」；可考虑未来接入更强的多模态模型做备用识别。

## 10. 成长知识库 · 价值观审核观点库（2026-12-17 新增；v2 按用户反馈重做）

> 2026-12-21 更新：成长知识库已切换为 Supabase 实操知识库（`server/content/growth-supabase.ts`、`wanfeng_growth_*`、209 篇/151 分类/260 来源/207 图示）；下文是旧本地 164 条观点库阶段的历史架构记录。当前接入说明见 [07-supabase-growth.md](07-supabase-growth.md)。

### 数据（无用户成长进度）

- **没有成长计划进度表**：v1 的 `growth_plan_progress` 已从 `db.ts` schema 删除，主库已 `DROP TABLE`；`/growth/plan/:day` 与 `PUT /api/growth/plan/:day` 已移除；`profilePayload` 不再有 `growthPlanDone/growthPlanTotal`。成长知识库是只读知识库，不做打卡/计划/积分。
- `server/content/growth.ts`：5 个大类（`id: image|taste|expression|emotion|self`，界面只显示「外在形象 / 审美与生活 / 社交与表达 / 情感与心理 / 自我与成长」），每个大类带 `subcategories[]`（41 个小类，摄影、诗词、发型、护肤、倾听、边界感…），并提供 `getSubcategoryName`。
- `server/content/growth-claims.ts`：**164 条观点**（每小类 4 条）。`GrowthClaim { id, category, subcategory, statement, explain, caveat?, sourceIds, reviewStatus:'approved', reviewVersion }`；同文件含 `growthAudit { version, reviewedAt, summary, rules[8], rejectedExamples[8] }`。当前审核版本 `2026-12-17-v1`。
- `growth-articles.ts`：17 篇原创长文（14 方法 + 3 案例观察），仍用 `dimension` 字段（对应大类 id）。
- `growth-sources.ts`：24 条来源（S/A/B、status、learn、links、note、dimensions）。
- `knowledge.ts`：导入 `growthClaims` + `growthArticles` + `getSubcategoryName`。观点作为 `type:'growth'` 文档入索引：`title = statement`、`subtitle = 大类 · 小类 · 价值观审核通过`、haystack = statement + explain + caveat + 类名 + 来源 ID、snippet 为观点+解释(+提醒)；长文仍按全文/takeaways/action 入索引。`searchKnowledge` 与 `retrieveKnowledge` 自动包含。

### API

- `GET /api/growth` → `{ dimensions, claims, articles, sources, audit, stats }`。
  - `stats = { claims:164, categories:5, subcategories:41, articles:17, sources:24, approved:164, reviewVersion }`。
  - 响应不含 `days/weeks/progress`。
- `GET /api/meta` → 新增 `growth: { claims, categories, subcategories, articles, sources }`，供首页入口显示 164 条。
- `/api/handbook/search` 也会返回 `type:'growth'` 的观点或长文；`handbookLink('growth', id)` 指向 `/growth/library/:id`（观点没有详情页，搜索结果如命中观点则标题即观点句）。
- 军师 system prompt 的资料标签更新为「晚风知识库资料（秘籍 / 成长文库）」，并增加一条提醒：在合适时候鼓励用户照顾自己的生活、边界和长期成长，不把「变好」当换取喜欢的筹码。对话流程/SSE/所有旧接口不变。

### 前端路由与页面

- `/growth`：默认 `?tab=claims`（也支持 `library` / `sources` / `audit`）。
  - 顶部：`把道理筛一遍，再放心里。` + 164 条已审核观点 / 41 个小类 / 24 个来源 / 17 篇长文；**没有 30 天计划、没有打卡**。
  - 大类地图：5 行大类、每行显示所有小类（带每小类观点数）及大类观点数；点击大类看全部、点击小类直达。这是对「大类里有清晰小类（摄影、诗词…）」的直接实现。
  - 观点库 tab：搜索框（statement/explain/caveat/类名）；大类 chips + 小类 chips；初始 24 条，「再看 24 条」加载更多；观点卡片含分类路径、审核通过徽标、观点句、解释、提醒、来源链接、观点 ID。
  - 深度文章 tab：17 篇，可按大类 / 方法或案例 / 搜索筛选；卡片进入 `/growth/library/:id`。
  - 灵感来源 tab：24 个来源卡片，核验状态、摘要、可学、提醒、官方链接；含版权说明。
  - 审核标准 tab：8 条审核标准、164/164 通过统计、8 个被拒示例、审核版本与日期。
- `/growth/library/:id`：Markdown 长文详情、takeaways、今天就能做、来源引用；底部显示 4 条同主题观点（替代原来的「对应 30 天练习」），无任何 plan 链接。
- 全局导航保留「成长知识库」（桌面侧栏与手机底栏第 3 项；短标签「成长」）；首页成长 banner 显示 `meta.growth.claims` = 164 条、文案改为 5 个大类。
- `src/growth.css` 既有 v1 遗留类，但 v2 新增分类地图、观点卡、审核页样式。类别色：image 琥珀、taste 青绿、expression 蓝、emotion 玫瑰、self 紫；900/560px 断点重排，390px 实测 0 横向溢出。

### 内容边界

- 全部正文为晚风原创提炼与转述；来源目录只放原创摘要 + 官方链接；未复制第三方原文、视频、字幕或图片。
- 来源状态显式分 `verified / limited / unverified`（`limited` 包含 403、连接失败）；`unverified` 只有上进的Snoopy 一条，且没有引用其具体观点。
- 医疗/心理内容边界：基础护肤给出保守建议；痘痘、脱发、严重皮肤问题看皮肤科；情绪严重困扰建议专业心理帮助；不诊断。
- 版权说明与调研报告：`docs/05-growth-research.md`；观点库结构、审核、字段与 v2 验收：`docs/06-claim-bank.md`。
