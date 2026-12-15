# Wonderpost 进度

更新于 2026-12-14，按上海日期记录。下一步见 [NEXT](NEXT.md)。

| 时间 | 已知结果 | 证据与边界 |
|---|---|---|
| 12 月 13 日 | 独立域名上线，客服地址收信转发成功 | 用户确认 QQ 测试信已收到。正式域名发信未验收 |
| 12 月 13 日晚 | Oliver 测试订单经沙盒回执核验、人工确认、本地发货及下载检查。重复执行未重复发货，过期链接不可用 | 据 Dot 执行记录。另用 Resend 测试地址发附件，用户确认手机可用。没有真实扣款，公网付款自动交付尚未验证 |
| 12 月 14 日 | 已核对 15 个公开文件，网站源码归档于 [1803d0b](https://github.com/wangqingyi98/holiday-video/commit/1803d0b) | 9 个逐字节一致，6 个排除邮箱保护改写后相同。本机订单、后台及交付改动未随静态站提交 |
| 12 月 14 日 | 用户报告新域名首页和来电页已收录 | 已记录全站及单页首次观察，单页近 24 小时出现 call santa 一次展示，详细日期待补，见 [SEO 日志](SEO-LOG.md) |

## 暂停事项

Creem 客服机器人初步归类为受限生成式 AI，已转人工。交接中提到的六个月交易历史尚未得到针对本项目的人工确认。不要当作最终拒绝或已获批。恢复前还需核实产品分类、内容审核与积分要求、素材商用授权和正式发信。未发现可见水印不能证明商用许可。

用户决定暂停正式收款。暂不提交 KYC 或最终商店审核，不开户或接入 PayPal，不重复跑订单。优先用现有免费体验验证搜索需求。

## 12 月 14 日 · 学习讨论交接

- 前期在测试应用中完成首页标题、摘要、问答和手机预览修复，见 [早期交接](../HANDOFF-2026-12-11.markdown)。当时讨论了面向家长的 Mia 睡前故事样片。当前线上功能以 [PROJECT](PROJECT.md) 和公开站点目录为准。
- 学习先从搜索意图和竞品调查切入，再核查 AI 回答及来源。结合大会复盘，选词时看实际搜索结果与商业信号，拆站时体验同一个具体任务，GEO 要逐条核对引用。大会案例作为待验证思路。
- 学习者主动切换 GSC 统计窗口，发现真实查询词。讨论了收录、展示、点击之间的区别，以及相近词匹配和亚马逊运营类比。仍待独立判断哪些词值得做、家长愿意为什么付费、页面承诺能否兑现。
- 考虑圣诞窗口，边观察边做竞品研究。任务 1 首轮完成，2–6 尚待实操。下一轮从 [NEXT](NEXT.md) 的 Sunday 问题继续。每轮结束前核对最新 main，将已验证观察写入对应日志，更新进度和下一个问题，保留尚未验证的假设。

## 2026-12-14 · 收工补记｜Sunday 选词讨论

**进度**　已通读 Sunday 分享一遍，整理了找词思路。Mia 的情境题尚未作答，任务 2 的自然结果调查尚未开始。下次先看 [NEXT 开头的题目](NEXT.md)，不要求重读文章。时间紧时一次只看一条结果。

**学习者的疑问**　滚几轮指拓宽词的范围吗？种子词和种子站从哪来？与广告的精确匹配、广泛匹配有什么关系？除了事件、政策（例如充电宝规则）、品牌或 IP 带动的新说法，还能从哪里找需求？最后提出的想法是从用户行为倒推需求。下一步再向前追问，是什么触发了这个行为？

**今天的讲解**　种子是调查的起点，广告匹配方式决定广告可匹配哪些搜索。滚一轮就是把上轮发现当作下一轮输入。可以从词找词、词找站、站找词、站找站四个方向切换。观察入口包括搜索下拉、同义表达、趋势变化、广告和定价、工具目录、社交平台源头、相邻品类。种子也可以来自工作中重复的操作、用户投诉或 GSC 的真实查询。

用熟悉的 3D 打印做推演：从 filament storage box 延伸到 filament dry box，找产品站，查看其他品类和同类品牌，再寻找耗材余量或打印成本计算需求。这个例子用于解释如何迭代，尚未调查实际搜索结果。

**延伸思路**　尝试从十类原因观察需求：政策变化、技术进步、节日或事件、成本过高、重复劳动、功能缺失、信息分散、情绪需要、规避风险、新手涌入。这是讨论中补充的思考角度。多个原因可以同时存在。把用户的触发场景、搜索用语、期待结果、愿意付费或放弃的条件串起来，再逐一查证。选词时分别看需求规模、竞争机会和付费证据。GSC 的一次展示只提供了查询词，无法确认搜索者身份或动机。

## 2026-12-14 · JEPA 新词练习｜收工记录

把 Sunday 的追源头、看新增、从词找站再从站找词用于 JEPA（Joint Embedding Predictive Architecture）。从 X 动态找线索，再到项目和开发者提问中核对具体需求。

- **事件线索**　12 月 13 日 Junhan Sun 在 X 预告多模态 JEPA 将开源。原帖未能直接读取，文字与时间来自[公开镜像](https://teapawt.org/DavidSunok47/status/2132123317746499813)及[相关报道](https://www.toolai.io/info/5784)。12 月 14 日查看[作者公开项目](https://github.com/DavidSunok)时，未确认对应的新发布。继续前复核[原帖](https://x.com/DavidSunok47/status/2132123317746499813)和项目状态。技术突破及热度持续性均待验证。
- **事件候选词**　JEPA solved、multimodal JEPA、JEPA open source、JEPA GitHub、JEPA Junhan Sun、JEPA release date、JEPA paper。
- **认知与比较**　what is JEPA、JEPA explained、JEPA vs LLM、JEPA vs transformer、JEPA vs diffusion、JEPA world model、JEPA architecture visualization。
- **体验与工具**　JEPA demo、JEPA playground、JEPA online、JEPA simulator、JEPA visualizer、JEPA GPU requirements、JEPA VRAM calculator、JEPA API。
- **有公开案例的任务**　[V-JEPA 2.1 特征提取](https://github.com/facebookresearch/vjepa2/issues/146)、[推理速度反馈](https://github.com/facebookresearch/vjepa2/issues/175)、[微调讨论](https://github.com/facebookresearch/vjepa2/issues)、[LeJEPA 实现](https://github.com/galilai-group/lejepa)和[实验项目](https://github.com/ssenthilnathan3/lejepa-playground)。这些案例只证明存在相关问题或项目。

以上英文词为调研候选。搜索量、KD、结果页竞争和真实付费需求均待核实。工具营收设想包括教育内容、广告赞助、云计算联盟佣金、按次或 API 收费，尚未验证。五选一问题留在 [NEXT](NEXT.md)，学习者尚未作答。Wonderpost 仍在任务 2 前，Mia 题也保留。

## 任务 2 进行中 · 搜索意图对照

已讨论 Mia、JEPA 和修饰词。先按真实用户行为理解英文短语，再验证付费假设。已拆解 FreeConferenceCall 并比较两组搜索截图。原定三组各五条的调查仍未完成。接下来只看 Santa Mail 的商品页，避免延伸到无关练习。

### 任务 2 · 第二家竞品

已核对 Santa Mail 的套餐、可选内容、试听和来电说明。下一步对照 Portable North Pole 的电话产品，暂不改站。

### 任务 2 · PNP

已对照视频、电话和实时对话。区分可选信息、实际成片和用户体验，品类数量不能直接证明定制深度。下次看 Google Play 结果的免费边界。

### 任务 2 · Message From Santa

已核对商店描述和三条公开评论，未安装。下一组从 free call from santa 第一条自然结果开始。

### 2026-12-15 · 来电页选词与草稿

[SEO 日志](SEO-LOG.md#2026-12-15-来电页取舍)记录了竞品去重、免费范围、反证和一处首屏改稿。已停止逐站问答。下一步做固定姓名的五秒自查。未完成的搜索样本和独立 GEO 测试保留，网站、支付、视频均未改动。

### 2026-12-15 · GEO 修改前观察

[Google AI 概览两题](GEO-LOG.md)均触发，本站提及 0/2，引用 0/2。样片题直接列出具名视频。等待讨论，未修改页面。

### 2026-12-15 · Custom Santa Video

[收费研究](SEO-LOG.md#2026-12-15-custom-santa-video-收费研究)已核对官网单次升级与 iOS 内购包。利润和转化未知，未改站。

### 2026-12-15 · 后续优先做站内优化并核对数据

已记录[首次优化与复测](SEO-LOG.md#首次优化与复测)。停止逐站问答。下次先做一处可验证的页面改动，后续单独记录外链。尚未改站，暂无增长证据。


<a id="call-preview"></a>

### 2026-12-15 · 来电页首屏本地预览

基于 0b2b733 的公开站点源码。用户反馈排名下滑，尚未取得新数据确认具体趋势。后续优先展示实际优化，省去重复答题。

- 原副标题 A little surprise from the North Pole 在部分矮屏隐藏。候选句为 “Choose a free prerecorded Santa video call for Mia or Avery.” 放在名字选择器上方，调整小屏样式。标题及来电流程沿用原版。
- 在独立副本根目录执行 git apply --check docs/call-preview.patch，再执行 git apply docs/call-preview.patch 即可重现。以 cloudflare-site/public 为静态站根目录，打开 /call/。
- Chrome 模拟 390×844、320×568、375×667、360×740。四种视口说明可见，切换 Mia 和 Avery 后视频时长均为 20 秒，切回 Mia 后用 Now 响铃、接听并验证播放进度前进。静音测试，未确认念名、延时响铃或真机效果。
- 访问线上版本时 TLS 握手失败。晚间复核线上差异，补录单页完全匹配的 GSC 数据。补丁仅作预览，未部署、未改支付、未对外投稿。

## 12 月 15 日 · 首单优先

线上礼物页仍关闭订单，Creem 人工结论未核实。5 项本地审核测试通过。两套虚构样例已在本地导出 31 秒视频和单页 PDF，4 秒片头、20 秒原声、7 秒证书。未新增口播，未正式发信或上线。当前只证明固定样片可打包，任意昵称定制仍待验证。
