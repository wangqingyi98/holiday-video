# Wonderpost 标准礼物试映 · 2026-12-16

[双语脚本](gift-script-preview.html)和[礼物页](../cloudflare-site/public/gift/index.html)共用英文中段。标准版计划单次 4.99 美元，7 个名字和 6 种口播。前三种表扬仅用于确实发生过的事情。平安夜一段限定 12 月 24 日。所有结尾都提到 Mom and Dad。缺少名字、称呼不适用、想换台词时，由监护人发邮件咨询，只描述大致想法，不收儿童资料、附件或付款。暂不承诺定制价格与时间。

## 本地制作

1. 选空目录作为本批次目录，在 raw/ 放入 19 个原始 MP4。开场分别为 mia、avery、oliver、emma、noah、olivia、liam，中段为 help、tidy、brave、effort、eve、turns，轮流玩使用原 closing，其他五个中段分别从自己的最后一帧续拍，使用 closing-help、closing-tidy、closing-brave、closing-effort、closing-eve。都用小写文件名。各 10 秒、24 fps、704×1232、有声。保存原片和来源记录，不入库。
2. 在项目根目录运行 `python fulfillment/batch_stock.py 批次目录`。原片保留，matched/ 存放响度匹配的片段，review/ 以名字和场景区分成片、PDF 与摘要。重复运行仅用于同批次续跑，换原片或改脚本后请另建目录。依赖 Windows 字体、Pillow 和 FFmpeg。
3. 每条成片 35 秒，10 秒开场、10 秒主题、10 秒告别和 5 秒同款卡片。检查第 479 帧与第 480 帧（从零计数）的头部、双手和书本位置。整理玩具保持近景且不闪黑，勇敢尝试在说话前压掉轻微噪声。核对名字、发音、音色、口型、接缝、末尾卡片及 PDF。轮流玩有轻微配乐。自动检查不等于逐条人工验收。
4. 首批只有原 Mia 轮流玩样片获用户认可。新输出为待审稿，不开放支付或自动交付。免费 Mia、Avery 样片独立保留。正式销售前核实生成时适用的 Muse 条款、套餐商用权、素材来源和收款审核范围。

## Muse 提示词草案

Use the supplied Santa reference frame. Keep the camera locked in a vertical medium close-up. Preserve the face, beard, costume, warm fireplace lighting and closed book. Santa looks into the lens, hands resting on the book. Keep a gentle smile and the same warm older American male voice. Start with a brief pause, speak only the quoted line naturally, then rest in the starting pose with lips closed for half a second. No camera movement, music, subtitles, other voices or extra words. Duration 10 seconds.

“[Paste one English line from the preview here]”

## 验证边界

python fulfillment/test_stock.py 使用临时色块和测试音验证三段顺序、缺片拦截、35 秒视频和证书生成，不会调用 Muse。测试无法判断口播是否自然。实际生成次数会受重录和接缝质量影响。
