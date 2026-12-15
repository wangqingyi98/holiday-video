# Wonderpost 首批口播备货

首轮对比 Mia 的两种玩具留言。开场只叫名字，结尾交代还要送礼物，邀请孩子把愿望告诉爸爸妈妈，也听听他们说的话，均不评价孩子。turns 是邀请轮流玩的任务卡，不假设孩子曾经分享或表现不好。toy 是表扬已发生的分享，附好孩子证书。家长可以先听孩子名字的读音，再选一项鼓励任务或确实发生过的善举。首批名字沿用现有示例，尚无销量依据。找不到名字或小事就回免费样片，不接受自由输入或收费。现有 Avery 堆雪人的固定样片仍单独保留。

## 制作顺序

1. 打开 [双语脚本](gift-script-preview.html)，选 Mia 和鼓励轮流玩。用同一张已选的圣诞老人参考帧、同一语音设置录制 mia.mp4、turns.mp4、closing.mp4。先只做这三段。若平台不能固定音色，先逐段试听，明显不同就停止扩录。
2. 每次只替换下方最后一行的英文台词。保存原片和对应生成记录，另存剪辑副本。每段目标 10 秒、24 fps、704×1232，有音轨。不要为了时长截掉词尾。
3. 将三个剪辑副本放入 .wonderpost/stock/clips/，运行 python fulfillment/stock.py Mia turns。输出在 .wonderpost/stock/review/Mia-turns/，含 MP4、PDF 和文件摘要。脚本拒绝覆盖旧稿。Windows 需要 Pillow、FFmpeg、Georgia、Arial 和 Edwardian Script 字体，沿用本机 gift31.py 的配置。
4. 重点听第 9–11 秒和 19–21 秒，检查音色、语速、响度、口型以及手和书的位置。结尾证书保留 5 秒，检查视频和 PDF 的名字与善举。通过后只补 toy.mp4 即可对比表扬版。再补 avery.mp4、story.mp4、table.mp4，逐一验收八种组合。每加一个名字只需要一段开场，但四个组合都要复核。
5. 现有 20 秒片段首段同时提到名字和具体事情，不纳入新片库。新稿均为待审，不直接进入旧订单或支付流程。正式销售前仍需核实生成时适用的 Muse 条款、套餐商用权和素材来源。若未确认，不上架。

共用结尾 closing.mp4 面向使用 Mom and Dad 称呼的家庭。录制前先自然试读，若 10 秒太赶，优先保留告别、说愿望与祝福。后续可为其他照护人补录通用结尾。

## Muse 提示词草案

Use the supplied Santa reference frame. Keep the camera locked in a vertical medium close-up. Preserve the face, beard, costume, warm fireplace lighting and closed book. Santa looks into the lens, hands resting on the book. Keep a gentle smile and the same warm older American male voice. Start with a brief pause, speak only the quoted line naturally, then rest in the starting pose with lips closed for half a second. No camera movement, music, subtitles, other voices or extra words. Duration 10 seconds.

“[Paste one English line from the preview here]”

## 验证边界

python fulfillment/test_stock.py 使用临时色块和测试音验证三段顺序、缺片拦截、35 秒视频和证书生成，不会调用 Muse。测试无法判断口播是否自然。实际生成次数会受重录和接缝质量影响。
