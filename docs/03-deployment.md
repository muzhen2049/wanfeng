# 晚风 · 部署上线手册

> 查证日期：2026-12-17。平台价格与政策可能变化，**一切以官网/控制台实际显示为准**。
> 当前状态（2026-12-21）：**已上线 Railway** → https://wanfeng-production.up.railway.app
> **2026-12-26 重要更新 · BYOK-only**：AI 调用不再使用站长的 `DEEPSEEK_API_KEY`，每个用户必须到「模型设置」填自己的 DeepSeek Key（AES-256-GCM 加密保存，见 [docs/10-byok.md](10-byok.md)）。Railway 需设置 `WANFENG_BYOK_SECRET`、`WANFENG_PUBLIC_INVITE_CODE=WANFENG-2026`、`WANFENG_INVITE_CODE=原私码,WANFENG-2026`，并**删除 `DEEPSEEK_API_KEY`（双保险）**。下文 12-21 关于全站共用 DeepSeek Key 的描述已过时，仅保留作历史参考。
> Railway 项目 `wanfeng`，service `wanfeng`，GitHub 源 `muzhen2049/wanfeng` / `main`，持久卷挂载 `/app/data`（500 MB）；`RAILWAY_RUN_UID=0` 让容器以 root 打开 root-owned 卷；线上实测 `aiEnabled=true`、DeepSeek SSE、成长库 209 篇、账号与卷持久化通过。
> 以下为部署手册原文（操作步骤仍然适用）；已不需要再注册 Railway。更新代码：`git push` 后运行 `railway redeploy --from-source --service wanfeng --yes`（当前 Railway 项目尚未获 GitHub App 授权，仓库 push 不会自动触发部署；如需自动部署，请在 Railway Dashboard 为该仓库授权）。

## 0. 上线前你只需要做两件事

1. **注册 Railway**（推荐平台）并连接 GitHub，拿到登录状态；
2. 把代码放进 Railway 能读到的 GitHub 私有仓库（或使用 Railway CLI），按本文在 Railway 的 Variables 中填入环境变量（复用本机 `.env` 已配好的 DeepSeek Key）、挂 Volume、生成域名。

完成后告诉我「Railway 已登录 / 仓库已建好」即可，我可以继续带你逐步点击并验线上流程。

---

## 1. 为什么推荐 Railway

| 项目 | 官方文档（2026-12-17 查阅） |
| --- | --- |
| Free 套餐 | $0/月，每月含 $5 资源用量，无需信用卡；1 个项目最多 3 个 service，每个最高 1 vCPU / 0.5 GB RAM；1 个 0.5 GB Volume；带 `*.up.railway.app` 域名 |
| Free 的运行方式 | 空闲 5–10 分钟后休眠，下一次请求会自动唤醒（第一次打开可能等几秒）；$5 用完后服务暂停到下一账期 |
| 新账号试用 | 30 天 Trial：更高额度 + 一次性 $5，Trial 支持选区域；**如果 GitHub 账号没通过验证，可能进入 Limited Trial，出站网络受限，会影响调用 DeepSeek API** |
| Hobby | $5/月，含 $5 资源用量；可始终在线、可选区域（建议 Singapore 新加坡）、容器服务可绑自定义域名等 |
| 资源单价 | RAM $10/GB·月，CPU $20/vCPU·月，Volume $0.15/GB·月，出网 $0.05/GB |

官方资料：
- [Railway Pricing Plans](https://docs.railway.com/pricing/plans)
- [Railway Free Plan](https://docs.railway.com/pricing/free-plan)
- [Railway Pricing](https://railway.com/pricing)

**给你的建议**：先用 Free 试，**连接并验证 GitHub 账号**确保外网可调用 DeepSeek；如果希望朋友随时打开不用等冷启动，或需要选新加坡区域/自定义域名，再升级 Hobby（$5/月，约 ¥36）。朋友小范围低频使用，Free 的休眠/唤醒一般可以接受。

> 之前我考虑过 Zeabur，但它的官方定价页显示 **2026-12-31 停止运营，部分服务 2026-12-01 起陆续停止**，所以不推荐，不要往那里充值。[来源](https://zeabur.com/zh-CN/pricing)

### 如果 Railway 注册不顺利

- **自备轻量服务器**（阿里云/腾讯云等，常有几十元/年的促销）：最可控，直接 `docker compose up -d --build`；国内节点绑定域名通常涉及 ICP 备案，请先了解所在平台要求。
- **Sealos** 等按量计费的容器云：需要实名认证，控制台概念多一点。
- **ClawCloud Run**：社区教程称满足条件的 GitHub 账号每月有 $5 免费额度并支持 `/data` 本地持久化，但属于第三方平台，**以官网当前规则为准**，注册前先看清计费与封顶。
- 不论选哪个，**优先确认三件事**：支持 Dockerfile、提供持久化卷、能访问外网 API（尤其 DeepSeek）。

---

## 2. 第一步：确认 DeepSeek API 配置（本机已配好）

本机 `wanfeng\.env` 已写入真实可用的 `DEEPSEEK_API_KEY`（从 Windows 用户级环境变量 `DEEPSEEK_API_KEY` 读取，值不会出现在仓库、日志或聊天里），并设为：

```
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-flash
DEEPSEEK_THINKING=disabled
```

已用真实 API 验收（2026-12-17）：

- `GET /models` 返回当前账号可用模型：**deepseek-flash、deepseek-v4-pro**；
- **deepseek-flash** 对话正常，关闭思考后非流式/流式均快速返回且不带 `reasoning_content`；
- 真实端到端冒烟通过：军师流式 + 第二轮多轮、演练角色回复、军师救场、JSON 复盘（`demo:false`）；
- 在线 UI 验证：登录页「晚风已接通模型」、侧栏「晚风 · 在线」、军师页无演示横幅、0 控制台错误。

**上 Railway 时**：打开本机 `wanfeng\.env`，把 `DEEPSEEK_API_KEY` 的值填进 Railway 的 Variables（不要发在聊天里、不要提交到 Git）。如果换账号/换机器还没有 Key，按下面步骤申请：

1. 打开 DeepSeek 开放平台 <https://platform.deepseek.com/>，用手机号/邮箱注册并登录；
2. 进入「API Keys」→「创建 API Key」，复制以 `sk-` 开头的 Key（**通常只显示一次，立刻存好**）；
3. 在「充值」里先充少量，比如 **10–20 元**。晚风是低成本文本调用，朋友小范围用可以用很久；具体以平台余额为准；
4. 这个 Key **不要发在聊天里、不要提交到 GitHub**。下一步直接填进 Railway 的 Variables，或本机 `.env`。

模型名请填 **`deepseek-flash`**（当前账号可用模型以 `GET https://api.deepseek.com/models` 为准；`deepseek-v4-pro` 也可以配但更贵/更慢）。DeepSeek V4 系列**默认开启思考模式**：会在正文前输出 `reasoning_content` 且 `temperature` 失效，耗时和 token 都会增加；晚风请求中带了 `thinking: {"type":"disabled"}`（由 `DEEPSEEK_THINKING=disabled` 控制）。如果以后想开思考，把 `DEEPSEEK_THINKING` 改成 `enabled`，并相应调大调用预算与超时。

---

## 3. 第二步：把代码放进 GitHub 私有仓库

Railway 的网页部署通常从 GitHub 拉代码。没有 GitHub 账号的话先注册一个（建议开启双重验证）。在 GitHub 新建一个 **Private** 仓库，例如 `wanfeng`，不要初始化 README。

在本地 `wanfeng` 目录（这个目录已有 `.gitignore`，会自动排除 `.env`、`data/`、`node_modules/` 等）执行：

```bash
git init
git add -A
git commit -m "晚风 MVP：恋爱秘籍 + 恋爱军师 + 演练场"
git branch -M main
git remote add origin https://github.com/<你的GitHub用户名>/wanfeng.git
git push -u origin main
```

> 如果 `git commit` 提示需要设置身份：
> `git config user.name "你的名字"` 与 `git config user.email "你的GitHub邮箱"`。
> 也可以用 GitHub Desktop 把 `wanfeng` 文件夹发布为私有仓库。
> 仓库是 Private 不影响 Railway 读取；不要把 `.env` 加进仓库（目前 `.gitignore` 已忽略它）。

如果不想用 GitHub，也可以安装 Railway CLI 后在本地目录部署：

```bash
npm i -g @railway/cli
railway login        # 浏览器里完成授权
railway init
railway up
```

CLI 路径同样需要设置 Variables 和 Volume（在 Railway Dashboard 里操作）。

---

## 4. 第三步：Railway 部署（网页操作）

1. 打开 <https://railway.com/>，点 Login/Sign up，用 GitHub 登录并授权；
2. 点 **New Project → Deploy from GitHub repo → 选择 `wanfeng`**（可能需要先点 Configure GitHub App 授权访问该私有仓库）；
3. Railway 会识别仓库里的 `Dockerfile` 并开始构建。首次构建会：`npm ci` → 构建前端（含 20MB 中文 OCR 模型的自托管拷贝）→ 编译后端 → 裁剪开发依赖。第一次构建可能需要几分钟；
4. 打开该 Service → **Settings / Variables**，添加以下变量：
   - `WANFENG_INVITE_CODE` = 你自己想的邀请码（别用 `wanfeng` 这种好猜的；这是朋友进门的唯一凭证）
   - `DEEPSEEK_API_KEY` = 本机 `.env` 里的那把真实 Key（第二段说明的复用方式）
   - `DEEPSEEK_MODEL` = `deepseek-flash`
   - `DEEPSEEK_THINKING` = `disabled`（不填的话 V4 默认开启思考，慢且易截断）
   - `DEEPSEEK_BASE_URL` = `https://api.deepseek.com`（可不填，默认就是）
   - `WANFENG_DATA_DIR` = `/app/data`（Dockerfile 已经设了默认值；显式写一遍更稳）
   - `AI_DAILY_LIMIT` = `120`（每人每天 AI 调用次数上限，可按需改小，例如 60）
   - **不要**手动写 `PORT`。Railway 会给容器注入自己的 `PORT`，`server/config.ts` 会读取 `process.env.PORT`；Dockerfile 会监听 `0.0.0.0`。
5. 打开 Service → **Volumes / Data** → 新建 Volume，**Mount path 填 `/app/data`**。这是保存 SQLite 数据库的位置；**不挂载 Volume，重新部署会丢数据**。0.5GB 对我们绰绰有余（文字和报告很小）。
6. 打开 Service → **Settings → Networking → Generate Domain**，生成 `https://<something>.up.railway.app` 的公网地址与 HTTPS 证书；
7. 等部署变绿，打开 `你的域名/api/health` 应看到类似 `{"ok":true,"aiEnabled":true,"time":"..."}`；打开首页用邀请码 + 一个昵称注册进入；
8. 如果 `aiEnabled` 还是 false：去 Variables 核对 `DEEPSEEK_API_KEY` 是否粘贴完整、是否有多余空格、账户余额是否足够，然后 Redeploy。

> Railway 首次部署会自动注入变量并可能触发重新构建。如果你看到「limited trial / 出站网络受限」的提示：先在 railway.com/verify 连接并验证 GitHub；还不能解决就升级 Hobby，或换用自备服务器。
> Free 套餐的服务会休眠，第一次打开可能多等几秒，属于正常现象；发起请求后会自动唤醒。

### 部署后请立刻做这 6 项验收

1. `/api/health` 返回 `ok:true` 且 `/api/meta` 的 `aiEnabled` 是 `true`；
2. 用邀请码 + 一个新昵称进入，页面左侧显示「晚风 · 在线」而不是「演示模式」；
3. 进入「我的档案」填一句关于我，添加一个她，保存成功；
4. 去「恋爱军师」发一句真实困扰，回复是**逐字流式出现**的，并用到了你的档案/她；
5. 去「演练场」跑一个预设，点「军师救场」，再「结束并复盘」，能看到五维雷达、逐句改写、内心独白、下一步计划；
6. 关掉标签页重新打开，历史对话、演练复盘、档案还在（说明 Volume 生效）。

任何一步失败：在 Railway Service → Deployments/Logs 看日志，把**不包含 Key 的错误信息**贴给我，我来定位。

---

## 5. 备选：自备服务器（Docker Compose）

适合你后面买了云服务器（或想用更低成本的长期方案）：

```bash
# 把 wanfeng 目录传到服务器后（不要传 node_modules、data、.env）
cd wanfeng
cp .env.example .env
# 编辑 .env：WANFENG_INVITE_CODE、DEEPSEEK_API_KEY、WANFENG_DATA_DIR（保持 /app/data，由 compose 覆盖）
docker compose up -d --build
docker compose logs -f
```

- 开放安全组/防火墙端口；建议在前面放 Nginx / Caddy 做 HTTPS 反向代理（不要直接裸 HTTP 长期运行）；
- compose 已把命名卷挂到 `/app/data`，重建容器数据仍在；
- 备份：把宿主机 Docker volume 中的 `wanfeng.db`（及 `-wal`、`-shm` 文件）复制一份，或 `docker cp wanfeng:/app/data ./backup-data`；
- 国内服务器 + 域名对公网提供 Web 服务可能需要 ICP 备案；没备案时用 IP + 端口自测可以，正式给朋友用请按平台/法规要求来。

> 本机 Docker Desktop 守护进程当前没启动，所以 **Dockerfile 还没有在这台机实际构建验证过**；本地 Node 生产构建（tsconfig + vite + tsc）与全部功能测试是通过的。若首次 `docker compose` 构建报错，把日志发我，我可以立刻一起修。

---

## 6. 更新、回滚与数据

- Railway 连接 GitHub 后，向 `main` 分支 push 即自动重新部署；旧的 deployment 可在页面里回滚；
- SQLite 存于 Volume `/app/data`，重新部署不会影响；但**不要**同时运行多个 replica 指向同一个 SQLite 文件（本项目按单实例设计）；
- 定期备份：Railway 的 Volume 不做整卷导出也可以下载备份文件；或定期用 `sqlite3 .backup` / 停止服务后复制 `wanfeng.db`。

---

## 7. 隐私、合规与小范围使用注意

- 这是「共享邀请码 + 昵称」的朋友小范围产品，不是对陌生人的公开社交通讯服务。邀请码只发给你信任的人；不要把它贴在公开社交平台；
- 涉及他人对话/心理猜测时，记得提醒用户：晚风给的是可能性和沟通练习，**不是读心术、不是诊断**；不要用这些内容去操控或监控任何人；
- 用户聊天内容与档案会发送给 DeepSeek 用于生成回复、并存在你部署的服务器 Volume 上（DeepSeek 的数据使用政策以其官网为准）；请告诉朋友不要输入真实全名、电话、住址等敏感信息；
- 你手上还有 `AI_DAILY_LIMIT` 这一层成本保护；共享邀请码扩散或异常调用时，请在 Railway 面板换邀请码/暂时停服务；
- 如上线后要面向不特定公众，请先补齐：真正账号系统、密码找回、隐私政策/用户协议、内容审核、防刷限流、投诉删除与备案等合规工作。现在这版**不适合**直接公开投放。
