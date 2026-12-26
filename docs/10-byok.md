# 晚风 · BYOK 模型设置与公开体验说明

> 2026-12-26 上线。BYOK = Bring Your Own Key：用户使用自己的 DeepSeek API Key 与自己的额度，站长的公共 API Key 不再参与任何用户请求。
> 本文档与代码保持同步；截图/验收见文末。

## 为什么改

之前站点的 AI 调用共用 `.env` 里的 `DEEPSEEK_API_KEY`。公开体验后，只要有邀请码就能消耗站长额度，无法控制成本。现在改成：

- **公开体验码**让任何人都能注册进入（学习内容、档案、历史记录都可正常用）；
- **AI 功能必须配置用户自己的 DeepSeek API Key**；
- 不配置 Key → 军师/演练/故事自动进入演示模式；照片形象诊断明确提示先配置 Key；
- **服务器不会回退到站长的 `.env` Key**：即使 `.env` 里还保留 `DEEPSEEK_API_KEY`，它也不用于任何用户请求。

## 用户流程

1. 打开 https://wanfeng-production.up.railway.app/login
   - 邀请码输入框自动预填公开体验码 **`WANFENG-2026`**（来自 `WANFENG_PUBLIC_INVITE_CODE`；填写者仍可手动改成私人邀请码）。
2. 填一个昵称进入 → 首页显示醒目引导：「想和军师聊、做照片诊断？先填你自己的 DeepSeek Key。」
3. 点击引导/侧栏「配置模型 Key」/「我的档案 → 模型设置」进入 `/ai-settings`。
4. 到 DeepSeek 开放平台创建自己的 API key（建议专门为晚风创建一个），粘贴到「模型设置」，选择模型，点击「保存并验证」。
   - 服务器先向 DeepSeek `GET {baseUrl}/models` 验证 Key 和模型；验证失败不会保存。
   - 默认/推荐：`deepseek-flash`（文本 + 图片理解，形象诊断需要它）。
   - 可选：`deepseek-v4-pro`（纯文本；图片诊断会被阻止并提示切换）。
5. 保存后：`/api/profile` 与 `/api/meta` 返回该用户在线状态，页面显示「我的模型 · 在线」；军师、演练、故事、照片诊断开始真实调用模型。
6. 随时可在 `/ai-settings` 删除 Key → 立即回到演示/提示模式；历史对话、档案和文字报告不会被清空。

## 安全与隐私设计

### Key 怎么存储

- 新表 **`user_ai_settings`**（见 `server/db.ts`）：
  - `user_id` 主键（`ON DELETE CASCADE`）
  - `encrypted_key`：AES-256-GCM 密文，格式 `v1.<iv>.<tag>.<ciphertext>`（base64 分段）
  - `key_hint`：只用于界面显示的掩码，例如 `sk-…abcd`
  - `model`、`updated_at`
- 主密钥来自环境变量 **`WANFENG_BYOK_SECRET`**；代码用 SHA-256 派生 32 字节 AES key，每次加密带随机 12 字节 IV 和 AAD（绑定 userId）。
- 主密钥**只存服务端环境变量**，不进 Git、不进前端 bundle、不进日志。
- 轮换 `WANFENG_BYOK_SECRET` 会导致已有用户 Key 无法解密（用户会退回未配置状态，需要重新填写）；不会泄露旧 Key。

### 请求时怎么用

- 新模块 `server/ai-runtime.ts` 用 Node `AsyncLocalStorage` 保存**单次 HTTP 请求**的 AI 配置：用户自己的 `apiKey/baseUrl/model`。
- `server/index.ts` 在 `requireAuth` 之后注入中间件：对每个已登录请求从数据库解密该用户的 Key 放入请求上下文；没有 Key 就放 `null`。
- `server/ai.ts` 的 `llmChat` / `llmChatStream` 只读取当前请求上下文；**没有回退到 `AI_CONFIG.apiKey` 的逻辑**。没有上下文直接抛错。
- 每次请求结束后上下文即失效；不缓存明文 Key 到内存全局变量。
- 所有 AI 路由的在线/演示分支改用 `isAiAvailable()`；`/api/profile` 的 `ai.enabled`、`/api/meta` 的 `aiEnabled/model/modeLabel` 都按当前用户返回。
- 现有 `AI_DAILY_LIMIT`（默认 120 次/天）仍保留为**晚风站内防刷计数**，不是 DeepSeek 账户额度；DeepSeek 的真实余额、限流和每 token 费用以用户自己的 DeepSeek 账户为准。
- `baseUrl` 固定取服务端 `DEEPSEEK_BASE_URL`（默认官方 `https://api.deepseek.com`），**不接受用户自定义 URL**，避免 SSRF。也不接收任意模型名：仅白名单 `deepseek-flash` / `deepseek-v4-pro`。

### 接口只暴露必要信息

- `GET /api/ai-settings` 返回 `configured/provider/keyHint/model/updatedAt/defaultModel/allowedModels/encryptionReady`，**永远不返回完整 Key 或密文**。
- `PUT /api/ai-settings` 只接收 `{apiKey, model}`；成功只回同样的掩码状态；不会回显提交的 Key。
- `DELETE /api/ai-settings` 只删当前用户行。
- 所有三个接口都需要登录 Cookie；未登录 401。
- Key 只保存在服务端内存上下文 + 加密 DB；不写日志、不写 `settings`、不写对话、不进入照片报告。

### 必须知道的边界

- 这是**服务端可解密的加密存储**，不是零知识：运行中的服务器在用户请求时需要解密 Key 发给 DeepSeek。若服务器/数据库/主密钥同时被攻破，已存 Key 有泄露风险。因此建议用户为晚风单独创建 Key，随时可在 DeepSeek 控制台撤销。
- 不要把 Key 发到聊天、Issue 或截图里；站内输入框是 `type=password`，提交后清空，页面不回显完整 Key。
- Key 验证依赖 DeepSeek 的 `/models` 接口；如果上游改了接口或用户使用非 DeepSeek 的兼容服务，可能验证失败。当前仅支持 DeepSeek 官方 Base URL。
- 公开体验码只是注册门槛，**不是 API Key 保护**：AI 成本由每个用户自己的 DeepSeek 账户承担。仍建议运营者关注 DeepSeek 用量异常；邀请码可随时更换（改 `WANFENG_INVITE_CODE` + `WANFENG_PUBLIC_INVITE_CODE`）。

## 环境变量与部署

生产 Railway 需要设置：

| 变量 | 值 |
| --- | --- |
| `WANFENG_INVITE_CODE` | 原私人码 + `,WANFENG-2026`（逗号分隔，保留私人码） |
| `WANFENG_PUBLIC_INVITE_CODE` | `WANFENG-2026`（登录页显示/预填的公开码） |
| `WANFENG_BYOK_SECRET` | 至少 32 字节随机的 Base64/字符串（不可泄露） |
| `DEEPSEEK_BASE_URL` | `https://api.deepseek.com` |
| `DEEPSEEK_THINKING` | `disabled`（沿用项目原设置，保持流式快） |
| `AI_DAILY_LIMIT` | 120（本地防刷，不是 DeepSeek 额度） |
| `RAILWAY_RUN_UID` | 0（持久卷权限，沿用原部署要求） |
| `HANDBOOK_SUPABASE_KEY` | 沿用（站点只读内容） |
| **`DEEPSEEK_API_KEY`** | **从 Railway 删除**（代码本来已不再使用它；删除只是双保险，撤销原公共 Key） |

> 本次迁移还会把站长账号（`阿泽`）自己的 Key 存到其 `user_ai_settings`，所以站长仍可继续用；其他账号必须各自配置。验证：清掉 `.env` 的站点 Key 后，无 Key 用户只能演示；配置后 AI 200。

本地开发：

```bash
# 生成主密钥（只写入本机 .env，不要提交）
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
# .env 中设置 WANFENG_BYOK_SECRET=...、WANFENG_INVITE_CODE=私人码,WANFENG-2026、WANFENG_PUBLIC_INVITE_CODE=WANFENG-2026
npm run build
npm start
# 浏览器登录后用「模型设置」保存自己的 Key
```

`.env.example` 已列出这两个新变量及生成方法；`DEEPSEEK_API_KEY` 注释已改为「仅测试/旧部署」。

## 测试与验收记录

### 隔离实例 8789（让服务器 `DEEPSEEK_API_KEY` = 无效占位值，证明不会回退站长 Key）

- 公开 `/api/meta`：`aiEnabled=false`、`byokRequired=true`、`inviteHint=WANFENG-2026`。
- 用公开码 `WANFENG-2026` + 新昵称登录 200；`/api/profile` 初始 `ai.enabled=false/configured=false`。
- 不配置 Key 调军师：返回演示 SSE（437 字），不是错误；照片诊断返回 400「照片形象诊断需要你自己的 DeepSeek API Key」。
- `PUT /api/ai-settings` 传无效 key → 400「API Key 验证失败」；传真实 key → 200，响应只含 `keyHint`（`sk-…xxxx`）、不含完整 key。
- 之后 `/api/profile` `ai.enabled=true`，`/api/meta` `aiEnabled=true`、`modeLabel=我的模型 · 在线`、`model=deepseek-flash`。
- 数据库 `user_ai_settings.encrypted_key` 以 `v1.` 开头，不包含明文 Key；`key_hint` 只有掩码。
- 另一个新用户 `/api/profile` 仍 `ai.enabled=false`（按用户隔离）。
- 配好 Key 后军师 SSE 返回真实回复（705 字）；纯文字形象诊断返回 201；切到 `deepseek-v4-pro` 后照片诊断返回 400 并提示切换 `deepseek-flash`。
- `DELETE /api/ai-settings` 后 `/api/profile` `ai.enabled=false`、`/api/meta` `aiEnabled=false`。
- `npm run test:api`（BASE_URL=8789）更新后全量通过：包括新用户 BYOK 保存、军师/演练/复盘真实调用、成长库与手册计数。
- 浏览器（Playwright + Chrome）：登录页自动预填 `WANFENG-2026`；新用户首页出现 BYOK 引导；设置页保存 Key 后状态从未配置 → 已接通（`deepseek-flash`），军师演示横幅消失；删除 Key 后回到未配置；桌面/390px 手机无横向溢出；控制台 0 错误；DOM/输入框均不含完整 Key；移动端三张侧卡宽度均为 358px。

### 生产 Railway 验收（2026-12-26，部署 commit `202b7ba`）

- 先在 Railway 只加 `WANFENG_BYOK_SECRET` 并部署新代码（未加公开码）→ 确认匿名 `/api/meta` 为 `aiMode=byok`、`aiEnabled=false`；
- 用原私人码登录「阿泽」，通过 `/api/ai-settings` 保存站长自己的 Key（返回仅掩码）→ 线上账号显示 `ai.enabled=true`；
- 追加 `WANFENG_PUBLIC_INVITE_CODE=WANFENG-2026`、`WANFENG_INVITE_CODE=原私码,WANFENG-2026` 并重启；
- **删除 Railway 变量 `DEEPSEEK_API_KEY`**，再次 redeploy（新容器 `16814a27`）；变量表确认该 Key 不存在；
- 匿名 meta：`inviteHint=WANFENG-2026`、`aiEnabled=false`；公开码注册新用户 200，profile `ai.enabled=false/configured=false`；
- 无 Key 新用户调军师：SSE 200，437 字演示回复（若错误回退站长 Key，在已删除该环境变量的容器里应直接失败）；
- 「阿泽」账号用已加密保存的自己的 Key：profile `ai.enabled=true`、模型 `deepseek-flash`；军师 SSE **783 字真实回复**，测试对话已删除；
- `/api/profile` 响应头 `Cache-Control: private, no-store`。

## 变更文件

- `server/ai-settings.ts`（新增）：Key 校验、AES-GCM 加解密、掩码、设置读写。
- `server/ai-runtime.ts`（新增）：请求级上下文。
- `server/ai.ts`：只从请求上下文读取 Key/模型/Base URL；错误提示改为针对用户自己的 Key/额度。
- `server/db.ts`：新增 `user_ai_settings` 表。
- `server/index.ts`：中间件注入用户上下文；BYOK 设置路由 `GET/PUT/DELETE /api/ai-settings`；在线/演示判断改为 `isAiAvailable()`；`/api/meta` 按登录 Cookie 返回当前用户 AI 状态；`/api/style/analyze` 的 Key/视觉模型检查；公开体验码 hint。
- `server/story/routes.ts`：`demo:!isAiAvailable()`。
- `server/config.ts`：导出 `BYOK_ENCRYPTION_SECRET`、`PUBLIC_INVITE_HINT`。
- `src/pages/AiSettingsPage.tsx`（新增）+ `src/ai-settings.css`（新增）：`/ai-settings` 页面。
- `src/App.tsx`、`src/components/Layout.tsx`、`src/pages/LoginPage.tsx`、`src/pages/HomePage.tsx`、`src/pages/AdvisorPage.tsx`、`src/pages/ProfilePage.tsx`、`src/pages/StylePage.tsx`、`src/story/Story.tsx`、`src/lib/types.ts`：路由、状态与引导。
- `src/main.tsx`：引入样式。
- `.env.example`：新增 `WANFENG_PUBLIC_INVITE_CODE`、`WANFENG_BYOK_SECRET`，修正旧 Key 注释。
- `scripts/smoke.mjs`：支持多邀请码；新用户 BYOK 设置/验证/掩码断言；健康检查改用 `aiMode=byok`；手册计数更新为当前值（19/61/8/7）。

## 回滚与排障

- 用户报「AI 返回 401/402/429」：这是**用户自己的** DeepSeek Key 无效/余额不足/限流；让用户到自己的 DeepSeek 控制台或 `/ai-settings` 更换 Key。
- 用户报「还没配置自己的 DeepSeek API Key」/界面演示模式：确认已登录且 `user_ai_settings` 有该用户行、`/api/profile` `ai.enabled` 为 true；检查 `WANFENG_BYOK_SECRET` 没有更换。
- 管理员忘了设置 `WANFENG_BYOK_SECRET`：保存设置会返回 503 并提示；设置环境变量后重启/Redeploy 即可，不需要清库。
- 要关闭公开体验：改 `WANFENG_INVITE_CODE` 去掉公开码并清空 `WANFENG_PUBLIC_INVITE_CODE`；已注册用户仍可登录（如果需要禁止全部注册，可另外改登录逻辑）。
- 要防止用户 Key 被长期留存：用户可以删除；管理员可清空 `user_ai_settings`（会导致所有用户需重填）。
