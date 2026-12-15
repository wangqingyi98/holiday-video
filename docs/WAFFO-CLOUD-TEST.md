# Wonderpost 云端回调实测 · 2026-12-16

仅测试模式。Cloudflare 独立 Worker wonderpost-sandbox-inbox 已部署，Waffo 已登记测试环境 order.completed。当前不需要本地 CLI listen。正式网站、正式商品和生产回调未改动。

## 这次验证了什么

- Waffo 测试商品已改为 7 个名字、6 种固定口播、35 秒 MP4 和匹配 PDF。网页核验单次 US$4.99。未修改线上正式商品。
- 先在本机选择 Mia / effort，再打开测试收银台。付款前停止本地进程，确认 3196 端口没有监听。使用沙盒快速填充模拟付款。
- 北京时间 00:59:54 收到 Waffo 通知。Cloudflare 验证平台测试公钥、时间戳、店铺、商品、订单关联、金额和状态。仅将预览编号、订单号、付款编号、事件编号和接收时间写入 Durable Object SQLite。无签名返回 400，未授权查询返回 403。
- 单次同步取回这条通知，来源 cloud，订单进入待审。人工核对片尾和贺卡 Keep Trying 后重复放行，仅一封本地邮件。两个链接均返回 200，文件逐字节一致。未向外发信，未实际关机。
- 对账命令实测正常。5 分钟定时调度未刻意制造一次漏单等待补录。旧版 Oliver 是单独的查账补录，不能作为自动通知成功的证据。

## 本机操作

在仓库根目录运行。依赖 Node 22、Python、已登录的 Waffo 测试 CLI 和本机 .wonderpost 目录中的配置、订单库和库存。不要提交此目录。新电脑仅克隆代码无法还原订单。

- node lib/waffo-local.mjs --cloud 启动本地测试页 http://127.0.0.1:3196/gift/ 。启动同步一次，之后每 30 秒同步未确认订单。每 5 分钟有待确认订单时另起 CLI 查询测试订单和支付记录，不会自动发货。
- node lib/waffo-local.mjs --sync 单次同步。node lib/waffo-local.mjs --reconcile 主动对账。前者取云端验签结果，后者独立查询 Waffo，两种来源分开记录。只接受已有本机选项的订单。
- python fulfillment/waffo_local.py 查看待审订单。审核后执行 python fulfillment/waffo_local.py --approve ORDER_ID 。邮件只写到本地 outbox，下载链接仅本地服务运行时有效。
- node --test lib/sandbox-receipt.test.mjs lib/waffo*.test.mjs 运行签名、重放、错误订单、回调同步和 42 组库存测试。
- 重新构建可运行 node sandbox-worker/redeploy.mjs --dry-run。部署脚本依赖原 Cloudflare 账号及 .wonderpost/cf-tools 下的 Wrangler，不能用裸 wrangler deploy 丢掉绑定。访问凭据在本地 .wonderpost/waffo/cloud.json，云端只有验证哈希。无需在云端保存 Waffo 私钥。

## 正式环境边界

此 Worker 只接收测试通知，不接受正式订单。付款成功也不会自动发信。电脑离线时可以记录已发起的测试付款，但网站尚不提供公网创建订单、审核和交付。上线前仍需单独处理正式环境、退款状态、库存授权和交付时限。
