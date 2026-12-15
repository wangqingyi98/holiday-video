# Wonderpost V2 · 2026-12-16

Waffo 后台显示审核通过。网站尚未开放付款，本次仅在本机运行测试环境。不要把本地收银台发布到公网。

## 验收记录

- 7 个名字 × 6 条固定口播。原件在 D:/ChatGPT/Downloads/Wonderpost-42-v2/review，复制到 .wonderpost/stock/v2/review。每个「名字-场景」文件夹含 video.mp4 和 certificate.pdf。文件哈希见 fulfillment/v2-manifest.json。更换素材必须重新审核，不能自动更新指纹。
- Oliver / brave 经过本地选择页、Waffo 沙盒 Visa 成功模拟，USD 4.99。CLI 监听中断，历史未捕获本单。通过已验证测试账号下的店铺订单和付款记录按外部订单号、订单号、金额及状态核对。查询结果未提供独立商品 ID，商品依据本地建单映射。来源标记 lookup，不能算作真实回调验证。
- 抽查视频画面、片尾和 PDF，人工放行后本地邮件两条链接均返回 200，内容与库存一致。重复放行无重复邮件。未外发。旧 Mia 订单没有场景，不复用。
- 本地模拟覆盖 42 组、84 个文件。签名回调以本地密钥独立测试，含篡改、过期、错误金额和重复事件。下一轮要单独确认 Waffo 实际签名通知自动送达。

## 本机复测

1. 本机需已有测试 CLI 登录、商品配置及上述库存。运行 node --test lib/waffo*.test.mjs，确认矩阵测试未跳过。
2. node lib/waffo-local.mjs 启动后访问 http://127.0.0.1:3196/gift/ 。只用沙盒快速填充。收银台不接收名字或场景。CLI 断线最多重连四次，期间不接受结账。
3. python fulfillment/waffo_local.py 查看待审单。漏通知时运行 node lib/waffo-local.mjs --reconcile，仅核对最近一页已成功且无退款的本地待支付测试单。缺失就停下核对，不重复付款。
4. 检查对应视频及卡片后运行 python fulfillment/waffo_local.py --approve ORDER_ID 。本地邮件在 .wonderpost/waffo/outbox，链接仅本机服务器运行时可用，七天后过期。不要调用旧版发信程序。

## 开卖前

- 目前测试收银台仍写 Nice List 和自由填写事迹。以下为替换稿，未改远端。生产商品需单独核对。

Choose a first name and one of six prerecorded messages. Your gift includes a 35-second AI-generated Santa video (MP4) and a matching printable card (PDF). Santa cannot see, hear or respond to your child. We review both files before emailing them to the adult who ordered. US$4.99 once. No subscription or shipping. Custom requests are separate and are not included in this purchase.

- [Muse 条款](https://muse.ai/terms) 涉及机器可读标识保护。原始 19 段都检出 C2PA 相关字节标识，42 份导出视频均未检出。仅为容器扫描，未验证签名或隐形水印。保留原件，不要直接把原签名移植到剪辑成片。商用与合成流程待确认。以下英文询问尚未发送。

May we sell personalized prerecorded Santa videos made by combining Muse Video clips with a printable card and an end screen? The original MP4s contain C2PA provenance, but we cannot detect the same metadata after editing. Which editing workflow do you support for preserving required AI identifiers and provenance in a composite export? Are additional commercial permissions or disclosures required?

- 等素材许可及标识处理明确后，再验证生产商品、退款和交付时限、公网验签、付款与选项绑定、人工审核、发信及手机端收件。
