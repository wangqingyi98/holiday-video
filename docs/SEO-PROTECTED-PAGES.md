# Wonderpost 发布保护与获客复查

## 12 月 20 日 · 四种语言

下表的六个路径各自有英语原页和 **es**、**de**、**ja** 路径前缀，共 24 个核心页，其中 8 个是独立视频页。每页用自己的公开 URL 作为规范地址。页面和站点地图分别提供四种语言和 x-default 的互链。旧版 /gift/ 仍重定向至英语首页。播放器和付款结果页保留 noindex。不要把离线选片包、私密订单页或交付库存放进 public。

- `node check-localized.mjs` 检查 24 页、16 个政策页、8 个观看页的视频与字幕、分享图、结构化数据和语言互链。可在命令后加预览或生产源站 URL。`node check-language-ui.mjs` 走三语浏览器流程。设置 `UI_ORIGIN` 可指定预览或正式站。测试会拦截归因、支付和邮件动作，不会下单。
- `node check-payments.mjs`、`node check-attribution.mjs` 和 `node check-watch.mjs` 继续覆盖英语回归。标准订单以语言后缀区分交付库存。归因保留原有渠道和入口名称，语言前缀不新建渠道。详见[交付步骤](ORDERS-LIVE.md)。
- 站点地图与 IndexNow 最多通知 24 个变动的核心页。下文的提交号属于历史版本，发布前从 Cloudflare 生产部署记录核对基线。脚本先验证生产文件才通知。通知成功只表示服务端接收。
- 旧私有工作台的筛选可能只显示英语路径。复查多语言曝光时，直接到 Search Console 按页面路径筛选。`/es/`、`/de/`、`/ja/` 各自查看。已发现、已抓取、已收录、AI 链接展示和实际点击分别记录。

## 12 月 18 日基线

2026-12-18 北京时间。正式 Pages c683158c，Git fe0e96c，上一版 75174d6f。私有 Sites 工作台 6710e986 保留原受众。私有后台源码、数据和授权不随公开仓库分发。首页可见内容、标题及布局未改。

## 保护范围

| 路径 | 搜索意图 |
|---|---|
| / | 个性化圣诞视频、套餐及购买 |
| /call/ | 免费模拟来电，无需安装 |
| /nice-list-certificate/ | 可打印好孩子证书 |
| /watch/mia/ | Mia 帮忙做家务样片 |
| /watch/avery/ | Avery 尝试新事物样片 |
| /compare/santa-calls/ | 比较免费来电和视频 |

在 cloudflare-site 运行。Node 24，配置项目已有的付款 SDK、Playwright、Chrome 和 Wrangler。必要时设置 PLAYWRIGHT_MODULE、CHROME 和 WRANGLER_JS 的绝对路径。不要把临时授权或密钥写入仓库。

- 先运行 `node release.mjs --dry-run fe0e96c`。后续将末尾参数替换为上次实际生产代码提交。先提交本地改动，核对待通知的页面。
- 确认有发布授权，运行 `node release.mjs --publish fe0e96c`。发布前检查受保护页面、视频、站点地图、价格和售后关键词、模拟支付及归因，随后验证线上网页并通知 IndexNow。直接运行 Wrangler 会跳过这套保护和通知。
- 通知按 Sitemap 和两个提交之间变动的 index.html 筛选。首次已用 --initial 提交六页，HTTP 202 表示待验证，不代表收录。验证文件 /indexnow.txt 是协议要求公开的站点凭证。只有明确通知失败且生产文件核对无误时才使用 --notify 加原基线重试。不要重复刷提交。
- 标题、描述、H1、结构化数据、已有 FAQ 和站内页面链接、正文减少超 10% 均受检查。对比 `protected-pages.json`。有意改动需复核差异及用户可见事实，确认后才运行 `node protect.mjs --write-baseline` 并提交基线。脚本不理解全部自然语言，交付方式改变时需逐句核对网页、条款、隐私与 llms.txt。

## 实际验证和读数

- 预览 c02e1592 跑通证书、免费来电、两条样片、试听和选购入口。模拟结账、重复通知、税费、异常、退款测试通过。没有真实扣款、退款或发货。正式站六页 SEO 和两条视频检查通过。未登录读取转化和订单分别返回 403、401。
- robots.txt 允许抓取。用 OAI-SearchBot、ChatGPT-User、PerplexityBot、Claude-SearchBot、Googlebot、Bingbot 标识请求首页均获 200 和正文。无法据此验证真实爬虫 IP、边缘规则和最终收录。
- 私有工作台搜索与引荐栏按原有可见刷新机制更新。Google 近 7 天以太平洋时间为准，最多取 25000 组查询和页面。仅展示六个核心页中平均位置 7 至 20、有曝光、零点击的组合。每页保留一个词，按曝光降序、位置升序选最多三页。少于 10 次曝光仅观察。12 月 18 日 15:22 实读收录 4/6，fake santa call free online 对应 /call/，曝光 1，点击 0，位置 8。搜索和 Cloudflare 均已连接。
- 正式站转化栏按 UTC 展示，可筛来源、首次入口及六张 Pin。浏览和免费体验计次数。标签页保留粗分类，30 分钟无操作后重新识别，新带标记的访问可重置。Google、Bing、ChatGPT、Gemini、Claude、Perplexity、Copilot、X 与 Pinterest 分开。其他外链归其他引荐，域名另看引荐栏。无来源显示直接或未知。旧数据不反推，跨设备和隐私限制可能造成缺失。
- 标准套餐由首页购买。按成功创建收银台的日期汇总，订单引用去重，已付仅统计验签并核对通过的 paid_review。已退款、待查、定制询价不计入商品额。金额按当前套餐税前标价计算，非结算净额。将来改价或修改发货状态，须同步调整 attribution.mjs 并测试历史统计。严禁把客户端点击当付款。
- 今晚 P0 仍为 [42 套素材验收和自动交付接入](NEXT-SHIFT.md)。自动交付接入不得丢失付款统计或提前承诺即时发货。
