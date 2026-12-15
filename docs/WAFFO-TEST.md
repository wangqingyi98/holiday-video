# Wonderpost · Waffo 本机测试

2026-12-15 根据后台截图，商户申请在审核中，已添加提现账户。两笔手动测试交易没有关联本机订单。正式支付保持关闭。上线前还需核对素材商用授权、平台审核结论、正式发信及公网交付。

## 12 月 15 日晚实测通过

本机新建的 Mia 测试订单完成 US$4.99 模拟付款。Waffo CLI 转发的 order.completed 通知通过签名、测试环境、店铺、商品、金额及预览关联检查，服务返回 HTTP 204，生成一条待审核记录。

审核前视频链接返回 404。检查样片画面、视频解码和 PDF 后人工放行，重复执行只留下 1 封本地邮件。从邮件解析出的 MP4 和 PDF 链接均返回 200，下载内容与原件逐字节一致。本次使用已有 Mia 样片，没有按单生成新视频。

下一步核验正式发信域名，准备受控测试邮箱和公网测试下载，再测试手机收件。尚未向外发信或部署公网交付。生产支付保持关闭。

## 复现

使用 Node 22.24、pnpm 和 Python 3。在仓库根目录运行 pnpm install --frozen-lockfile，再运行 node --test lib/waffo.test.mjs。该测试自行签名且使用临时数据库，不访问支付平台。没有 Mia 样片时仅用格式占位文件验证流程。

## 连接沙箱

1. 运行 npm.cmd install --prefix .wonderpost/waffo-tools --ignore-scripts @waffo/pancake-cli@0.0.1-rc.8 @waffo/pancake-ts@0.30.0 。使用 .wonderpost/waffo-tools/node_modules/.bin/pancake.cmd login 登录测试环境。
2. 在本机 .wonderpost/waffo-test.json 填写 JSON 对象，store、product、title 分别使用测试店铺 ID、一次性商品 ID 和商品原名。不要提交数据库、密钥、收银台链接或邮件。
3. 运行 node lib/waffo-local.mjs，等提示 ready 后打开 http://127.0.0.1:3196/ 。V2 仅对相同名字和场景在五分钟内复用本机未付会话。请先看 [V2 测试记录](WAFFO-V2.md)，下文旧版 Mia 操作仅供历史参考。
4. 仅用测试卡，测试订单必须为 USD 4.99。仅接受签名有效且匹配本机预览的 test 模式 order.completed。金额、商品、店铺或状态不符会拒绝，含税差额、折扣和其他币种暂不支持。不要因通知缺失重复付款。
5. 运行 python fulfillment/waffo_local.py 查看待审订单。人工检查 .wonderpost/gift31/Mia 下的 video.mp4 和 certificate.pdf 后，运行 python fulfillment/waffo_local.py --approve ORDER_ID，替换为本机列表的订单号。
6. 在 .wonderpost/waffo/outbox 中打开本地邮件，检查两个下载链接。sent 只表示本地邮件已保存。链接七天有效，要求本机服务运行。未接入真实邮件发送、生产 Webhook 或公网下载。

## 域名发信与手机交付测试

第一轮用邮件附件交付已审核的 Mia 文件，手机可直接保存，不依赖本机监听。附件保存后无法撤回，没有链接有效期。公网限时下载需另验。

- 保留 Cloudflare 根域收信 MX 和 SPF。按 Resend Domains 为当前账号生成的实际记录核对。此次 Cloudflare 授权预览为 send 和 rsend 两条 CNAME、resend._domainkey 一条 TXT。不要另加同名 MX 或 TXT。只启用发信，确认状态 Verified。
- 本机 .wonderpost/resend.key 为受限密钥。域名列表请求返回 restricted_api_key 无法判断发信权限，勿为此扩大权限。使用 .env.local 中配置的本人测试 Gmail，不读取订单邮箱。
- python fulfillment/test_waffo_email.py 只用模拟请求。python fulfillment/waffo_email.py ORDER_ID 默认只组装邮件和检查审核指纹。确认发信域名及收件人后，追加 --send-to-owner 才会调用 Resend。
- 查看 Resend 投递状态并用手机打开两个附件。sandbox_mail.receipt 仅代表 API 接受请求。遇到未知结果先核对 Resend 记录，禁止改订单号绕过防重。

## 12 月 15 日 22:47 · 正式域名发信测试通过

Cloudflare 已一次性添加上面的 3 条记录，公网 DNS 已查到，根域收信 MX 与原 SPF 保留。Resend 控制台显示域名已验证并可发送。用 support@trywonderpost.com 向本人测试 Gmail 发送了 1 封 Mia 样片测试邮件，Resend 显示 Delivered，Gmail 收件箱可见这封新邮件及 MP4、PDF 两个附件。不要重复发送。

待本人用手机实测新邮件附件能播放和打开。本次直接用附件交付，没有部署公网限时链接。Waffo 仍为测试订单，人工审核后单独执行发信，不代表正式订单自动交付。
