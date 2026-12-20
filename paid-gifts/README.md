# Wonderpost · 付款后交付

> 12 月 20 日更新。北京时间 15:08:47 后新建并通过付款校验的四语标准单，已由[独立云端交付服务](dispatch/README.md)自动处理。店主测试入口关闭。桌面台用于定制和核实后接管的例外订单。先查原单发信回执和链接状态，避免重发或改变过期时间。

由店主在家里的 Windows 电脑操作。先看[接单与核款步骤](../docs/ORDERS-LIVE.md)。这套程序不会访问 Waffo、生成付款链接、发邮件或退款。正式店铺、公开网站和旧的沙盒回调服务独立运行。

## 12 月 20 日 · 四语言库存

英语选择码保持原样。西班牙语、德语、日语各有 42 套，完整选择码分别以 `-ES`、`-DE`、`-JA` 结尾。工作台按选择码从本机私有目录 `.wonderpost/stock/i18n-v2/review` 取件，用 `stock-v2-languages.json` 校验名字、故事和三个文件的内容。成片、卡片或字幕有一项不匹配，暂停交付。家庭套装只支持一种语言。定制单选择的语言只影响邮件和来电页，需手工提供相应视频和 PDF。定制单由店主手动交付。

在仓库根目录用 `python -m unittest discover -s paid-gifts`、`node paid-gifts/compat-test.mjs` 和 `node paid-gifts/check-localized-letters.mjs` 检查选择码、草稿和来信布局。浏览器脚本沿用项目的 Playwright 与 Chrome 配置。脚本不连接真实订单或向顾客发信。

## 手动处理定制或异常订单

标准单用原始 Waffo 订单号先查云端台账。确认后，工具只会为尚未跟踪的单子登记人工接管。已交由云端处理的订单不会被抢占。已转人工且未发、未撤销、未发布、无需等待的单子可继续。云端状态读不到、已有回执、在途、退款或已尝试发布都会中止上传。遇到此类情况按[接管单笔订单](dispatch/README.md)处理。

1. 打开 D 盘 ChatGPT 的 Downloads 目录里的 **Wonderpost-Delivery** 快捷方式。也可在仓库根目录运行 `python paid-gifts/desk.pyw`。必须使用持有库存、订单记录和本机密钥的原 Windows 用户。
2. 在正式交易中检查支付成功且未退款，逐项比对金额、币种、商品、订单号和支付邮箱。在交付台填写该订单号和成人购买邮箱。同一邮箱有多笔交易时，先确认每个订单号对应的选项。
3. 单人版填一个编号，家庭版填两个不同名字的编号。定制版需手工选已核对并有权交付的 MP4 和 PDF，另填最多 24 个字符的名字或昵称。支持拉丁字母，日语也可用假名或汉字。文件大小限制为视频 25 MiB、卡片 5 MiB。定制只核格式和大小，姓名、发音、内容及授权由人核对。报价和实际收款也须另行核实。
4. 核放行信息，勾选已核款，点「上传并生成邮件草稿」。核对弹窗再继续。上传慢时避免另开窗口。传输失败用原编号、订单号、邮箱和原文件重试。相同订单换邮箱或文件会被拦截。家庭版等四份文件全部就绪才开放。
5. 点「打开草稿」核对收件人、标题和每个孩子的三个入口。确认从客服邮箱发给核对过的成人。邮件应用不支持 .eml 草稿时，可选「复制邮件正文」粘贴到邮件中，另填收件人和主题。清空剪贴板并在私有订单记录中登记发送时间。程序不会自动发送或检测邮件是否到达。
6. 补发先用原订单号「查找草稿」。退款、内容有误或链接泄漏时，手动「撤销链接」并确认成功。桌面撤销不触发退款，手动上传的礼物退款后须另行撤销。云端自动交付的订单由派送服务处理退款通知。整单的所有在线文件和来电一起失效，已保存的副本仍在。撤销中断时按原单号重试。已撤销或过期的原单号不能直接重新放行。

## 顾客收到什么

每份礼物提供 Start Santa’s Call、Download Video 和 Download Keepsake Card。手机浏览器内开声音、选立即或延迟 10 或 30 秒、点 Start the surprise，保持页面在前台。收到模拟来电后点 Accept，视频结束后可打开信封或重播。设备静音或浏览器限制可能导致铃声不可闻。不会打真实电话、使用摄像头或麦克风。关闭浏览器后不会继续呼叫。

来电页按名字和场景显示一封信，定制采用通用星光主题并显示名字。它和单独下载的 PDF 纪念卡、公开体验页留在家长设备上的自填信分别独立。离线 MP4 不含铃声和接听按钮。链接在首次生成时开始计时，30 天后失效，邮件写明 UTC 截止时间。任何获得链接的人都能访问对应的礼物，请勿转发。

## 手机打不开时

- 12 月 17 日更新，独立交付服务版本 `bcb92cf1`。链接丢失末尾斜杠时会跳转至同一份礼物，增加了旧浏览器高度、JavaScript 功能和加载失败的兼容处理。家庭版原有入口不变。新生成的邮件会提示家长使用手机自带浏览器。先前已经生成的草稿保留原文。
- 当前实机反馈为系统浏览器可以打开，手机相机扫码后经夸克或复制到手机 Chrome 未能加载，具体原因未定。电脑 Chrome 的手机尺寸测试不能替代这两款手机浏览器的复测。
- 若用户仍打不开，请对方用同一浏览器单独打开[交付域名的公开头像](https://wonderpost-delivery.reeeevw0722.workers.dev/santa.webp)。头像也打不开，优先排查连接、域名是否可达或浏览器提示。头像能显示，再核对完整来电链接和页面文字。请勿索取包含完整私密链接或二维码的截图。
- `node paid-gifts/compat-test.mjs` 离线模拟旧网页功能、网络失败、重试、过期和脚本不可用。与下方浏览器测试使用相同的 Chrome 和 Playwright 设置。

## 运行和维护

- Worker 为 `wonderpost-delivery`。私密链接属于交付服务，公开礼物页和支付完成页不会自动找回购买内容。访问根路径返回 404 属于预期行为。过期后页面会显示失效提示，详情、视频和卡片返回 404。
- 每单独立存储。服务收到名字、场景、成片、PDF、有效期和校验数据，不传原始交易编号或邮箱。浏览器使用单份礼物链接。上传中的内容约 24 小时后清理。已发布内容设到期清理任务，读取时也检查截止时间。撤销删除文件和清单，保留约 31 天的撤销标记。
- 本地 `.wonderpost/live-delivery/` 包含 Windows DPAPI 密钥、订单状态和明文草稿，限店主访问，不得提交、发给顾客或公开分享。草稿含真实邮箱和私密链接，到期后应按业务需要清理。先保护好原机资料，丢失密钥或订单库会影响撤销和查找。GitHub 克隆不带这些资料。库存依赖 `.wonderpost/stock/v2/review/` 及 `fulfillment/v2-manifest.json`。
- Windows Python 3.12、Tk、requests。首次配置才使用 `python paid-gifts/credential.py --init`，现有环境不要重建密钥。仅部署验证值，不向前端或命令行传入管理密钥。仅允许四个静态文件进入 ui 目录。仓库根目录下，使用已获权限的 Wrangler 更新独立服务时，可按下面的 PowerShell 步骤操作。

```powershell
$wrangler = (Resolve-Path '.wonderpost/cf-tools/node_modules/wrangler/bin/wrangler.js').Path
$hash = python paid-gifts/credential.py
if ($LASTEXITCODE -ne 0 -or $hash -notmatch '^[a-f0-9]{64}$') { throw 'Missing credential' }
$assets = Get-ChildItem paid-gifts/ui -File -Force -Recurse
if ($assets.Count -ne 4 -or ($assets | Where-Object { $_.Name -notin @('index.html','app.js','style.css','santa.webp') })) { throw 'Check UI assets' }
node $wrangler deploy --config paid-gifts/wrangler.jsonc --var "ADMIN_HASH:$hash"
```

## 验证

- 运行 `python -m unittest discover -s paid-gifts` 检查邮件和交付状态，运行 `python fulfillment/gift_pick.py --check-all` 核验库存。
- 用独立的本机模拟器测试传输、分段读取、过期和撤销。下列固定测试值仅供本地回环地址使用，切勿部署。先在第一窗口启动，再在第二窗口运行 `python paid-gifts/smoke.py`。

```powershell
$devHash = python -c "import hashlib;print(hashlib.sha256(b'q'*43).hexdigest())"
node .wonderpost/cf-tools/node_modules/wrangler/bin/wrangler.js dev --local --ip 127.0.0.1 --port 8643 --config paid-gifts/wrangler.jsonc --var "ADMIN_HASH:$devHash"
```

- 公网演练会发布已公开的虚构样片，不用顾客资料、不购买、不发信。`python paid-gifts/rehearse.py make family single custom`。私密演示留在 `.wonderpost/delivery-qa/`。家庭版浏览器测试使用 `node paid-gifts/browser-test.mjs`，设置 PLAYWRIGHT_MODULE、CHROME 和 QA_DIR 分别指向 playwright-core、Chrome 程序和临时截图目录。运行 `python paid-gifts/rehearse.py withdraw single custom` 可撤销两档，家庭版演示用完再单独 withdraw family。撤销会使对应的本机演示副本失效。
