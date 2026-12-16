# 12 月 16 日白天 · 沙盒交接

**暂缓真实订单。** 本轮基于 60c48e9 独立检出。只有代码与本机模拟，未部署 Worker、未联网建单、未发邮件、未修改收款配置。旧 Emma 测试结果见 [公网验收](WAFFO-PUBLIC-TRIAL.md)。手机反馈和审核时段仍待店主确认。

## 三处版本

- 公开 /call/ 与仓库 HTML 对比仅多出 Cloudflare 统计脚本。公开 /gift/ 是旧示例与 Nice List 证书，仍关闭收款。仓库静态页已包含名字和场景选择、预览与咨询，交付物为贺卡。勿把 GitHub 上传视为上线。
- 家中工作区无法从这里读取。按交接保留 6 个未提交旧文件、库存与私有配置。回家先看 git status、git fetch 和 git diff；使用独立干净目录验收，不要覆盖家中改动。
- 本机只有文件清单与指纹。没有商户私钥、42 组素材或店主邮箱。未查询私人订单。

## 权限与回家验收

锁定版本 @waffo/pancake-ts 0.30.0 的 checkout.anonymous.create 使用商户 ID 和 RSA 私钥，签名请求 POST /v1/actions/checkout/create-session。原有 Worker 只验平台签名，不能靠验签公钥或管理令牌建单。参考 [SDK](https://www.npmjs.com/package/@waffo/pancake-ts/v/0.30.0) 和 [Waffo](https://www.waffo.ai/quickstart)。

1. 店主本机 CLI 曾成功建单，尚未确认是否可复用对应测试私钥。先核对该凭证的 whoami 结果 environmentVerified=true 和 actualEnvironment=test，再验证同一测试店铺、商品、名称、计价 USD 4.99 和 active。证据不足时停在离线测试。若无法安全复用，另建仅测试的服务端凭证，最小能力为创建结账会话。按需查商品、查订单和付款的只读权限留在本机。无需退款执行、生产或发布权限。控制台是否支持逐项授权未核实。
2. 新分支逻辑使用 TEST_MERCHANT、TEST_KEY 和已核验测试私钥原文的 SHA-256 十六进制 TEST_PIN，外加原来的 STORE、PRODUCT、TITLE。指纹只能防误换，不能验证环境；商户签名请求由凭证决定环境。用 Worker secrets 管理私钥，不进聊天、命令参数、Git 或日志。本轮未设置这些值。确认测试端点订阅 order.completed 与 refund.succeeded，再决定是否部署隔离沙盒。
3. 在仓库根目录安装锁定依赖，Node 24、Python 可执行命令 python。离线复验：

~~~sh
node sandbox-worker/catalog-build.mjs
node --test sandbox-worker/*.test.mjs lib/sandbox-receipt.test.mjs lib/waffo*.test.mjs
~~~

4. 获准更新沙盒并完成上述检查后，用 node sandbox-worker/rehearse.mjs invite NEW_LABEL 仅创建邀请（替换成新的小写标签），然后 open、status、approve、verify 沿用原流程。prepare 保留旧版预建兼容。只用虚构的 example.com 邮箱。先选择、再确认，确认前可取消。改选重新申请邀请。审核要核对当前标签、收件人和实际成片。旧发信脚本仍限店主，严禁自动发给付款地址。
5. 在测试控制台对相同订单重新投递已签名付款通知来验证漏单恢复；验证退款成功通知后两个旧链接都拒绝访问。此次只模拟重投，未实测平台重发、退款字段、云端签名建单或定时查账。过期后链接拒绝访问不代表文件已物理清除。

## 本地模拟记录

Node SQLite 内存库、临时 RSA 密钥、SDK 请求拦截、虚构回调与替代文件。新流程测试从验签后的事件开始；已有验签测试独立覆盖篡改与重复。4 项通过，0 失败，1 项真实库存矩阵跳过。

| 组合 | 结果 |
|---|---|
| Emma / help | 两次确认只请求一次。改名冲突、错邮箱、错文件被拒。重复付款通知和放行未增发。退款后两条链接均 404，重放付款不能恢复。 |
| Oliver / brave | 与 Emma 独立。漏通知时不可放行，模拟重投后匹配另一收件人，审核后两个文件匹配。Emma 退款不影响本单，本单过期后均 404。 |
| Mia / effort | 确认前取消，不能创建收银台或下载。 |
| Avery / tidy | 模拟超时，立即重试被拦，等待窗口后复用同一请求和幂等键。先收到退款再收到付款仍无法放行。 |

真实邮箱所有权、成人身份、对外发送和送达均未验证。这里的邮箱匹配只核对邀请中填写的模拟地址与签名付款事件字段。下载仍为持有链接即可访问。当前任一匹配的成功退款都会暂停该单下载，包括部分退款，具体政策待定。

## 礼物页对照草案（待确认）

线上开头举出 Mia 给妹妹读故事的例子，最容易让人以为标准价可自由填写故事。建议在选择器前先写清固定选项，草案如下。

> **Choose a name and a message for Santa’s video gift**
> The free calls are two fixed samples for Mia and Avery. For the planned $4.99 USD one-time gift, choose one of seven names and one of six prerecorded messages. You’ll get a 35-second MP4 and a matching printable PDF greeting card. Changing your selection previews the script only.
> **Orders are closed.** We’ll publish the delivery window, Christmas cutoff and refund terms before opening checkout. A parent or guardian can ask about a different name or story by email. Please share only the general idea. Custom pricing and timing require a separate quote.

## 开卖前逐项核对

- [ ] 店主手机移动网络复查 Emma 视频约 20 秒的转场、发音、帮忙主题、片尾和 PDF，记录是否值 4.99 美元及原因。
- [ ] 确定每天可审核时段、5 单排队时的最晚交付、圣诞截止日期和时区。结合实测审核和返工耗时再承诺。
- [ ] 核清 Muse 商用授权、剪辑后来源凭证，完成库存人工审核。暂不联系 Muse。
- [ ] 新沙盒建单、回调、收件人隔离、退款撤销、漏单恢复及发信域名全部验收。每封测试邮件单独授权。
- [ ] 确认错件、未送达、取消与退款处理规则，统一礼物页、退款页和结账说明。上线与正式收款单独决定。
