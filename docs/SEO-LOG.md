# SEO 实验记录

## 12 月 20 日晚 · 24 个核心网址复查

Google 逐页收录由 4 页增到 20 页，Bing 仍为 1 页。Google 余下 4 页实时均可抓取。Google 近 7 天网页搜索 12 次展示、0 点击，另一个 24 小时窗口 4 次展示、0 点击。两次统计不相加。Ahrefs DR 0、外链 252、来源网站 252。

见[四语索引矩阵、视频与商品检查](SEARCH-1220.md)、[今日七家触达](OUTREACH-1220.md)和[12 月 21 日任务](NEXT-SHIFT.md)。以下日期更早的部署、收录和交付数据仅作历史参考。

## 12 月 18 日 15:23 · 正式发布更新

[六页发布保护、IndexNow、AI 来源和 GSC 机会说明](SEO-PROTECTED-PAGES.md)。当前生产 c683158c，代码 fe0e96c。私有后台已验证。IndexNow 首批六页返回 202。主页可见内容不变。接入自动交付时保留已付款归因，避免更改付款状态导致历史收入消失。

## 12 月 18 日 14:11 北京时间 · 收工复查

逐页使用 GSC URL 检查和 Bing Webmaster Tools 的 Bing Index，范围为 Sitemap 的六页。

| 页面 | Google | Bing |
|---|---|---|
| / | 已收录 | 已收录，提示标题过长 |
| /call/ | 已收录 | 已发现未抓取 |
| /nice-list-certificate/ | 已收录 | 已发现未抓取 |
| /watch/mia/ | 已收录 | 已发现未抓取 |
| /watch/avery/ | 已发现未收录 | 已发现未抓取 |
| /compare/santa-calls/ | 未知网址 | 已发现未抓取 |

- Bing Sitemap 成功，发现 6 页，收录 1 页。概览仍在处理，曝光和点击未知。后续复查五页抓取和首页已抓取版本的标题。
- GSC 收录 4 页，首页上次抓取显示 12 月 18 日 11:56:49。Web (text) 近 24 小时 1 次曝光、0 点击、平均位置 8，查询 fake santa call free online。近 7 天 3 次曝光、0 点击、平均位置 38.7。报表距更新约 3.5 小时。两种窗口不可相加，单次曝光不足以判断排名趋势。
- Ahrefs DR 0，GSC 外部链接报告 0。未取得新的 Ahrefs 外链明细。投稿、已发布、报告发现分别记录。
- 正式站 check-seo 和 check-watch 通过，含旧 /gift/ 跳转与样片视频标记。GEORank 按上表顺序为 78、57、60、57、57、67，与上午发布后相同，只衡量站内规则。
- Google AI Mode 英文美国参数、当前浏览器单次测试。What is Wonderpost Santa video? 本次正确描述模拟来电和信件，引用 https://trywonderpost.com/ ，上午曾混淆品牌。Where can I simulate a Santa video call for my kids in a browser without an app or camera? 回答正文未出现 Wonderpost。下次用相同问句复测，不能据此认定稳定推荐或归因给改版。
- [今晚优先验收 42 套素材并接入自动交付](NEXT-SHIFT.md) · [当日脱敏对话](https://github.com/wangqingyi98/holiday-video-notes/blob/main/2026-12-18.md)

## 12 月 18 日 10:45 · 六页优化已正式发布

[美国市场 19 问覆盖表、正式站复测和版本记录](geo-1218/coverage.md)。当前生产版本 75174d6f。下方只读诊断与原报告是发布前基线。后续复查抓取、曝光、品牌识别。外链交给 Cyrene，Reddit 暂停。

## 2026-12-18 10:21 北京时间 · Wonderpost 品牌与首页

发布前用 Chrome 无痕、Google 英语、gl=us、pws=0 单次抽查，非美国本地固定排名。Wonderpost Santa video 未见官网首屏结果，Google AI Mode 单问品牌时混淆其他服务，带 trywonderpost.com 时能解释产品和价格。免费无 App 视频来电、5 美元以内的个性化视频和免费证书等非品牌查询未见本站进入本次首页。未测 ChatGPT 或 Perplexity。

代码 8203212，Cloudflare Pages 预览 2e2821d8，生产 65c5191c（前版 b3ef9b8d）。从线上补齐 compare/santa-calls、分享图、内链及第六条 sitemap，去掉边缘邮箱混淆后恢复原始邮件链接。首页统一 title、H1、简介、分享信息和可见 FAQ。WebSite、WebPage 通过稳定 ID 连接 Organization、两个 Product 和 FAQPage。/gift、/gift/、/gift/index.html 精确 301 到 /，保留查询参数。保留 /gift/ 下全部播放器、样片和脚本。没有变更支付和交付代码。

本地 40 组布局、模拟结账、支付规则、证书与两段完整样片通过。预览与生产均通过 check-seo、check-watch 远程检查和 check-funnel。生产漏斗测试拦截事件，没有真实下单。临时 Wrangler 授权已注销。

GSC 网址检查显示首页已收录。发布后请求 https://trywonderpost.com/ 重新编入索引，得到 Indexing requested 和优先抓取队列回执。不要提交已重定向的旧地址。下次先看首页最近抓取时间是否晚于发布，再复查品牌词、旧摘要、AI Mode 带域名和不带域名的差异。队列回执不代表摘要已更新或获得推荐。


## 2026-12-18 10:00–10:01 北京时间 · Bing 首次提交

通过 Cloudflare 新增仅 DNS 的验证 CNAME，Bing 确认添加 https://trywonderpost.com/ 成功。没有授权导入其他 GSC 站点。线上 robots.txt 允许抓取并声明 [sitemap.xml](https://trywonderpost.com/sitemap.xml)。

- [Sitemaps](https://www.bing.com/webmasters/sitemaps?siteUrl=https://trywonderpost.com/) 已收到站点地图，复核时为 Processing，暂无解析结果。
- [URL Submission](https://www.bing.com/webmasters/submiturl?siteUrl=https://trywonderpost.com/) 返回成功，历史列表逐条匹配，今日提交 6，剩余 94。
- [URL Inspection](https://www.bing.com/webmasters/urlinspection?siteUrl=https://trywonderpost.com/) 逐页读取 Bing Index。以下 6 个 URL 访问均直接返回 HTTP 200，未见 HTML noindex。

| 页面 | Bing 状态 |
| --- | --- |
| [首页](https://trywonderpost.com/) | 已收录，可展示。报告提示 Title too long，待核对抓取版本 |
| [免费来电](https://trywonderpost.com/call/) | 已发现，未抓取 |
| [免费证书](https://trywonderpost.com/nice-list-certificate/) | 已发现，未抓取 |
| [Mia 样片](https://trywonderpost.com/watch/mia/) | 已发现，未抓取 |
| [Avery 样片](https://trywonderpost.com/watch/avery/) | 已发现，未抓取 |
| [来电对比](https://trywonderpost.com/compare/santa-calls/) | 已发现，未抓取 |

首页收录时间未知。后台提示新站报表可能需要 48 小时才有数据，不代表 48 小时内一定收录。后续先查解析、抓取和索引状态，再看曝光和点击。

## 2026-12-17 · 约 14:24 北京时间正式发布 cb237ce4

[正式站](https://trywonderpost.com/) · [手机预览](https://gift-preview-1217.trywonderpost.pages.dev/) · [转化计数与查询方法](FUNNEL-1217.md)。已上线证书与来电结束推荐、7 类汇总事件、16 组 FAQ。上版 7d307def。Cloudflare 临时登录已退出，支付和订单服务未改。

下一步看 production 的真实数据。预览模拟事件不能计入客户。首页、Mia、Avery 的 GSC 请求及 Sitemap 已提交，后续检查收录结果。Pinterest 的 [02](https://www.pinterest.com/pin/887772145328211827/)、[04](https://www.pinterest.com/pin/887772145328211833/)、[06](https://www.pinterest.com/pin/887772145328211837/) 已发布，不重复发。外链投稿及 X 由 Cyrene 负责。


## 2026-12-17 · 搜索与分享优化已发布并复测

[代码 0447a07](https://github.com/wangqingyi98/holiday-video/commit/0447a07800a7435e858d226c17864095e1072c31) 已于北京时间 12 月 17 日约 13:18 发布到 [正式首页](https://trywonderpost.com/#compare)。预览 c0da5f81 通过后发布生产版本 7d307def，上一版 3fb324aa。www 跳转至根域，版本为 20261217seo。仅发布 public，支付、私有交付和订单未改。临时 Wrangler 登录已退出。

预览和正式域名均通过 50 个文件检查、404、check-seo、check-watch 及 390px 手机视图测试。首页和 /gift/ 都能接听、播放、打开贺卡和显示家庭及定制选项。正式站 11 个 MP4 分段请求均返回 206。

- 首页和 /gift/ 保持同一规范网址。新增 #compare 免费与付费对比、可直接读取的七个名字和六个主题、家长隐私说明。价格为单人 $4.99、双人 $7.99、另行报价的定制 $9.99 起。仅前两项提供固定报价结构化数据。
- 五个规范页面分别有 1200 × 630 分享图，补全图标、分享标签、站点地图修改日期和 llms.txt。补充组织、产品、免费工具、问答、证书步骤和视频面包屑。保留视频原数据、Google 验证和邮箱防护。
- 通过 check.mjs、check-watch.mjs、check-seo.mjs。40 个布局、42 种标准组合、双样片播放、打印与家庭/定制流程通过。320px 关闭脚本后仍可读对比表。未触发真实订单。
- 上线后以实际发布时间为界，GSC 同时观察 / 和 /gift/ 合计曝光与点击，再分页面看 call santa、personalized santa video 和证书相关查询。记录 Google 所选规范页和视频索引。单独记录 AI 答案引用的 URL，不将 llms.txt 或元数据上线视为排名证据。


## 2026-12-17 · 新首页上线，后续需观察规范页合并

发布前 GSC 的证书网址检查显示已编入索引，旧地图最后读取日期仍为 12 月 16 日，发现 3 页。七天报告只覆盖到 12 月 14 日，3 次曝光均来自 /call/，0 点击，平均位置 38.7。最近 24 小时 0 展示。用户另确认引荐及邮件无新反馈。以上均早于首页替换。

正式版本 3fb324aa 已在根路径提供礼物制作页面。原 /gift/ 仍返回 200，规范地址改为 /。五条地图地址为首页、/call/、/nice-list-certificate/ 和两条 /watch/。两条视频已含日期时区修复，尚未复核发布后的 Google 状态。手机视口已在正式域名从 / 和 /gift/ 分别完成接听、视频播放到结束和打开信件，并核对 /#certificate 的去向。下一轮分开记录全站、合并后的根页与礼物页、独立来电和单个观看页，排除自测访问。

## 2026-12-17 凌晨 · 引流前的查询和正式发布

- GSC 的七天视图当时只显示到 12 月 14 日。3 次展示均来自 /call/，0 次点击，平均位置 38.7。可见查询 call santa、video call santa online free 各 1 次，剩余 1 次未显示查询。最近 24 小时视图 0 展示、0 点击。不能据此评价当晚改版。
- URL 检查确认 /call/、/gift/ 页面已收录。Google 在旧版 /call/ 找到 mia.mp4，但把它识别为辅助内容，视频未收录。保留互动来电，另为两条完整视频提供独立观看页。
- /nice-list-certificate/ 当时未被 Google 识别。已请求索引一次，GSC 确认进入优先抓取队列。旧地图在 GSC 中最后读取日期为 12 月 16 日，成功发现 3 页。此次正式域名的 [sitemap.xml](https://trywonderpost.com/sitemap.xml) 已核到 6 条。未反复提交地图或其他页面。
- 最新发布后用 GSC 的实时网址测试逐条核对 [Mia](https://trywonderpost.com/watch/mia/) 和 [Avery](https://trywonderpost.com/watch/avery/)。两次都显示可供 Google 使用、页面可被索引、发现视频、1 个有效视频项。实际索引视图当时仍为未收录。不要把实时检查与搜索引擎选取和展示混淆。
- 当前线上版本的两个视频都使用日期 2026-12-16。GSC 另列 2 项非关键提示，均指向 uploadDate 的时间与时区。首次正式部署 d69387c4 完成时间为 2026-12-16T15:47:27Z。补全时间并加测试的变更在 e01916a，尚未发布，详见[下一轮](NEXT.md)。
- 验证差异。项目常规 HTTP 核对和 Node 资源检查通过，默认 Python urllib 发起的额外检查返回 Cloudflare 1010，外部检索工具直接打开新网址也未获取正文。Google 实时抓取已实测可用，不能把单一客户端结果推广到所有搜索引擎。未改变访问控制。参见 [Cloudflare 1010](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-1xxx-errors/error-1010/)。

下一轮记录六页地图何时被 Google 重新读取、证书和两条观看页实际索引状态、视频索引、点击及新查询。先查数据覆盖日期。引荐访问单独记在[获客记录](TRAFFIC-1217.md)，问答和引用见 [GEO 复测](GEO-LOG.md)。

## 2026-12-14 · 首次观察

用户报告新域名首页与 /call/ 已收录。GSC 截图选择了全站、网络搜索、过去 24 小时，显示上次更新在 3.5 小时前。展示 0，点击 0，未见查询词。没有展示时点击率和平均位置记为无有效值。这个观察不能替代 /call/ 单页七天数据，也不能判断竞争强弱。

## 实验 01 · 固定样片与免费定制的区别

假设：明确写出固定样片，更能匹配想先看 Santa 叫名字的家长。想拿到自己孩子名字的可下载成片的人，目前无法在本站完成目标。先用 [竞品调查](NEXT.md) 检验这个判断。

拟议标题为 “Free Santa Video Samples: Watch Mia & Avery’s Greetings”。拟在播放按钮旁说明 “These are prerecorded samples. Entering a different name won’t change the video.” 尚未实施。

### 单页数据表

筛选 https://trywonderpost.com/call/ 的完整网址，搜索类型选网络。保留 GSC 显示的实际起止日期、更新状态和地区筛选。新站上线前的日期不算有效观察天数。

| 阶段 | 日期范围 | 地区 | 展示 | 点击 | CTR | 平均位置 | 查询词与观察 |
|---|---|---|---:|---:|---|---|---|
| 修改前 · 7 天 | 12 月 14 日查看，图示 12/12，起止待核 | 未见地区筛选 | 0 | 0 | 无有效值 | 无有效值 | 未见查询词 |
| 修改前 · 近 24 小时 | 12 月 13–14 日，按小时 | 未见地区筛选 | 1 | 0 | 0% | 30 | call santa |
| 修改后 | 尚未修改 | — | — | — | — | — | 待复测 |

没有权限写“未访问”，显示处理中写“处理中”，只有实际读到零才填 0。后续若获准修改，记录发布时间、文案和重新抓取时间，尽量比较等长且不重叠的完整区间。记录圣诞节临近或过后的需求变化，避免把全部涨跌归因于改标题。

## 2026-12-14 · 追加观察与判断

全站和单页的 7 天报告都显示 0 次展示、0 次点击。两张图都只见 12/12 一个日期点，尚未核对「天」明细。切换到单页近 24 小时后看到了上表的查询词，报告显示上次更新在 3.5 小时前。单页按本轮操作记作 /call/，截图中的筛选网址被截断，复查时确认。以上窗口有重叠，不能相加或据此计算增长。

起初考虑过页面用词、搜索量、用户翻页行为和 AI 是否推荐。检查时间范围后，能确认的只有这一次搜索展示。收录提供参与检索的机会，相近表达也可能匹配；单次位置 30 不能推断稳定排名、全市场需求或点击率好坏。AI 是否引用留给任务 6。后续观察同时记录时间、筛选条件和查询词，留意新站及圣诞季需求变化。

## 搜索结果观察 · call santa 与 call from santa

依据学习者两次截图，地区未确认，以下顺位只代表当时可见的自然网页结果。

- call santa 首条是 [FreeConferenceCall 热线](https://www.freeconferencecall.com/en/us/santa-hotline)。相关问题集中在号码和拨打方式。孩子可留言，家长可通过短信指引回听。会议付费升级存在，热线向订阅导流的效果未知。
- call from santa 前四条摘要强调个性化，热线排在第五，但在截图的 AI 概览开头被引用。无法据此判断外链或权威度的因果作用。
- 暂选 call from santa 作为模拟来电方向。家长设置延迟，孩子接听。仍需验证用户是否接受固定样片。下一条拆解 Santa Mail，重点比较实际能定制什么。

## call from santa · 第 2 条 Santa Mail

[电话商品页](https://santamail.com/product/call/)显示按次扣点，1、2、5、10 次分别为 3、4、5、9 美元。可以先买后设置，每通可单独定制。按首字母选姓名并试听，再选性别、表现和预设留言，留言可试听。填写接听号码并确认授权。页面称完成订单后很快来电，未见精确预约时刻。未购买或实测接听。

家长可以选择催睡、鼓励善待兄弟姐妹等情境。表单未见任意输入具体事件的选项。姓名与真实场景匹配能否带来专属感仍待验证。常用名预录是候选方案，竞品制作方式未知。

## call from santa · 第 3 条 Portable North Pole

- 学习者观察到姓名试听、生日、照片和近期亮点，生日输入报错，选择未知后显示不足一岁。仅为本次体验，受众年龄上限未知。跨节日、生日、返校等场景可供同一家庭反复使用，留存效果待证。
- [制作说明](https://www.portablenorthpole.com/en/about)描述真人故事加家长选择的细节，未公开具体成本，未验证任意事件能否在视频中逐字说出。[来电页](https://www.portablenorthpole.com/en/call-from-santa)区分预约录音、自填话题和实时对话。
- [价格页](https://www.portablenorthpole.com/en/premium)说明自动续费年订阅与单项购买。[点数说明](https://www.portablenorthpole.com/en/faq/32234453960724)另列故事、实时聊天和自填话题的消耗。用户看到的 14.99、29.99 及 24、21、60 的周期和单位待原界面核实。未试购。

## call from santa · 第 4 条 Message From Santa

[Google Play 英文页](https://play.google.com/store/apps/details?hl=en_US&id=org.retropixel.CallSanta)列有广告和内购，明确免费无限次接听模拟来电。电话和短信为模拟，部分由 AI 驱动。平安夜家庭视频标注 Premium，最多提及八人。普通视频、姓名定制、语音信箱与短信的具体免费边界未亲测。
- 公开评论个例：2022-11-21 家长肯定姓名、兴趣和具体行为选项。2026-11-09 家长反馈孩子不喜欢换声，开发者次日称已支持切回。2026-11-03 订阅者称填完资料仍卡在来电界面，随后退订。未核实重复回复的原评，不能估计发生率。
- 候选假设：用具体行为选项也可能产生专属感，需进一步验证。第 5 条热线已在前面分析。

## 2026-12-15 来电页取舍

**建议保留现有标题，先验证首屏能否让家长看懂固定名字。** 以下为截图观察、公开产品说明和代码自查，未购买或安装。地区未确认，顺序仅代表截图中的普通网页结果。未取得美国月搜索量、KD 或 CPC，不能据此判断排名难度。

| 词 | 家长想做什么 | 已看到的证据 | 对 /call/ 的判断 |
|---|---|---|---|
| call santa | 找号码给 Santa 打过去、留言 | 首条为[免费热线](https://www.freeconferencecall.com/en/us/santa-hotline)，4 条相关问题都在问号码或拨打方法 | 留作 GSC 观察词，单次展示不足以决定改标题 |
| call from santa | 让孩子接到来电 | 截图前五依次为 [Apple](https://apps.apple.com/us/app/personalized-call-from-santa/id914022423)、[Santa Mail](https://santamail.com/product/call/)、[PNP](https://www.portablenorthpole.com/en/premium)、[Message From Santa](https://play.google.com/store/apps/details?hl=en_US&id=org.retropixel.CallSanta)、免费热线。前四条摘要都提到定制 | 方向吻合，无法满足指定姓名或真实拨号 |
| free call from santa | 免费完成一次来电 | 截图可见 Apple、[Package From Santa](https://packagefromsanta.com/products/free-personalized-phone-call-from-santa)、[PNP 应用](https://play.google.com/store/search?q=Portable%20North%20Pole&c=apps)、[LiveAvatar](https://www.liveavatar.com/santa)。前两条同一开发商，四条对应三个品牌。第五条未见 | 三组目标词中最接近。需写清浏览器模拟、预录、名字固定 |
| personalized video from santa free | 免费拿到念自己孩子名字的成片 | 补充样本，未核对 Google 前五。[Moveframe](https://moveframe.app/free-santa-video/) 宣称每人一次免费带水印成片，去水印 $4.99。[iZee](https://izee.ai/christmas) 单人视频 $19 | 暂不主攻。证书可保存，视频无法任意换名 |

### 免费到哪一步

[Apple 商品说明](https://apps.apple.com/us/app/personalized-call-from-santa/id914022423)显示限时含一次免费来电，可选时间、留言、照片，额外来电可购买。官网与应用是同品牌的两个入口。Message From Santa 列明免费无限次模拟来电。PNP 与 LiveAvatar 的免费次数未核实。竞品有标价不能证明家长会为本站付费。

截图中的三条原文分别是 “Personalized Call from Santa”、“Free Personalized Phone Call From Santa (iOS & Android)” 和 “Talk to Santa Online Free”。它们分别暗示定制、电话、对话，均比现有样片承诺更多。候选词 free simulated video call from Santa 来自本站现标题，未验证该长尾搜索量或前五结果。反证是免费词下依然有竞品能提供定制，家长可能不接受固定姓名。

### 首屏草案，未实施

- Title 保留 Free simulated video call from Santa | Wonderpost
- H1 保留 Santa’s calling for Avery，随选择切换 Mia
- 只把 A little surprise from the North Pole 换成 “Choose Mia or Avery to hear Santa say that name in a 20-second prerecorded video. The call rings right here in your browser.”
- 主按钮保留 Start the surprise，保留直接预览入口。

验证问题为「我想让 Santa 喊 Oliver，在这个页面能做到吗？」先看现页五秒再对照草案，记录哪句话让人知道只能选两个名字。已知答案的本人只能自查。后续请首次使用者独立复述，记录答对人数和总人数。GSC 展示与点击无法衡量是否看懂或接听。改动前先做 [GEO 对照](GEO-LOG.md)。截图中的 AI 概览提到热线，无法证明外链或排名导致引用。

## 2026-12-15 Custom Santa Video 收费研究

[免费落地页](https://customsantavideo.com/free-santa-video/)本身有 £9.99 升级入口。它在制作前就用一个例子展示付费版如何串起年龄、城镇、兴趣、成就、愿望和送礼人。无需等免费领取完成后才能看到报价。没有测试邮件内是否继续推销。

| 项目 | 免费版 | 官网单次升级 |
|---|---|---|
| 主角与内容 | 短卡通视频，念名字和一件事 | 写实壁炉场景，约一分钟，多项家庭细节 |
| 选择 | 该页固定美式声音，另有免费英式入口 | 可选角色、口音、音乐、横竖屏 |
| 交付 | 邮件链接点击后开始制作，约两分钟，可下载，无水印，每邮箱每天两条 | 官网称约 10–15 分钟，可下载，制作方失误可免费修正 |
| 收费 | 无需卡，不自动续费 | [官网](https://customsantavideo.com/)和网页支付按钮均标 £9.99 |

[美国 App Store](https://apps.apple.com/us/app/custom-santa-video/id6779429226)列出 1、2、3 条内购，分别为 $9.99、$19.99、$24.99。三条比单买三次省 $4.98。网页和应用价格分开看。[开发者介绍](https://devpost.com/software/custom-santa-video)写 £7.99，说明使用 AI 脚本与声音，未披露每条成本。当前网页报价优先。未付款或生成，也没有销售和转化后台数据。

**推断与限制**：免费页能承接搜索并展示付费差异。付费可以直接购买，不能把官网所有销量归因于免费用户转化。短片、固定素材、邮箱验证后生成和次数上限有助于控制用量，具体节省未知。

**仅作敏感性示例**：每 100 条免费成片，若每个付费订单扣除可变成本后剩 £5，则免费单条成本为 £0.05、£0.20、£0.50 时，分别需要 1、4、10 个付费订单覆盖免费制作。未计固定开支。单位是订单数与免费成片数，不能当作独立用户转化率。以上数字均为假设。

**Wonderpost 待决策**：叫名字、提一件小事、下载和可打印证书均有免费替代。候选卖点是假来电的惊喜与具体家庭故事结合。先验证家长能否识别付费内容的独特价值，以及每单制作和返工成本。尚未决定改价、增加免费生成或改站。

## 首次优化与复测

2026-12-15 记录，尚未实施。目标是让找免费圣诞老人叫名样片的家长找到并看懂 [/call/](https://trywonderpost.com/call/)。旧记录中 call santa 仅 1 次展示、0 点击、位置 30，单页筛选网址待确认。[Google AI 概览首测](GEO-LOG.md)两题都触发，品牌提及和引用均为 0/2。暂无提升结论。

1. 核对线上与本地版本。GSC 网络搜索按页面完全匹配 https://trywonderpost.com/call/，固定所有地区和设备，导出已完整的逐日数据和查询。记录实际日期和有效天数。
2. 首轮建议仅在名字选择器旁加一句可见说明 “Hear Santa say Mia or Avery in a free 20-second prerecorded video.” 先确认两段样片确实念出对应名字。保留标题和来电流程。发布后核对手机首屏、样片切换、响铃和接听，记录上线时间与提交号。这些检查只能确认改动生效。
3. 用上线日前后各 7 个完整日比较，排除上线日。新站历史不足时缩短至等长窗口，注明天数。记录重新抓取时间，标出圣诞季、外链或其他同期变化。看相关查询是否带来展示和点击。基数为零时记绝对增量，不算增长率。样本太少时保留结论。
4. 按 GEO 日志用相同环境复测两道原题，分别记录触发、品牌、引用网址及准确性，重点看第二题。外链另记来源、实际链接、上线日期和可验证的引荐流量。每次复盘将数据和结论同步到本仓库。

| 阶段 | 日期与有效天数 | 展示 | 点击 | CTR | 平均位置 | 相关查询 | GEO 样片题提及及引用 |
|---|---|---|---|---|---|---|---|
| 修改前 | 待核 | — | — | — | — | 待核 | 12 月 15 日均无 |
| 修改后 | 待发布 | — | — | — | — | — | 待测 |

## 12 月 13–15 日 GSC 截图

网络搜索，截图无页面筛选，按全站记录。展示 3、点击 0、CTR 0%、平均位置 38.7。可见 call santa 和 video call santa online free 各 1 次，另一次查询未知。末日虚线，数据可能未齐。不能与此前单页单词的 30 比较。

## 2026-12-16 · 改稿已验，尚未上线

沿用旧查询 `video call santa online free` 作为来电页意图线索。`call santa` 可能有主动拨号需求，不宣传电话热线。展示次数不能用于推算市场搜索量。未读取当日 GSC，无从判断近期排名方向。

[离线稿和测试图](seo-1216/README.md) 将初始姓名对齐为 Mia，增加真实台词、使用步骤和免费说明。补齐两页分享信息，新增可打印独立页。由于这是组合改动，发布时把日期和版本记清。如需检验旧版单句假设，单独做一次试验。

| 时间 | 任务 | 真实状态 |
|---|---|---|
| 12 月 16 日 | 公开站初始 HTML、规范链接、站点地图和语音复核 | 三个线上页面为 200。听验仓库文件与两组故事对应。新页尚未上线 |
| 12 月 16 日 | 原始 51 个候选及另查 12 个相关来源 | [条件和入口](seo-1216/channels.md)已记录。下列两项均来自另查的 12 个来源 |
| 12 月 16 日 16:11 | Free-Printables，计划指向现有证书制作区 | 表单已提交一次，尚未确认公开刊登。不重复提交 |
| 12 月 16 日 16:16 | Kids Search，计划指向免费来电页 | 普通自荐邮件已发送一次，回执时未见回复。不重复发送 |
| 对方有回复或公开条目后 | 记录回复、公开页面 URL、实际目标和链接属性 | 这两项目前新增可验证外链 0 条。来源访问未核实，另记 |
| 下次发布 | 记录 GSC 页面完全匹配、上线时间、最近抓取和首个完整日 | 待发布。不要将本地验证当作线上数据 |

投递时间为北京时间，依据店主提供的 Cyrene 回执。未独立查阅邮箱，未核实实际刊登地址。[进度表](seo-1216/Wonderpost-SEO-GEO.xlsx) 的「首批动作」保留两项记录。


## 2026-12-16 晚 · 发布前复核

北京时间 21:46，刷新已登录的 GSC。资源为 https://trywonderpost.com/，网络（文本），未限定查询或页面，上次更新约 3.5 小时前。

| 范围 | 展示 | 点击 | 平均位置 |
| --- | ---: | ---: | ---: |
| 近 24 小时（本地 12/15–16） | 0 | 0 | — |
| 7 天视图（实际显示 12/12–14） | 3 | 0 | 38.7 |
| 12/12 | 0 | 0 | — |
| 12/13 | 2 | 0 | 52.5 |
| 12/14 | 1 | 0 | 11.0 |

七天视图按页面只列 /call/，3 次展示，0 点击。首页和 /gift/ 未列出。查询表仅能归属两次，各 1 次，对应此前英文截图中的 call santa 和 video call santa online free，第三次未知。不要把 11 当作稳定排名。12/16 的两次投递晚于日表覆盖范围，暂无确认刊登证据。来源访问另查，不计入搜索点击。

## 2026-12-16 22:46 北京时间 · 正式站上线后起点

Cloudflare Pages 正式部署 `cc344d71`，源码 `faab29f`。更新首页和免费来电，新增 [Nice List 证书](https://trywonderpost.com/nice-list-certificate/)，上线 [礼物脚本预览](https://trywonderpost.com/gift/)和静态信件样张。保留原首页的证书锚点。站点地图由 3 个网址增至 4 个。四页均返回 200，自指 canonical，未见 noindex。已保留 Google 验证标记。两段 MP4 分段读取返回 206。网页端已实测 Avery × Trying something new 的台词切换和咨询入口地址。

以上是发布验收。此前七天视图只覆盖到 12 月 14 日，3 次展示均在 /call/。现在没有新版搜索效果数据。先查新增网址的最近抓取和索引，再用同样口径的完整日期记录页面、查询、国家、点击和展示。节前需求、投稿及多个页面同步改动会影响结果。复测 GEO 时记录同一问题的回答、引用网址和准确性。原有两份投稿待确认，未重投。

## 2026-12-16 23:04 北京时间 · 交互礼物页替换文字预览

`d4bef814` 已发布七个姓名开场、独立家庭预览、定制草稿、动态信件及 13 条问答。仍用 /gift/ 原规范网址，站点地图保留四页，来电弹层不单独索引。主页和 /call/ 的礼物入口文案一起更新。对比搜索表现时按此次更新后的完整日期观察，不把两次相邻发布视作可单独归因的实验。
