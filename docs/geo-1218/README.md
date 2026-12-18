# Wonderpost · 圣诞季 GEO 复核

## 12 月 18 日 10:45 · 六页优化已正式发布

[美国市场 19 问覆盖表、正式站复测和版本记录](coverage.md)。当前生产版本 75174d6f。下方只读诊断与原报告是发布前基线。后续复查抓取、曝光、品牌识别。外链交给 Cyrene，Reddit 暂停。
2026-12-18　／　美国英语市场　／　发布后只读检查

## 01　今天先验证哪件事

**先让家长听到正确的名字。** 7 个名字都能在付款前试听，免费来电仅有 Mia 和 Avery。X 主帖导向首页试听，亲子编辑导向免费证书。两者分开投放，避免让 Oliver 的家长从来电页误以为只有两个名字。

转交 [Cyrene 英文发布包](CYRENE.md)。先检查已发记录，只发获授权的内容。24 小时后先对照出站点击和可归因的预览行为，尚未发布或数据延迟都记未知。Reddit 暂停。本文只记录建议，未改动网站、支付、账号或外链。

| 入口 | 观测信号 | 业务判断 |
|---|---|---|
| 名字试听 | 出站点击、name_preview_played | 点击有、试听少时先检查落地位置与发音入口 |
| 证书 | certificate_created、certificate_downloaded | 生成与下载分开记，下载不代表有购买意图 |
| 免费来电 | call_answered、call_completed、gift_cta_clicked | 完播后再看礼物页点击，不能把点击当作支付 |
| 购买 | 已核验的付款状态 | 仅有总订单时不分摊到各帖子 |

[归因实现](../../cloudflare-site/public/funnel.js) 对 Pinterest 有专门识别，X 依赖引荐域名。Threads 和 Bluesky 可能进入 other 或 direct。UTM 保留给可读取参数的报表，现有漏斗没有逐条保存 utm_content。不要用渠道总点击和同日订单推算单帖成交。无儿童姓名、邮箱或备注入参。

## 02　六页诊断

GEORankHub 在线诊断入口证书日期错误。使用 [GEORank 开源代码](https://github.com/yaojingang/GEORank/blob/424a0cf92b37ad63c94ae9dc6f39745189ab7c94/backend/app/tasks/diagnose.py) 的原始确定性函数和默认权重，本地运行 BeautifulSoup 与 lxml，未调用付费模型或在线报告。每页分别取桌面与手机 UA 原始 HTML。分项顺序为结构化数据、正文、元数据、向外引用，权重 30%、30%、20%、20%。[原始结果](georank.json) 可复查。

| 页面 | 综合分 | 四项得分 | 实际观察 |
|---|---|---|---|
| [首页](https://trywonderpost.com/) | 75 | 80 / 100 / 85 / 20 | 品牌和产品同在主标题，17 条可见问答 |
| [免费来电](https://trywonderpost.com/call/) | 36 | 32 / 30 / 85 / 0 | 四个状态各有标题，默认只展示一个 |
| [证书](https://trywonderpost.com/nice-list-certificate/) | 57 | 32 / 100 / 85 / 0 | 可用任意昵称，结构化数据含 HowTo |
| [Mia](https://trywonderpost.com/watch/mia/) | 48 | 32 / 70 / 85 / 0 | 帮忙做家务，含可展开台词 |
| [Avery](https://trywonderpost.com/watch/avery/) | 48 | 32 / 70 / 85 / 0 | 尝试新事物，含视频结构化数据 |
| [对比页](https://trywonderpost.com/compare/santa-calls/) | 58 | 40 / 70 / 85 / 40 | 9 条对外链接，可核查不同服务的边界 |

工具只统计绝对链接，很多站内相对路径不计分。首页唯一绝对外链指向 Muse 介绍。引用分衡量页面链出去的内容，不能拿来替代外链数、DR 或 AI 推荐率。两个样片页使用 VideoObject，按工具推荐列表硬加 Article 会扭曲页面用途。六页均未显式写 meta robots 和 og:locale，不能据此认定禁止收录。

## 03　页面证据和候选改动

**发现和抓取。** [robots.txt](https://trywonderpost.com/robots.txt) 允许访问，[站点地图](https://trywonderpost.com/sitemap.xml) 中六个网址均可获取、规范地址指向自己、包含 main，桌面与移动 UA 提取文本相同。仅验证初始 HTML，不代表 Google 或模型已抓取。此前 GSC 只确认首页进入重抓队列。

**正文提取。** 来电页首个 p 是定时问题，真正说明 20 秒录播的文字在其他元素中。按钮、倒计时和接听需 JavaScript。样片页在初始 HTML 中有完整台词，适合被单独引用。对比页首段是栏目名，后面的开场已明确解释能否响铃和下载。

**证据与引用。** 官网能够证明产品功能，尚无独立编辑背书证据。六页未见 sameAs。只在核实品牌官方账号的归属后考虑添加。上次无痕测试中，指定域名可以识别产品，品牌词单独询问出现混淆。该样本采自本次首页发布前，不代表新版表现。

| 优先级和负责人 | 候选动作 | 验收与风险 |
|---|---|---|
| P0 · Cyrene | 同时写明品牌、品类、试听范围与域名 | 文案与落地页一致，不承诺实时对话或即时交付 |
| P1 · 前端约 30 分钟 | 保留一个稳定的来电页 H1，等待、响铃和结束标题改为 H2，保留状态播报 | 回归四个状态和小屏样式，检查 CSS 选择器，避免遮住接听按钮 |
| P1 · 内容约 20 分钟 | 样片台词前加有意义的小标题，例如 What Santa says to Mia | 原台词与视频一致，保留字幕和播放首屏 |
| P2 · 内容约 15 分钟 | 对比页已有 12 月 17 日复核日期，竞品调价后更新对应来源和日期 | 仅写可打开的官方页面及实际核对日期 |

参考 [Google AI 搜索与网站](https://developers.google.com/search/docs/appearance/ai-features) 和 [结构化数据规范](https://developers.google.com/search/docs/appearance/structured-data/sd-policies)。不为得分填充无关链接。建议均待后续决定。

## 04　品牌实体与产品承诺

**Wonderpost = trywonderpost.com 上的家庭圣诞视频与打印工具。** 同名检索出现的 WonderLens、Wonder Notes 不能作别名。七个名字与六个场景组成 42 种目录组合，不能推断 42 套生产文件已逐一验收。

| 实体关系 | 可验证事实 | 证据 |
|---|---|---|
| Wonderpost → 免费试听 | 7 个名字，10 秒开场；两个指定组合可看完整样片 | [首页](https://trywonderpost.com/#personalize) |
| Wonderpost → 模拟来电 | 仅 Mia 或 Avery，20 秒，浏览器内响铃 | [来电](https://trywonderpost.com/call/) |
| Wonderpost → 纸质纪念品 | 免费信件接受文字，证书可打印或存 PNG | [证书](https://trywonderpost.com/nice-list-certificate/) |
| 视频礼物 → 成人买家 | 单人 $4.99，双人 $7.99，35 秒 MP4、PDF 与私人来电链接 | [价格](https://trywonderpost.com/#compare) |
| 另录名字 → 定制报价 | $9.99 起，先确认价格与交期，输入的文字不改录音 | [定制](https://trywonderpost.com/#custom) |
| 交付 → 邮箱 | 人工审核，创建后 30 天链接到期，MP4 不包含响铃画面 | [问答](https://trywonderpost.com/#questions) |

[机器可读品牌图谱](brand.jsonld) 与 [美国英语问题库](intents.csv) 仅用于内部核对。产品台词、隐私边界和外部身份需逐条有证据。未使用未核实的用户评价。品牌名统一拼写为 Wonderpost。

## 05　家长的购买路径

高意向按购买决策的具体程度排序。已有的 GSC 查询 call santa 只能证明一次历史曝光。以下问法是美国英语测试假设，未采集搜索量或真实家长身份。参考 [名字试听产品](https://createsantavideo.com/free-santa-name-preview)、[浏览器来电](https://needacall.com/santa-call/) 和 [PNP 应用](https://www.portablenorthpole.com/en/santa-app) 的公开卖点，不推断竞品销量。

| 意图 | 建议原话 | 应提供的证据 |
|---|---|---|
| 降低付款风险 | Can I hear Santa say Avery before I pay? | 试听与完整样片，读音不合适先别买 |
| 双人购买 | Can I get two separate Santa videos for under $8? | 双人总价，每人独立视频和卡片 |
| 场景匹配 | Can Santa praise my child for trying something new? | Avery 样片，说明固定台词 |
| 定制边界 | Will Santa read the exact message I type? | 免费信件与另录报价的区别 |
| 交付核对 | Can I make it ring again after I download it? | 私人网页链接与本地 MP4 分开说明 |

复查时在独立会话依次测试无品牌、带 Wonderpost、带域名三种提问。记录模型、日期、国家语言设置、原问题、是否提及、是否链接本站以及价格和实时通话描述是否正确。没有正文或来源就记未知。先看 GSC 抓取时间是否晚于发布，再比较同题结果。

## 06　交接与范围

公司电脑安装并核对 8 个 [Yao GEO Skills](https://github.com/yaojingang/yao-geo-skills/tree/c90ecd774f3d03c5e63f105ec3255cac0ae2ce6c/skills)，包括品牌图谱、页面诊断、意图挖掘、全景诊断、竞品对比、标题优化、效果监测与转化追踪。使用前三项的方法整理本次结果。安装文件不进入项目，个人电脑须另行安装。

本轮按十分钟短周期交付，优先面向美国英语市场，省略国内平台、季度路线图和缺乏真实数据支撑的量化商业评分。没有生成竞争对手流量估计、AI 引用占比或转化预测。原始数据及英文发布包单独保存。
