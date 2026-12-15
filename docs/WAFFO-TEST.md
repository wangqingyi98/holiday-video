# Wonderpost · Waffo 本机测试

2026-12-15 根据后台截图，商户申请在审核中，已添加提现账户。两笔手动测试交易没有关联本机订单。正式支付保持关闭。上线前还需核对素材商用授权、平台审核结论、正式发信及公网交付。

## 复现

使用 Node 22.24、pnpm 和 Python 3。在仓库根目录运行 pnpm install --frozen-lockfile，再运行 node --test lib/waffo.test.mjs。该测试自行签名且使用临时数据库，不访问支付平台。没有 Mia 样片时仅用格式占位文件验证流程。

## 连接沙箱

1. 运行 npm.cmd install --prefix .wonderpost/waffo-tools --ignore-scripts @waffo/pancake-cli@0.0.1-rc.8 @waffo/pancake-ts@0.30.0 。使用 .wonderpost/waffo-tools/node_modules/.bin/pancake.cmd login 登录测试环境。
2. 在本机 .wonderpost/waffo-test.json 填写 JSON 对象，store、product、title 分别使用测试店铺 ID、一次性商品 ID 和商品原名。不要提交数据库、密钥、收银台链接或邮件。
3. 运行 node lib/waffo-local.mjs，等提示 ready 后打开 http://127.0.0.1:3196/ 。每个进程复用一笔测试会话。重启后可在命令末尾附上未付款的预览 UUID 恢复未过期会话。
4. 仅用测试卡，测试订单必须为 USD 4.99。仅接受签名有效且匹配本机预览的 test 模式 order.completed。金额、商品、店铺或状态不符会拒绝，含税差额、折扣和其他币种暂不支持。不要因通知缺失重复付款。
5. 运行 python fulfillment/waffo_local.py 查看待审订单。人工检查 .wonderpost/gift31/Mia 下的 video.mp4 和 certificate.pdf 后，运行 python fulfillment/waffo_local.py --approve ORDER_ID，替换为本机列表的订单号。
6. 在 .wonderpost/waffo/outbox 中打开本地邮件，检查两个下载链接。sent 只表示本地邮件已保存。链接七天有效，要求本机服务运行。未接入真实邮件发送、生产 Webhook 或公网下载。
