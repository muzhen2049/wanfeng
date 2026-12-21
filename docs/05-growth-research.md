# 晚风 · 成长知识库调研报告

> 历史版本（2026-12-21 更新）：成长知识库现已接入 Supabase 的 209 篇实操文章；下面是早期对本地观点库的调研记录，保留供追溯。当前接入说明见 [07-supabase-growth.md](07-supabase-growth.md)。

> 调研日期：2026-12-17（东八区）
> 调研目标：为晚风「成长知识库（经价值观审核的观点库）」提供可靠的来源、内容框架与边界判断。
> 配套页面：站内 `/growth`（观点库、深度文章、灵感来源、审核标准）。
> 版本说明：本报告完成于 v1 阶段；同日晚些时候用户反馈「不要 30 天计划、要大型文字观点库、大类下要有清晰小类」。v2 已移除全部 30 天计划内容并重构为 5 大类/41 小类/164 条经审核观点。下面关于来源的调研证据仍然有效；涉及旧计划的内容已在本报告中标明为不再实施，v2 详情见 [06-claim-bank.md](06-claim-bank.md)。

## 1. 我们想回答的问题

不是「有哪些追女生的话术」，而是：

1. 一个普通男生，想从**外在形象**到**内在修养**发生真实改变，可以从哪些成熟的创作者、网站和内容形式里学习？
2. 哪些方法可以拆成**可执行的日常小行动**，而不是只让人焦虑或模仿别人？
3. 怎样把「喜欢一个人」转化为自我成长的动力，同时坚持**尊重、真诚、边界**——即使最终没有在一起，成长也属于他自己？
4. 哪些内容只能当「方向/灵感」，哪些需要交叉核对（尤其是医学、心理、版权）？

为避免把零散话术拼成「速成课」，v2 把研究结果整理为 **5 个朴素大类 + 41 个清晰小类 + 164 条经审核观点**：

| 大类 | 对应问题 | 直接借鉴 |
| --- | --- | --- |
| 外在形象 | 我如何看起来更干净、更精神、更像自己？ | Robin James、Alex Costa、Teachingmensfashion、国内素人改造、RMRS 等 |
| 审美与生活 | 我能不能把日子过好、有审美、有内容可分享？ | School of Life、Smarthistory、意公子、戴建业、Art of Manliness |
| 社交与表达 | 我能不能说得出、接得住、讲好自己的故事？ | Charisma on Command、Gottman、Art of Manliness |
| 情感与心理 | 我能不能懂自己的情绪与关系模式，会修复、会面对拒绝？ | Mark Manson、Gottman、School of Life、KnowYourself、简单心理 |
| 自我与成长 | 我有没有边界、自我价值与长期方向？ | Mark Manson、School of Life、KnowYourself、Art of Manliness |

每个大类下都有具体小类：例如「审美与生活」下是 摄影、绘画与艺术、诗词、文学与阅读、音乐、电影、美食与做饭、居住与空间、旅行、日常仪式；「外在形象」下是 发型、护肤、仪容卫生、穿搭与衣橱、体态与神态、气味与配饰。

## 2. 调研方法与工具（agent-reach）

- 先运行 `agent-reach doctor --json`：可用通道包括 YouTube（yt-dlp）、B站搜索/页面抓取、RSS、任意网页（Jina Reader）。
- **Jina Reader 在本机网络出现 SSL/连接重置**；按 skill 的重试链退回：用 `web_fetch` 读取关键长文，用 Node 直接抓取官网（仅取标题、摘要、正文结构）与 Bilibili 视频页。
- **YouTube**：用 yt-dlp 读取视频标题、时长、上传日期、播放量、说明与章节。没有逐字转录整段视频，也没有搬运任何字幕/画面。
- **B站**：直接读取公开视频页，获取标题、UP主、简介与页面显示的公开数据（播放/点赞/收藏）。
- **网站**：直接抓取或通过搜索索引交叉核验；对返回 403 / 需安全验证的站点，在来源目录中明确标注「部分核验」，不编造未读到的内容。
- **没有做的事**：没有自动化批量注册/登录、没有抓取付费/私域内容、没有复制第三方原文或图片去重发。

## 3. 优先对象的核验结果与关键发现

### S 级 1 · Robin James（Man For Himself）

- 官网 `manforhimself.com` 可访问，站点定位为男性仪容、护肤、香氛与生活方式。
- **Re-Styled** 三集视频均通过 yt-dlp 真实核验：
  - Ep.1《…Fashion, Hair, Skincare, Fragrance | Ep. 1》42:51，2021-12-06，Robin James，约 6.36 万播放；主角 **Jonny，39 岁**，来自切斯特，原籍北爱尔兰；章节含 his struggles / hair / skincare / fragrance / style / reveal。
  - Ep.2《…Menswear, Hair, Skincare, Fragrance | Ep. 2》57:17，2022-01-31，约 4.58 万播放；主角 **Max，35 岁**，赫特福德郡的媒体策划；章节含 haircut / fragrance / skincare / style。
  - Ep.3《…Ep. 3》23:29，2022-04-24，约 2.51 万播放；主角 **Brandan，24 岁**，来自特伦特河畔斯托克的药剂师；章节含 haircut / skincare / style / fragrance。
- 三集说明都强调：**「不是关于潮流或一刀切，而是找到适合个人的风格与仪容 routine。」**
- 说明里有品牌合作/商品购买链接；我们在内容中提醒「产品不等于适合你，商业合作要过滤；皮肤/脱发问题咨询医生」。

**转为晚风内容**：`g-image-foundation`、`g-image-hair-skin`、`g-image-wardrobe` 与 `g-case-restyled`（六步案例法：原始状态→问题分析→方案→实践→对比→长期维持）。

### S 级 2 · Mark Manson

- `Models` 官网页面可访问。核心主张：吸引力不靠 tricks/tactics/games，而是建立在**诚实、自我发展与真实连接**上（原文：based not on tricks…but on self-development；without faking, lying, emulating others）。
- 文章《Would You Date Yourself?》：核心观点是「唯一真正有用的恋爱建议是自我提升」；让读者反省自己对伴侣的期待是否与对自己的期待一致。
- 文章《You're Solving the Wrong Problem》：作者自述 20 多岁时每段恋爱只维持两个月；原以为该谈前任，咨询头两个月却谈父母；逐渐看到自己在关系亲近时偷偷抽离、在 6–8 周左右挑错；反思了童年/安全感的旧模式。文章是个人叙述，不是研究论文。
- **转为晚风内容**：`g-emotion-patterns`、`g-case-manson`、`g-self-worth`；强调「不是给父母或自己定罪」，严重困扰应寻求专业帮助。

### S 级 3 · The Art of Manliness

- 官网与《Heading Out on Your Own: 31 Life Skills in 31 Days — Series Wrap-Up》可访问（页面更新日期 2026-11-26）。
- 该系列用 31 篇短课教刚离家的年轻男性独立生活：自立的 mentality、洗衣、开立/管理账户、仪容卫生、每周计划、面试、整理床铺、室友、网络声誉、领带、信用、换轮胎、社交、清洁、理财、礼仪、租房、厨房基础、小聊、熨衬衫、运动、压力管理……
- 作者在回顾里说真正的功课是实践，「不要怕犯错，但要从中学习」。
- 站点部分链接带 affiliate；语气偏传统「manliness」，取其生活技能与责任感，不照搬性别刻板印象。

**转为晚风内容**：`g-case-aom`、`g-taste-life`，以及观点库中「自我与成长」「美食与做饭」「居住与空间」等小类的观点。我们只列了部分例子，没有复制 31 篇原文。

### S 级 4 · The School of Life

- 官网对自动抓取返回 403；通过搜索索引确认官网文章主题与标题，包括《The Importance of Expressing Our Needs》《Two Emotional Skills That Save Relationships》《When to Get Out of a Relationship》。
- 文章主旨：爱需要把感受和需要「在还来得及的时候、温和而清楚地」说出来；倾听与表达都是可学习的情感技能；有时要判断何时离开。
- 定位：把哲学、心理学与艺术带入日常生活的教育平台。

**转为晚风内容**：`g-taste-art`、`g-emotion-repair`、`g-self-boundaries` 中的「表达需要/倾听」；来源状态标注为「部分核验（403）」并附官方链接。

### S 级 5 · The Gottman Institute

- 文章《How to Create Healthy Relationship Habits》（2026-12-17 可访问）：
  - 以「他每天早上为她煮咖啡」等日常小事说明：要留意并回应伴侣的日常付出与**连接邀请（bid for connection）**；
  - 把回应连接邀请称为他们的「number one relationship hack」；
  - 持续更新**Love Map**（对伴侣内心世界的了解）；学会不批评地提出需要；在日常中积累友谊；
  - 文章提醒这些习惯可以学习和练习。
- 我们按自己的话整理成可执行动作，没有复制原文段落。

**转为晚风内容**：`g-expression-connect`、`g-emotion-repair`、`g-self-boundaries`；「回应连接邀请」「先听感受再给建议」「具体道歉」。

### A 级及国内创作者

| 对象 | 本轮核验事实 | 我们借鉴的 |
| --- | --- | --- |
| Alex Costa | YouTube 频道可读；近作标题如《The Only 10 Winter Pieces You Need》《The New Era of 'Never Going Bald' Has Just Begun》等 | 基础单品、护发、个人状态是长期项目；不按链接盲买 |
| Teachingmensfashion | 用户给出的 `@Teachingmensfashion/videos` 抓取为 404；经搜索确认官方频道仍活跃（canonical channel `UChNN7VBxPTiNrqjUaQd9bxA`），近期内容覆盖习惯、健身、心态、造型 | 把形象理解为长期生活方式 |
| Charisma on Command | 官网 200；YouTube 频道可读；近期作品含《What Shadow Work Really Is…》《This Belief Makes You Immune To Disrespect》等 | 对话拆解、表达练习；警惕「读心」式解读 |
| 落落的穿搭笔记 | B站《爆改男粉丝（第一期）》可访问：播放 1,053,893、点赞 78,149、收藏 17,614（2026-12-17 页面显示） | 真人改造流程、前后对比思路 |
| 痴五安chammy | B站《用人话讲穿搭！50+普通男生如何逆袭潮男！》可访问：播放约 5.18 万 | 小个子/普通身材的日常穿搭 |
| 发型师诺曼 | B站《M字秃选对发型很重要 男生造型教学》可访问：播放约 9.83 万、收藏 1,696 | 发型与发际线修饰；提醒脱发看医生 |
| 小松仔ei | B站《普通男生如何变帅？给哥28天教你爆改！》可访问：播放约 1.37 万；作者简介提到油痘肌/增肌中 | 长期记录自己、可执行的小步改变 |
| 吴废话变帅 | B站《男生变帅教程 男生出去玩怎么收拾自己？》可访问：播放约 3.32 万；简介含 1 对 1 指导 | 出门前的整理，警惕付费推销 |
| 上进的Snoopy | 多个第三方文章/搜索摘要提到其「男生变帅」内容；本轮**没有可靠官方直链**，来源目录标注「待人工核验」 | 作为线索保留，不引用其具体方法 |
| 意公子 | YouTube 频道 `@eyart-yigongzi` 可读；搜索资料显示其专注中国传统艺术、苏轼、庄子等；B站也有频道内容 | 用古人的处境连接今天的生活 |
| 戴建业 | B站《戴建业高能诗词课》课程页可访问 | 诗词普及、从诗人处境理解作品 |
| Smarthistory | 官网 403；搜索索引显示其为免费艺术史平台，「800+ 贡献者、全球访问量领先的艺术史资源」；Getty 等博物馆参与 | 用可靠免费内容学习看画，不制造审美门槛 |
| 丁香医生 | dxy.com 可访问，但其首页是企业门户；护肤内容需要在内站/公众号核对 | 护肤/健康要循证；痘痘/脱发看皮肤科 |
| Real Men Real Style | 官网 200，站点标题含 styling/grooming/lifestyle/career；以「Science of Style」为口号 | 身形适配、场合、系统性打理 |
| Gentleman's Gazette | 官网返回安全验证（403）；站点定位经典男装/礼仪 | 仅作方向记录；不当内容来源 |
| Gentleman's Journal | 官网 200；男性品质生活杂志 | 生活审美灵感，不把奢华当标准 |
| GQ | 官网 200 | 了解潮流与文化，不追着焦虑走 |
| 简单心理 | 官网 200；一站式心理健康服务平台 | 将「求助」正常化；仅作平台指引，不作诊断 |
| KnowYourself | 官网直连失败；搜索索引可见其官方公众号文章主题（亲密关系中的主体性、边界等） | 关系中的「不失去自己」；不作诊断 |

## 4. 调研后我们没有采用的常见套路

- **「变帅=被爱」的承诺**：我们写成「成为更好的自己」，而不是「变强才能配得上她」。
- **PUA/操控式肢体语言**：不采用「压低声线掌控对方」「故意冷落/吃醋测验」等；把肢体语言当线索，不是读心证据。
- **成分不明/医疗化护肤**：只做保守基础护肤建议；疾病问题建议皮肤科。
- **照搬素人前后对比**：案例只做结构拆解，不把灯光/拍摄/单次造型效果当成普遍保证。
- **拼凑未核实的观点**：视频只读了标题/说明/章节；未把没看到的内容写成事实；来源目录标注核验状态。

## 5. 从调研到产品的映射

| 调研结论 | v2 产品落地 |
| --- | --- |
| 形象改变要「先理解人、再定方案」，可持续 | 「外在形象」24 条：发型、护肤、仪容、穿搭、体态、气味；每条是一句可独立记住的观点 |
| 审美与生活让普通人更有内容、更松弛 | 「审美与生活」40 条：摄影、诗词、艺术、电影、做饭、空间、旅行、日常仪式等 10 个小类 |
| 表达是技能，能拆成可练的动作 | 「社交与表达」32 条：开场、接话、讲故事、幽默、倾听、非语言表达、邀约、冲突沟通 |
| 关系问题常与自我模式有关；修复需要学习 | 「情感与心理」36 条：情绪、依恋模式、自我价值、边界、修复、拒绝、共情、求助 |
| 自我成长要落到生活 | 「自我与成长」32 条：习惯、时间、生活技能、健康、理财、思考、责任、独立 |
| S 级对象有真实改造/成长案例 | 3 篇「案例观察」：Re-Styled、Mark Manson 的咨询故事、AoM 31 天生活技能 |
| 不能只有干货，还要知道「向谁学、去哪看」 | 「灵感来源」目录：24 条，含 S/A/B、核验状态、可借鉴点、官方链接/提醒 |
| 观点要经得起价值观审核 | 8 条审核标准 + 8 个被拒示例；164/164 条观点标 `approved`、审核版本 `2026-12-17-v1` |
| 需要把成长注入军师 | 164 条观点 + 17 篇长文都加入 `knowledge.ts` 检索索引；军师 system prompt 增补「照顾自己/边界/长期成长」提示 |

**v2 最终产出**：5 个大类、41 个清晰小类、164 条经价值观审核的观点、17 篇原创长文（14 方法 + 3 案例观察）、24 个调研来源、8 条审核规则 + 8 个被拒示例。**30 天计划已按用户要求移除**。

## 6. 版权与使用边界

- 本知识库所有正文为**晚风原创整理**；来源目录只放摘要与官方链接；**未复制**第三方文章原文、视频/图片/字幕。
- 引用第三方观点时以「转述 + 链接出处」为主；如后续要加入原文摘录、截图、视频片段或做商业使用，请先核对原站条款并取得授权。
- 部分视频说明本身包含品牌合作/推广；我们在来源卡片写了「使用提醒」。
- 医学/心理边界：不诊断、不替代治疗；严重困扰建议专业帮助；紧急情况提示 110 / 120。

## 7. 本轮未覆盖与后续

- 未逐帧观看视频/未转录全部字幕；三集 Re-Styled 的内容判断基于官方说明与章节。后续可以人工看片并更新案例细节。
- The School of Life、Smarthistory、Gentleman's Gazette 官网直连 403；KnowYourself 官网连接失败；上进的Snoopy 无官方直链——已在来源目录标注「部分核验 / 待人工核验」，需人工打开核对。
- Teachingmensfashion 的旧 `@Teachingmensfashion/videos` 链接 404，目前用渠道搜索确认的 canonical 频道链接。
- 未覆盖全部 31 项 AoM 生活技能原文，仅做结构性引用；未对每个 B 站视频做逐条内容核验。
- 未做「用户上传自己照片 → AI 给出形象建议」这类功能（涉及隐私、医疗/审貌风险，暂不纳入）。

## 8. 主要参考链接（可点击核对）

- Robin James — <https://manforhimself.com/>；Re-Styled Ep.1 <https://www.youtube.com/watch?v=Y6JJMDfgdzU>；Ep.2 <https://www.youtube.com/watch?v=2U1F6EmWj4Q>；Ep.3 <https://www.youtube.com/watch?v=pscw94h7f4A>；报名页 <https://manforhimself.com/apply-to-be-re-styled/>
- Mark Manson — <https://markmanson.net/books/models>；<https://markmanson.net/breakthrough/061-would-you-date-yourself>；<https://markmanson.net/breakthrough/189-therapy>
- The Art of Manliness — <https://www.artofmanliness.com/skills/heading-out-on-your-own-31-life-skills-in-31-days-series-wrap-up/>
- The School of Life — <https://www.theschooloflife.com/>；<https://www.theschooloflife.com/article/the-importance-of-expressing-our-needs/>
- Gottman Institute — <https://www.gottman.com/blog/healthy-relationship-habits/>
- Charisma on Command — <https://www.charismaoncommand.com/>；<https://www.youtube.com/@Charismaoncommand>
- Alex Costa — <https://www.youtube.com/@AlexCosta>
- Teachingmensfashion — <https://www.youtube.com/channel/UChNN7VBxPTiNrqjUaQd9bxA>
- 落落 — <https://www.bilibili.com/video/BV1GLAUzEEhR/>
- 痴五安 — <https://www.bilibili.com/video/BV162ud6DEyF/>
- 发型师诺曼 — <https://www.bilibili.com/video/BV1bYrQYqE8B/>
- 小松仔ei — <https://www.bilibili.com/video/BV1tf421z7ow/>
- 吴废话变帅 — <https://www.bilibili.com/video/BV1iVyABjEDz/>
- 意公子 — <https://www.youtube.com/@eyart-yigongzi>
- 戴建业 — <https://www.bilibili.com/cheese/play/ep2708>
- Smarthistory — <https://smarthistory.org/>
- 丁香医生 — <https://dxy.com/>
- Real Men Real Style — <https://www.realmenrealstyle.com/>
- Gentleman's Gazette — <https://www.gentlemansgazette.com/>
- Gentleman's Journal — <https://www.thegentlemansjournal.com/>
- GQ — <https://www.gq.com/>
- 简单心理 — <https://www.jiandanxinli.com/>
- KnowYourself — <https://www.knowyourself.cc/>
