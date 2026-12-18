# 美国市场 19 问 · 页面覆盖表

对应 [原始问题库](intents.csv)。全部为候选问题，检查的是网页是否提供答案。没有推断搜索量、排名或模型推荐。已覆盖的问题保留原有答案，相关问题共享同一处说明。

| ID | 家长问法 | 直接入口 | 回答要点 |
|---|---|---|---|
| A1 | Can I hear Santa say Avery before I pay? | [首页试听](https://trywonderpost.com/#personalize) | 先试听发音，再付款 |
| A2 | What if Santa says my child's name differently than we do? | [首页发音问答](https://trywonderpost.com/#questions) | 读音不符可询问定制，先用音节说明 |
| A3 | Can I get a Santa video for a name missing from the list? | [定制入口](https://trywonderpost.com/#custom) | 未列名字另行报价 |
| B1 | Can I get a personalized Santa video under $5 without subscribing? | [价格表](https://trywonderpost.com/#compare) | 单人一次付款 |
| B2 | Can I buy separate videos for two siblings for less than $8 total? | [价格表](https://trywonderpost.com/#build) | 双人总价及每人文件 |
| B3 | Can I pick a different story for each sibling? | [家庭套餐](https://trywonderpost.com/#build) | 两个孩子可分别选名字和故事 |
| C1 | Can I schedule a pretend Santa call without giving out my number? | [来电定时](https://trywonderpost.com/call/) | 可立即或延迟 10/30 秒，不支持晚间预约 |
| C2 | Can I try the call without installing an app or enabling my camera? | [来电条件](https://trywonderpost.com/call/) | 浏览器播放，无需摄像头 |
| C3 | Does the Santa video ring when I play the downloaded MP4? | [下载问答](https://trywonderpost.com/#questions) | MP4 直接播放，想响铃用私有链接 |
| C4 | Will Santa answer if my child talks back? | [对比页答疑](https://trywonderpost.com/compare/santa-calls/) | 不能实时对话 |
| D1 | Can I print a free Nice List certificate with a nickname and a good deed? | [证书表单](https://trywonderpost.com/nice-list-certificate/) | 昵称和善举只改变文字 |
| D2 | Can I make a last-minute Christmas Eve box insert without signing up? | [证书页首段](https://trywonderpost.com/nice-list-certificate/) | 免费，免注册和邮箱 |
| D3 | Will Santa read the exact note I type out loud? | [首页定制问答](https://trywonderpost.com/#questions) | 输入的备注不会改变台词，另录需报价 |
| E1 | Can I see a full Santa video for Mia before ordering? | [Mia 样片](https://trywonderpost.com/watch/mia/) | 35 秒完整样片和全文 |
| E2 | Can Santa praise Avery for trying something new? | [Avery 样片](https://trywonderpost.com/watch/avery/) | 尝试新事物的样片和全文 |
| F1 | How will I receive the video and how long do the links work? | [交付问答](https://trywonderpost.com/#questions) | 人工审核后发成人邮箱，创建后 30 天到期 |
| F2 | Can you guarantee delivery tonight before my child's bedtime? | [睡前时效问答](https://trywonderpost.com/#questions) | 不保证当晚送达，有免费替代方案 |
| G1 | What is Wonderpost Santa video? | [品牌定义](https://trywonderpost.com/#questions) | 预录模拟来电和视频礼物 |
| G2 | What does trywonderpost.com include for $4.99? | [价格表](https://trywonderpost.com/#compare) | MP4、PDF 与私有链接 |

## 正式发布与复核

2026-12-18 10:45 北京时间，代码 115df1b，生产 75174d6f，预览 b7d15681，前一版 65c5191c。对 [发布前](georank.json) 和 [正式站](georank-live.json) 使用相同的 GEORank 开源规则。分数反映静态 HTML 规则，不等于搜索曝光或 AI 推荐。

| 页面 | 原分 | 正式站 | 本次变化 |
|---|---:|---:|---|
| 首页 | 75 | 78 | 试听、免费来电与样片范围，睡前时效，下载与响铃，18 条 FAQ |
| 来电 | 36 | 57 | 唯一 H1，阶段标题与状态播报，计时边界 |
| 证书 | 57 | 60 | 圣诞夜礼盒场景、免邮箱、书面内容边界 |
| Mia | 48 | 57 | 台词与送礼小标题，VideoObject 全文 |
| Avery | 48 | 57 | 台词与送礼小标题，VideoObject 全文 |
| 对比 | 58 | 67 | 更新来源、套餐与限制，保留六家对比筛选 |

六页均有规范网址、en_US 社交语言、索引与预览指令，站点地图更新修改日期。未添加无依据的 sameAs。对照 [Cirrela](https://cirrela.com/video-wishes/santa-call)、[MerryHoHo](https://merryhoho.net/santa/video-from-santa/)、[Custom Santa Video](https://customsantavideo.com/free-santa-video/)、[Santa’s Hotline](https://www.freeconferencecall.com/en/us/santa-hotline) 和 [AISanta.fun](https://aisanta.fun/ai-santa-video-generator) 公开说明，不代表实购测试。AISanta.fun 的具体金额无法核实，保留官方价格入口。

本地 40 组布局、两套完整播放、证书与打印、模拟付款通过。预览站核对现在、延迟、响铃状态、对比表筛选和旧链接锚点。正式站通过 check-seo、check-watch 远程模式与 check-funnel（拦截正式统计写入）。未触发真实付款，未更改交付、支付和推广。临时 Wrangler 已注销。本轮未重复请求 GSC 收录。下次查看最近抓取时间，再按问题库复测。
