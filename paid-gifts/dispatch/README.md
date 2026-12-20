# 交付服务操作手册

**2026 年 12 月 20 日 15:08:47（北京时间）已开启四语新标准订单的自动交付。** 定制和异常按[接单手册](../../docs/ORDERS-LIVE.md)处理。店主测试入口关闭。不要重发历史测试信或补发历史订单。

[本次上线、验证范围和切换时间](../../docs/DELIVERY-1220.md)

[验收结果与复看编号](../../docs/DELIVERY-1218.md) · [桌面交付台](../README.md)

## 先看状态

在持有原密钥的 Windows 用户下从项目根目录运行。密钥放在本机被 Git 忽略的私有目录，操作令牌用 Windows DPAPI 保护。不要通过聊天、命令参数、Git 或工单传递订单号、邮箱、密钥、链接或邮件草稿。命令会在交互终端中隐藏订单号和邮箱输入。

```powershell
Set-Location paid-gifts/dispatch
python operator_cli.py status
python operator_cli.py inspect
```

- `connected` 说明 D1 的订单与联系人查询可执行。健康检查使用空结果查询。`configured` 只检查绑定和格式。真实发送是否被服务商接受，要看每单回执。
- `live` 是部署配置许可，`active` 是已经开始接收新订单，`since` 是新单起点的 Unix 秒数。两项都关且起点为 0 时维持人工交付。`probeEnabled` 单独控制两种固定测试订单。`counts.test_accepted` 属于店主演练，不能算作营收。
- `lastScan` 是最近一次完成扫描的时间，`alarmAt` 是下次计划唤醒时间，均为 Unix 秒。空闲时隔约一分钟复查，应看到扫描时间推进。上线时 `inventorySize=168` 代表目录条数，实际文件核验用 `verify`。
- `sales.verified` 统计当前付款记录中处于 `paid_review` 的订单。`preCutover` 是其中建单时间不晚于当前启用时间的数量，暂停后切点为 0。`flagged` 对应 `check`，`refunded` 对应已退款。交付状态另看 `counts`，没有记录的类别可能不显示。`accepted` 只证明邮件服务已受理。
- `inspect` 输入 Waffo 正式订单号。请核对原始订单号，避免误用网站的 WP 参考号、收银台号或交易流水号。命令可查单个状态，不能枚举顾客地址。工作台的付款记录与发货状态分开。

## 接管一笔订单

| 看到的状态 | 怎么处理 |
|---|---|
| `untracked` | 先确认订单是否在启用范围内。可能是历史单、尚未扫描或定制单。检查到账、退款、选项、付款邮箱和已寄记录。自动模式下如要改为人工处理，先用 `python operator_cli.py hold` 锁定该单并复查。 |
| `queued`、`sending`、`retry` | 自动任务可能在途。不要同时用桌面台发货。确需接管先 `hold`，等待 `wait` 归零，核对 Resend 的活动和私有寄送记录。停止操作无法撤回已经提交给邮件服务的请求。 |
| `accepted` 或 `receipt=true` | 该单已有发送回执，禁止直接再发。以服务商后台核对投递、延迟或退信。当前密钥只有发信权限，自动查询可能显示 `unavailable`，这不表示投递失败。 |
| `manual` | 查看 `reason`。核对付款及无退款、商品、金额、收件人和有无在途或已寄邮件。异常未排除时不要交付。单人应有 2 个文件，家庭应有 4 个文件。 |
| `revoking`、`revoked` 或已退款 | 不再发信。核对两份链接均失效。仍在撤销时查服务状态并等待重试。人工交付的订单用原桌面台撤销。已下载文件无法远程删除。 |

**人工准备草稿**。只有在确认付款有效、地址正确、从未发出且没有待确认的发信请求之后，才可继续。

1. 若 `issued=false`，交付服务尚未尝试发布链接。确认已转人工或处在人工模式，按[桌面流程](../README.md)使用原单号。部分暂存文件不能作为可交付凭据。
2. 若 `issued=true`，发布可能已成功。对于 `manual`、无回执、等待期结束、未退款且未到期的标准订单，运行 `python operator_cli.py draft --checked-unsent`，按提示输入原始单号和付款邮箱。命令核对订单与邮箱摘要、原到期时间、每份线上文件的哈希，在生成前再核对一次订单，仅在私有目录创建 `gift.eml` 草稿。不会自动发送、重新发布或延期。
3. 若草稿验证未通过、邮箱变化、已存在回执、同单号有冲突或网站状态有疑问，停在人工核实。不要另造订单号绕过检查。确认无误后由店主从客服邮箱交付，私下登记时间。不要在 GitHub 中记录处置明细。
4. 对云端已发布且需要撤销的单子，确认原因与订单后才使用 `python operator_cli.py revoke`，再用 `inspect` 核实。该动作针对整单，家庭两个入口一起失效，不会向支付方发起退款。

## 启用与回滚

本节用于后续变更。**生产运行时为 `LIVE=on`，仓库的安全默认值仍是 `LIVE=off`。** 重新部署默认配置会暂停自动处理。正常运行时不要重复启用。只拉取代码或运行离线测试不会改变生产开关。

- 在已获授权的恢复操作中，以 `--var LIVE:on` 部署此独立服务。确认服务绑定和密钥仍在、`probeEnabled=false`，执行 `verify` 核对库存，并按实际启用时间划分人工单。确认 `since=0` 且需要重新启用时，才执行 `python operator_cli.py enable --confirm new-paid-orders-only`。用 `status` 确认 `active=true`。同时切换桌面台为人工异常接管，避免并行发货。
- 以 D1 的启用时间为准，仅接纳严格晚于该秒新建且付款校验成功的标准订单。旧单、同秒订单、暂停期间创建的订单以及此前已创建但后来付款的单都留给人工。重新启用不会补发。
- 紧急暂停先执行 `python operator_cli.py pause`，用 `status` 确认 `active=false`、`since=0`。在途订单需核对 Resend，未完成任务转人工。已自动发布的有效链接继续检查退款。随后可部署仓库默认的 `LIVE=off` 版本，确认 `live=false`、`active=false`、`probeEnabled=false`。如需恢复代码，只回滚独立交付服务，保留两个 Durable Object、原密钥和交付服务。不要回滚 Pages、改动收款状态或删除库存。

## 服务边界

- `wonderpost-dispatch` 复用存量 `wonderpost-delivery` 的服务绑定和签名格式。每个 WB 编号有独立的私有库存对象。上传前、存储后回读和下发时比对清单，外部接口不提供库存原件下载。
- 付款入口继续由[原站](../../cloudflare-site/payments.mjs)验签并检查商品、选项、金额、税费、币种及状态。派送端的 D1 代码只有 SELECT，绑定本身并非数据库层只读授权。订单状态和首访归因不改。交付台账独立记录订单、选项摘要、每个子项的文件哈希、尝试次数和回执，不存邮件正文或完整收件地址。
- 开启时用 Durable Object 闹钟轮询，空闲约 60 秒，积压时约 5 秒。按数据库更新时间和参考号分页，每批最多 30 条，避开仍在写入的最近两秒。每轮最多发送一单。每轮发送前检查待撤销任务。正常暂停后只要还存在有效的已发布自动订单，就会继续核对撤销。
- 单人只接收一个有效选项，家庭要求两个不同姓名。先查齐所有文件，再按原顺序暂存、整单发布、逐个回读，最后复查订单才发一封邮件。缺件、错配、异常联系人、定制或状态不明均不能自动发出。定制询价沿用原有人工渠道。
- 相同订单复用令牌、到期时间、邮件正文和[邮件幂等键](https://resend.com/docs/dashboard/emails/idempotency-keys)。临时故障按至少 30、120、600 秒退避，合计最多 4 次，超过 6 小时转人工。明确拒收、正文变化或超过限制也转人工。回执只证明邮件服务已受理，投递仍看后台。30 天链接过期或撤销后失效。

## 复测与维护

本地测试需要 Node.js 22、Python 3.11 或更高、requests、Pillow、PyMuPDF、NumPy、FFmpeg、原字体、Waffo SDK、Playwright、Chrome、Wrangler 和 Miniflare。原始批次、库存、凭据和生成的模板都不随 Git 分发。请在持有私有库存的电脑上运行。设置 `CHROME`、`PLAYWRIGHT_MODULE`、`WRANGLER_JS`、`MINIFLARE_MODULE` 为对应程序或模块的路径。下面从仓库根目录开始，`WP_BATCH` 指批次目录，包含 matched 和 review 两个子目录。

```powershell
python paid-gifts/audit_stock.py $env:WP_BATCH
python -m unittest discover -s paid-gifts
node paid-gifts/verify-batch.mjs
node paid-gifts/compat-test.mjs
Set-Location paid-gifts/dispatch
python make_templates.py
python test_recovery.py
node test-catalog.mjs
node test-flow.mjs
$bundle = Join-Path $env:TEMP 'wonderpost-dispatch-check'
node $env:WRANGLER_JS deploy --config wrangler.jsonc --dry-run --outdir $bundle
$worker = Join-Path $bundle 'worker.js'
node test-cloud.mjs $worker
node test-cloud.mjs $worker --local-alarm
foreach ($lang in 'en','es','de','ja') {
    node test-cloud.mjs $worker --all-stock $lang
    if ($LASTEXITCODE) { throw "Stock test failed for $lang" }
}
```

上述 test-cloud 测试运行隔离的本地 Worker，邮件、订单和密钥均为测试替身。需要核对现有私有云库存时单独运行 `python operator_cli.py verify`，它只读校验，缺少文件时不会上传。授权维护时才可用 `seed` 按清单补齐缺件。不要覆盖当前密钥，轮换交付密钥会影响历史链接的重建。
