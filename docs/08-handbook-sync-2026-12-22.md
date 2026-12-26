# 恋爱秘籍 · Supabase 更新同步记录（2026-12-22）

> **后续补记（2026-12-26）**：Supabase 恋爱秘籍随后继续增长到 **95 条**（19 短课 / 61 情境速查 / 8 案例 / 7 每日一练）；`docs/data/handbook-snapshot.json` 已用同步脚本重新导出为 95 条。本文保留 2026-12-22 当天的 69 条更新记录作为历史。

> 本次操作：把今天在 Supabase 更新的「恋爱秘籍」同步到 GitHub 仓库留档。
> 线上/本地 API 仍然**实时读取 Supabase**，所以正式网站已自动显示新内容，不需要重新构建代码。

## 更新前后

| 类型 | 更新前 | 更新后（2026-12-22） |
| --- | ---: | ---: |
| 分类 | 10 | **10（未变）** |
| 短课 | 16 | 16 |
| 情境速查卡 | 39 | **47（+8）** |
| 案例拆解 | 4 | 4 |
| 每日一练 | 2 | 2 |
| **合计** | 61 | **69（+8）** |

数据表：`love_guide_categories`（10 行）与 `love_guide_articles`（69 行），Supabase 项目 `lmedhudxlpmikjzudwlg`。

## 今天新增的 8 条（编号 62–69，均为情境速查卡）

| 编号 | 分类 | 标题 |
| ---: | --- | --- |
| 62 | 邀约与约会实战 | 第一次见面先短时聊天，再决定要不要吃饭 |
| 63 | 暧昧、关系推进与表白 | 表达欣赏和恋爱意向，不假装只想做朋友 |
| 64 | 恋爱心态、边界与自我成长 | 自查三种妨碍正常交流的行为：挑衅、惜字、过度解读 |
| 65 | 认识与破冰 | 认识新朋友：把抖音同城当作真实生活的展示渠道 |
| 66 | 邀约与约会实战 | 邀约被拒后，看对方有没有主动补充见面时间 |
| 67 | 好感判断与关系选择 | 不要把秒回当成好感证明 |
| 68 | 邀约与约会实战 | 共同拆盲盒：先聊喜欢的款式，让活动成为双向互动 |
| 69 | 恋爱心态、边界与自我成长 | 停止反复研究一条消息的隐藏意义，回到自然交流 |

> 识别方式：按 `original_number` 排序，更新前 61 条，更新后出现了编号 62–69。Supabase 的 `love_guide_articles` 表没有 `updated_at` 字段，因此本次没有判断既有 1–61 条正文是否被细改；以当前导出快照为准。

## GitHub 中同步了什么

1. **内容快照**：`docs/data/handbook-snapshot.json`（约 145 KB）
   - 从 Supabase 完整导出：10 个分类 + 69 篇文章（含 original_number、category_id、content_type、body_markdown、source_urls、source_markdown、source_revision 等字段）及 `syncedAt`、`counts`。
   - 不含任何 Supabase key / API key。
2. **可重复的同步脚本**：`scripts/sync-handbook-snapshot.mjs`
   - 运行：`node scripts/sync-handbook-snapshot.mjs`
   - 从 `.env` 或环境变量读取 `HANDBOOK_SUPABASE_KEY`，分页读取 `love_guide_categories` / `love_guide_articles`，重新生成快照。
   - 线上 API 不读取这份快照——它只是 GitHub 留档和离线备份。
3. **文档计数**：README 中的恋爱秘籍总数从 61 → 69，情境速查从 39 → 47（分类仍 10 个）。
4. **测试断言**：`scripts/smoke.mjs` 更新情境速查卡数量断言为 47；剩余短课 16 / 案例 4 / 每日一练 2 不变。
5. 本记录：`docs/08-handbook-sync-2026-12-22.md`。

## 验证方式

- Supabase 直接查询：分类 10、文章 69；按 content_type：短课 16 / 情境速查 47 / 案例 4 / 每日一练 2。
- 快照校验：`docs/data/handbook-snapshot.json` 的 counts 为 `{ categories: 10, articles: 69, byContentType: { 短课:16, 案例拆解:4, 情境速查卡:47, 每日一练:2 } }`，最后 3 条编号为 67、68、69。
- 线上 `/api/handbook` 来自同一个 Supabase 项目，内容在更新后自动生效；本仓库无需重新部署即可呈现新的 69 条。
- 本次未改变 `server/content/handbook.ts` 的读取逻辑、未改变 API 字段，也没有提交任何密钥/环境变量。

## 给以后更新者的提醒

- 如果只更新 Supabase 的内容，网站本身会立即生效（新请求实时读取）；但建议同时运行 `node scripts/sync-handbook-snapshot.mjs`，把快照与 README/测试计数一起提交到 GitHub。
- 如果新增的是新 content_type 或分类 id，需要确认 `server/content/handbook.ts` 的 `types` 映射和前端类型仍能识别；本次只是新增 8 条情境速查卡，不涉及新类型。
