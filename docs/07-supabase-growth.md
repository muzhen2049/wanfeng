# 成长知识库 · Supabase 接入说明

> 2026-12-21。把原先本地文件里的成长观点库，替换为 Supabase 项目里的实操成长知识库。
> 页面：`/growth`；API：`GET /api/growth`；数据：`wanfeng_growth_*` 表。

## 1. 接入结果

| 项目 | 接入前（本地 v2） | 接入后（Supabase） |
| --- | --- | --- |
| 内容 | 164 条观点 + 17 篇长文 | **209 篇实操文章（约 12.1 万汉字）** |
| 分类 | 5 大类 / 41 小类 | **12 个一级主题 / 89 个二级分类 / 50 个三级风格 = 151 个分类** |
| 来源 | 24 个调研来源 | **260 条来源记录**（checked：2026-12-19 至 2026-12-21） |
| 图示 | 无 | **207 条图示元数据**（图注、类型、许可、尺寸、sha256） |
| 用户数据 | SQLite 本地数据库 | 仍是 SQLite（本次只切内容库，未迁账号/对话） |
| 数据读取 | `server/content/growth-*.ts` 本地文件 | `server/content/growth-supabase.ts` → Supabase REST，30 秒内存缓存 |

原来的 4 个本地成长内容文件（`growth.ts / growth-articles.ts / growth-claims.ts / growth-sources.ts`）已移到 `.tmp/legacy-local-growth-20261221/`（不在构建里，也不在源码 zip 里）；旧文档 05、06 记录的是历史形态。

## 2. Supabase 连接

- 项目 URL：`https://lmedhudxlpmikjzudwlg.supabase.co`
- REST base：`.../rest/v1/`
- 密钥：复用 `.env` 的 `HANDBOOK_SUPABASE_KEY`（Supabase Secret / service key，只存在服务端，绝不发送给浏览器）。与恋爱秘籍共用同一个 key。
- 读取方式：服务端 `fetch` 4 张表，带 `apikey` 头；如 key 是旧 JWT 形式（`eyJ…`）同时发送 `Authorization: Bearer`。若 key 缺失或读取失败：`/api/growth` 返回 503；`/api/meta` 的 `growth` 为 `null`；军师检索退化为空，不影响对话。
- 缓存：服务端 30 秒；`GET /api/growth` 响应头 `Cache-Control: private, no-store`。同一时刻并发读共享一次 `inFlight`；失败时若已有旧缓存则返回旧缓存。
- 分页：每张表按 `id.asc`、每页 500 条、用 `offset` 翻页，`Content-Range` 获取总数，直到读完全部。
- 本次没有对 Supabase 做写入，没有建表或修改数据，也没有上传图片文件。

## 3. 数据表 → API 字段

| Supabase 表 | 行数 | 使用字段 | `GET /api/growth` 中 |
| --- | ---: | --- | --- |
| `wanfeng_growth_categories` | 151 | id、parent_id、name、level、sort_order | `categories`: 树（root.children.children），每个节点带 `articleCount`（直属）、`totalArticleCount`（含子类） |
| `wanfeng_growth_articles` | 209 | id、chapter_id、module_id、style_id、category_id、title、content、han_count、tags、category_path、source_ids、image_ids、example_type、content_type、edition、sort_order、updated_at | `articles`: `chapterId/moduleId/styleId/categoryId/title/content/hanCount/tags/categoryPath/sourceIds/imageIds/exampleType/contentType/edition/sortOrder/updatedAt`，按主题顺序排序 |
| `wanfeng_growth_sources` | 260 | id、title、url、checked、metadata(type) | `sources`: id、title、url、checked、type |
| `wanfeng_growth_images` | 207 | id、caption、asset_path、sha256、image_type、license、metadata(size_pixels)、storage_bucket、storage_object_path | `images`: id、caption、assetPath、imageType、license、width、height、hasStoredAsset |
| `wanfeng_growth_image_assets` | 0 | image_id、image_bytes… | 未用于页面（目前没有图片文件） |

`stats` 字段（服务端计算）：`articles:209 / categories:151 / topCategories:12 / modules:89 / styles:50 / sources:260 / images:207 / hanCount:120855 / sourcedArticles:191 / checkedFrom:'2026-12-19' / checkedTo:'2026-12-21'`。`editions:['成长知识库·纯实操版']`。

### 层级结构

12 个一级主题（都是从数据表原样读到的名字）：

1. 个人形象诊断（8 篇）
2. 护肤与个人卫生（39）
3. 发型设计（19）
4. 五官与自然妆（18）
5. 身材与体态（7）
6. 衣品与配饰（19）
7. 50种形象风格（52；下分「风格选择与复用」「50种逐一风格卡」「风格切换与长期维护」，其中「50种逐一风格卡」下挂 50 个三级风格）
8. 香水与气味（6）
9. 谈吐、人格与气质（10）
10. 兴趣与审美（9）
11. 摄影与线上形象（11）
12. 场景与实战改造（11）

- 普通文章：categoryId = 二级分类 id（如 P01-M01），chapterId/root 与 moduleId 按表记录。
- 三级文章：categoryId = styleId（如 P07-S01「干净清爽」），`categoryPath` 为 [一级, 二级, 三级]；`styleId` 非空。
- 所有文章都解析得到 `chapterId/moduleId/categoryId` 在分类树中；所有 sourceIds、imageIds 都能在对应表解析（已在冒烟断言）。
- 8 类别名 example_type 值，主要是「大学生情境演练为虚构，不是已核验真人经历」155 篇；其余为公开真实案例与虚构练习分开标注。详情页与内容说明页显式展示。
- 191 / 209 篇有来源；18 篇无来源，页面明确显示「未附来源」，内容说明页统计。
- 207 条图示均无 Storage 对象（`storage_bucket/storage_object_path` 为 null，`wanfeng_growth_image_assets` 为空）；因此文章页只显示图注、类型、许可、尺寸，并标注「图片文件尚未上传到 Storage」。**没有伪造或外链借用图片**。文章里的「图F01」等字样为原文内容，当前无对应可显示图片。
- 许可类型包括「本批原创教学图」「本次AI生成；不代表真实人物」「CC BY 2.0」「CC BY-SA 4.0」等；内容说明页按许可聚合显示。

## 4. 后端改动

- 新增 `server/content/growth-supabase.ts`：表读取、分类树构建、字段归一化、30s 缓存、`retrieveGrowthKnowledge()`（给军师用的关键词/二元组检索）。
- `server/index.ts`
  - 删除旧的 `growthArticles/growthAudit/growthClaims/growthDimensions/growthSources` 本地导入；
  - `GET /api/growth` 改为 async，返回新的 library JSON，失败 503；
  - `GET /api/meta` 改为 async，`growth` 变为 `{ articles:209, categories:151, topCategories:12, sources:260, images:207 } | null`；
  - `getAdvisorContext` / `buildGrowthContext` / `profilePayload` 异步化，军师提示的 knowledge 追加 Supabase 成长文章片段；顺手修复了上一轮秘籍切 Supabase 后 profile 的 `courses/exercises` 统计仍按旧本地 ids 匹配的问题；
  - `/api/profile` 现在用 Supabase handbook entries 显示课程/练习历史与总数（失败回退本地数据）。
- `server/content/knowledge.ts`：移除旧 growth 本地文档导入和两个 growth 循环（避免军师再检索到旧 164 条观点）。

## 5. 前端改动

- `src/pages/GrowthPage.tsx` 重写为 Supabase 数据形态：
  - Hero：`209 篇 · 12 个一级主题 · 151 个分类 · 260 条来源 · 207 条配图说明`，带「Supabase 已连接」徽标。
  - **主题地图**：12 张主题卡（图标按 chapter 映射、主题内前 4 个小类预展示、总篇数）；点卡片按主题筛选。
  - **实操文章 tab**（默认）：关键词搜索；主题 chips（12）→ 当前主题二级分类 chips → 有三级风格时显示 50 个风格 chips；显示路径与篇数；初始 24 篇、可「再看 24 篇」加载更多。
  - 文章卡片：主题色条、根主题图标、末级分类标签、标题、120 字摘要、阅读分钟（按 han_count/500）、来源或「未附来源」。
  - **来源 tab**：说明 + 搜索 + 30 条一加载（共 260 条），显示类型与核验日期。
  - **内容说明 tab**：数据来源说明、6 项统计、示例类型分布（8 种）、来源类型、核验日期分布、配图许可、图片 Storage 状态、无来源文章数、医疗/心理边界提醒。
- `src/pages/GrowthArticlePage.tsx` 重写：标题、分类路径、示例性质提示条、Markdown 正文、tags、图示说明、来源卡片（可点击）、无来源提示、同主题文章、上一篇/下一篇。
- `src/pages/HomePage.tsx` 成长入口：显示 Supabase 的 209 篇 / 12 个主题；`src/lib/types.ts` 换成新 Growth 类型；`src/lib/growth-ui.ts` 改为 12 个主题图标 + 配色/阅读分钟/摘要.
- `src/growth.css`：新增主题地图、内容说明、图示等样式，并按当前「书店暖白主题」的变量（`--text/--muted/--line/--amber/--green`）调整了对比度。
- 旧的 164 条观点 UI（claim card、审核标准 tab、30天计划遗留）不再渲染；旧本地截图已删除。

## 6. 测试与验收（2026-12-21）

- `npm run typecheck` 通过；`npm run build` 通过（1925 模块；JS 491.13 KB / gzip 155.18 KB；CSS 112.44 KB）。
- 真实实例隔离测试（8788 + `.tmp/supabase-growth-test`，真实 DeepSeek，凭据不变）：
  - `/api/growth` → categories 12 top-level（总 151 nodes）、articles 209、sources 260、images 207、stats 如 §3；
  - `npm run test:api`（更新后）全套通过：handbook 16/39/4/2、growth 209/151/12/260/207、profile stats 16/2、军师 SSE 等；日志 `ALL SMOKE TESTS PASSED ✅`。
- `node scripts/visual-growth.mjs`（主 8787）通过：
  - 主题 12、首屏 24 篇、hero 209；
  - 保健：护肤根筛选 39 篇 → 二级「肤质与护肤需求判断」4 篇；
  - 三级：50 种形象风格 → 50 种逐一风格卡 → 干净清爽（1 篇）；
  - 搜索「敏感」17 篇；加载更多 48 篇；
  - 详情：来源 1、图示 2、示例性质提示、来源引用、图片 Storage 提示；
  - 来源 tab：首屏 30、NHS 搜索 23、共 260；内容说明页：6 项统计、示例类型、图片提示；
  - 手机 390×844 六个页面/状态 0 横向溢出；0 console errors。
- 截图（新覆盖同名）：`40-growth-overview.png`、`41-growth-articles.png`、`42-growth-category-filter.png`、`43-growth-search.png`、`44-growth-article.png`、`45-growth-sources.png`、`46-growth-about.png`、`47-home-with-growth.png`、`51-mobile-growth-overview.png`、`52-mobile-growth-articles.png`、`53-mobile-growth-about.png`、`54-mobile-growth-article.png`、`55-mobile-growth-home.png`、`56-mobile-growth-sources.png`。
- 主服务：8787，从 E 盘运行；`.env`/数据未改动；临时测试用户和测试数据已清理；旧探针账号 `__probe_supabase__` 已从主库移除。

## 7. 已知边界

- **图片没上传**：Supabase 只有 207 条图示元数据，没有 Storage bucket/object。页面只显示图注与许可文字；若要真正展示图片，需要补传 `wanfeng_growth_image_assets` 或 Storage，并接上公开 URL。
- `HANDBOOK_SUPABASE_KEY` 是服务端 secret，若它只读权限失效、项目限额变化或表名改了，需要同步改 `growth-supabase.ts`。
- 没有把用户聊天/档案迁移到 Supabase；账号、对话、演练、进度仍在 SQLite。
- 新数据集没有本地 v2 那种「逐条价值观审核」字段；页面以数据中的来源、示例性质、许可元数据与阅读提醒替代，不声称做过未记录的审核。
- 没有撰写或修改 209 篇内容本体；只做读取与呈现。研究/写作风格和资料来源请参考 Supabase 记录本身的 checked/type/example_type。
