# 圣诞信工作台 · 2026-12-16

在干净仓库根目录使用 Node 24。无需安装依赖即可生成离线页面。

~~~sh
node sandbox-call/build-studio.mjs
~~~

浏览器打开 .wonderpost/letters/index.html，选名字和场景。页面同时展示原视频英文口播供人工比对。生成命令不覆盖已有文件，第二次可指定另一个路径，例如 node sandbox-call/build-studio.mjs .wonderpost/letters/review2.html 。

| 场景 | 给孩子的回应 |
|---|---|
| help 在家帮忙 | 让家人感觉有人分担 |
| tidy 整理玩具 | 玩具也有自己的睡觉位置 |
| brave 尝试新事物 | 圣诞老人第一次坐雪橇也紧张 |
| effort 坚持努力 | 精灵装错车轮也会再试 |
| eve 平安夜 | 铃声与雪橇的睡前想象，须确认孩子当地 12 月 24 日观看 |
| turns 轮流玩 | 两个精灵一辆火车，给出一句能练习的话 |

## 生成与复核

- sandbox-call/personalize.mjs 的 compose 和 renderGift 接收 name、moment、可选 note 和 christmasEve 布尔值。空留言生成默认信。可选短英文留言以家庭原话引用，补齐句末标点并调整空格，不虚构事实，不改视频。留言过长会提示缩短，不静默截断。平安夜须显式确认。
- 姓名或场景变化会清空留言和审核状态。编辑后须复核才能用页面按钮打印或保存 SVG。浏览器打印选 5×7 英寸、无页眉页脚。空白、错名、隐私、不合适内容和场景矛盾均需人工确认，输入过滤不能代替审核。浏览器打印按钮只是工作提示，没有接入服务器审批。
- 页面不调用外部模型或保存留言到应用数据库。仅在受信设备使用，勿将家庭原话放入仓库。工作台只供内部生成，未接真实订单、邮件、收款或公开前台。没有替换旧版库存 PDF 或修改视频。更换库存前须重新审核并更新交付文件指纹。测试页仍只有原来的 Mia 和 Avery。
- 验收用 node --test sandbox-call/personalize.test.mjs 。复验排版按 [模拟来电文档](PAID-CALL-DEMO.md) 配好 Chrome 与 playwright-core 后运行下方命令。输出目录选全新空目录，避免覆盖。包含 42 份默认 PDF 和一份虚构 Emma 留言示例及截图。未测试真实打印机。

~~~sh
node sandbox-call/check-studio.mjs .wonderpost/letters/index.html .wonderpost/letters/proofs
~~~

本次通过 7×6 份默认信、42 个短留言组合、非法输入与切单重置测试。Chrome 生成的默认 PDF 均为单页 5×7 英寸。正式库存仍待家中验收。
