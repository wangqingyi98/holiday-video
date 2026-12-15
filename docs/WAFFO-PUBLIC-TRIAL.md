# 公网沙盒验收 · 2026-12-16

## 已验证

本次由店主受控测试，未开放正式网站。Cloudflare 独立 Worker 接收面向虚构选项的订单。Waffo CLI 在本机预建一笔测试会话，云端将首个合法选择锁定到该会话，不能重选或覆盖。未在云端配置支付私钥、发信密钥或真实买家邮箱。

- Chrome 中文自动翻译下实测 Emma / Helping at home。已修复浏览器隐藏同源表单来源、选项英文名被自动翻译的问题。
- Waffo 沙盒模拟 USD 4.99，返回原订单标签页刷新后显示已付款待审。Cloudflare 验签后记录，未通过手动对账放行。
- 付款前和付款后未审核时都无法下载。视频音画解码、抽帧及 PDF 核实为 Emma / Santa’s Helper。错误文件被拒绝。按 SHA-256 核对后仅上传这一组。审核后 MP4 和 PDF 分别通过公网下载，哈希与本地一致。
- 仅一封测试邮件经 Resend 发至店主 Gmail。在收件箱中确认了主题、两条独立链接和过期时间。未向收银台填写的虚构邮箱发信。北京时间 12 月 23 日 01:10:29 到期。链接仅凭持有即可访问，勿分享或提交。
- 到期由请求实时拦截，另设按小时清理文件与测试选项的闹钟。到期拦截在本地模拟验证，未等到实际到期。支付回执仍独立保留。
- 测试会话和选择页有效期一小时。使用专属测试邀请，不要在公开站点挂链接。

## 重演步骤

在仓库根目录运行。依赖本机 .wonderpost 中的测试 CLI、配置、42 组库存和 Python 交付模块。不要在其他账号直接部署。构建时由 redeploy.mjs 从静态商品页提取样式与目录，生成的文件不提交。

1. node sandbox-worker/redeploy.mjs --dry-run 生成目录并检查构建。node --test sandbox-worker/shop.test.mjs lib/sandbox-receipt.test.mjs lib/waffo*.test.mjs 运行测试。
2. node sandbox-worker/rehearse.mjs prepare NEW_LABEL 创建测试会话，每笔使用新的小写字母数字及连字符标签。node sandbox-worker/rehearse.mjs open NEW_LABEL 后从浏览器地址栏进入 http://127.0.0.1:3197/start 。本机仅负责一次性转入公网，不代理订单或下载。
3. 选择样例，审核选项后用 Waffo 内置测试模拟器付款。回到订单页刷新。node sandbox-worker/rehearse.mjs status NEW_LABEL 查看记录。没有付款记录时检查平台通知日志，不能靠成功页直接放行。
4. 核对库存画面与卡片后执行 node sandbox-worker/rehearse.mjs approve NEW_LABEL Emma-help （换成实际组合），再用 verify NEW_LABEL 验证。重复操作不延长有效期。
5. python fulfillment/cloud_trial.py NEW_LABEL 生成草稿并校验公网文件。仅在该封邮件获授权后才追加 --send-to-owner。旧测试不要重复发送。

## 距离正式营业

测试建单需预分配会话，审核、上传、发信由本机操作。生产环境还需按需创建结账会话、关联已验证的真实收件人、退款撤销下载、异常订单对账和重发流程。未对正式商品、生产支付或 trywonderpost.com 做改动。Muse 商用及来源凭证问题仍未解决。
