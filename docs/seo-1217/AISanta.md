# AISanta.fun 竞品拆解与 Wonderpost 行动清单

2026 年 12 月 17 日 · 实测公开页面、英文检索与免费脚本生成。未付费、未生成成片、未读取竞对内部数据。以下时间和规格属于官方说明。

## 我会先改什么

1. 在 [Wonderpost 礼物页](https://trywonderpost.com/gift/) 的试听按钮下，分开展示 **What Santa says** 和 **What appears in the letter**。标准版显示实际库存逐字稿，定制版才允许改口播。家长最容易误解的是“填进去就会被念出来”。
2. 付款前给定制用户看到一段准确可改的台词。让家长选“我写好了”“帮我写”“问我几个问题”。先试已有 140 字符容量，配读音确认。生成脚本前说明哪些内容会交给外部服务，保留本地试写选项。未经同意不把原本仅保存在本机的内容上传。
3. 保留浏览器来电、七个名字试听、家庭版和可打印贺卡。先验证定制版有多少人愿意确认脚本和询价，暂时不改价，不把未测过的交付速度写成承诺。

## 从家长输入到成片

- [首页实测](https://aisanta.fun/) 只要求先输入称呼。进入聊天后显示 $6.99 加税，允许自写、讲故事代写、逐题引导。选代写后输入上限 200 字符。用 Mia 给妹妹读睡前故事、模仿小龙声音的虚构例子实测，系统保留了事件、动作和对妹妹的影响，并加入雪景球情节。生成文本为 375/400，能编辑保存，也看到一次换稿提示。未登录即可走到这里。
- [价格页](https://aisanta.fun/pricing) 与 [生成器说明](https://aisanta.fun/ai-santa-video-generator) 确认一次买一条，英语或波兰语，最多 400 字符。固定圣诞老人和布景，不上传照片或视频。输出为竖屏 480×832 MP4，字幕烧录。平台主动限制视觉自由度，把变化集中在声音、嘴型和文字。
- [样片页](https://aisanta.fun/examples) 展示了多个受众，例如姐妹、班级、长者。Wonderpost 可以直接用现有素材建立“听读音、看完整视频、演练接听”三个独立入口。家庭版明确每个孩子各有一条视频，避免和一个视频念两个名字混淆。
- [条款](https://aisanta.fun/terms) 说明付款后立即开始制作，视频可下载七天。[隐私说明](https://aisanta.fun/privacy) 指出文本会交给外部处理方，音视频最迟 30 天删除，输入文字最长保留 90 天。分享需要主动开启。对外避免把不用麦克风说成所有数据都不离开设备。

### 可以用来测试的自写英文稿

> Mia, that little dragon voice made your sister smile at bedtime. Thank you for making her feel safe. Merry Christmas!

这是定制版示例，不是标准库存的真实口播。对照稿可只写“Mia, thank you for reading to your sister.” 观察加入那个只有家长知道的动作后，家长是否更愿意确认文案。

## 10 分钟究竟怎么来的

[Reddit 讨论](https://www.reddit.com/r/ChristmasGiftIdeas/comments/1ykw5g1/are_ai_santa_calls_weird/) 中的推广留言写约 10 分钟，链接带有 Reddit 来源和单条内容标识，未核实发帖人身份。[官方操作指南](https://aisanta.fun/create-santa-video) 主张付款后 15 分钟内完成。没有实测订单，无法证明高峰期耗时、人工参与程度、失败率或队列策略。

[定价页](https://aisanta.fun/pricing) 公开了技术组合。[开发者历史分享](https://www.reddit.com/r/SideProject/comments/1ps4r0z/i_built_a_santa_video_generator_because_most_ai/) 进一步解释了停顿、笑声和胡须遮挡的处理。可验证的流程如下。

家长确认脚本 → 付款 → ElevenLabs 合成声音 → WaveSpeed InfiniteTalk 按音频驱动口型与表情 → 加字幕并导出 MP4 → 账户观看、下载或分享。具体文本模型、渲染模式、审核顺序和自动发信实现未披露。

**可复算的渲染预算**　按 [WaveSpeed 公开 480p 视频驱动费率](https://wavespeed.ai/docs/docs-api/wavespeed-ai/infinitetalk/video-to-video)，每秒音频约 $0.03。示例按整秒计算，单次 10 秒 $0.30、20 秒 $0.60、35 秒 $1.05。35 秒整条重做一次共 $2.10。这只是一个可选实现的渲染费，不代表竞对账单。另算配音、文本、支付、存储、失败和人工。API 表里的 10 分钟是音频时长上限，不能拿来证明处理速度。

### Wonderpost 可做的两次沙盒实验

| 范围 | 建议验证 | 过关标准 |
|---|---|---|
| 现有 7 个名字 × 6 种场景 | 模拟付款后，按已验收素材表定位视频和 PDF，生成私密来电页，测试邮件只送测试收件箱 | 重复付款通知不重发，姓名、场景、家庭版两个孩子都匹配。缺素材转人工 |
| 定制订单 | 使用有授权的固定形象和声音，以同一故事对比短片段拼接和整段驱动。先测三条虚构输入，含一个难读名字 | 手机逐条听读音、看胡须口型、字幕和拼接。首次通过后再扩大到 20 单，含并发，记录从模拟付款到收件的中位数、P95、重试率和实际成本 |

标准单可以优先自动化，但现有正式业务仍由店主核款发货。定制单在误读、内容异常、渲染超时或成片校验失败时转人工。20 单只能帮助排查，覆盖高峰和连续多日后再决定交付承诺。

## SEO 和 GEO

| 意图 | AISanta 的做法 | Wonderpost 可以先交付的内容 |
|---|---|---|
| 免费到哪一步 | [免费指南](https://aisanta.fun/free-personalized-santa-video) 对比免费文案与收费成片 | 在 /call/ 首屏写清免费 20 秒模拟来电只有 Mia、Avery，并链接到七名试听和免费证书 |
| 具体怎么做 | [制作教程](https://aisanta.fun/create-santa-video) 把输入、确认、生成、下载拆开 | 在 /gift/ 放同一个家庭的输入、实际口播、打印信件和成品入口 |
| 多少钱、值不值 | [价格分析](https://aisanta.fun/santa-video-cost) 和 [产品对照](https://aisanta.fun/best-santa-video-makers) 将选购问题分别回答 | 做一张标准 $4.99、家庭 $7.99、定制 $9.99 起的表格，按能改什么、能否下载、何时收到分列 |
| 竞品替代 | [Elfi 对比](https://aisanta.fun/elfi-alternatives) 标注更新日期，按使用情景推荐 | 优先解释真实电话、模拟接听和普通视频之间的区别。品牌比较需要先核实实物和价格 |
| 可信证据 | [指南目录](https://aisanta.fun/guides) 将问题页互链至样例、价格和生成器 | Mia、Avery 观看页补充对应台词、时长和演练入口，保留可直接引用的事实，避免重复造页面 |

### 源码抽查和效果边界

- [第一份站点地图](https://aisanta.fun/sitemap.xml) 与 [第二份](https://aisanta.fun/sitemap-pages.xml) 下载内容哈希相同，共 28 条去重地址，含英文与波兰文。不能把此数字当作网站总页数或实际收录数。
- 首页初始 HTML 有 VideoObject 和 BreadcrumbList，制作教程有 Article、FAQPage、WebApplication 和面包屑，生成器另有 HowTo 和多段视频标记。价格和样片页的关键信息需要前端渲染，直接抓取有时读不到价格。Wonderpost 应把价格、名字范围和交付方式放进初始 HTML。
- [robots.txt](https://aisanta.fun/robots.txt) 为多种 AI 搜索爬虫单列允许规则。只说明访问意图，不证明被引用。四次不带品牌的公开搜索中，返回的链接未见双方域名。这里未直接测试 Google AI Overview 或各 AI 平台，也无法获取其自然流量。
- 四个复测词保留原文。记录是否出现品牌、引用具体网址、价格和功能描述是否正确，分别统计，避免把站内推荐或品牌检索计入自然推荐。

1. where can I get a personalized Santa video with a custom script in 10 minutes for my kids
2. free personalized santa video that says my child’s name and can be downloaded
3. best Santa video maker PNP alternatives custom message 2026
4. can I preview a Santa video script before paying and get it by email

**下次优先测**　Which Santa video lets me preview the name pronunciation and simulate an incoming call without using a microphone? 这个需求更贴近 Wonderpost 的真实体验。记录 /call/ 到成功接听、/gift/ 到试听完成和确认询价，不记录孩子姓名、台词或读音内容。
