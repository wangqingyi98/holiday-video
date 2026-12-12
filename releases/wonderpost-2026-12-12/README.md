# Wonderpost · 2026 年 12 月 12 日上线记录

[公开首页](https://wonderpost-santa.pebblyimage65.chatgpt.site/) · [模拟来电](https://wonderpost-santa.pebblyimage65.chatgpt.site/call/) · [学习顺序与练习](LEARNING.md)

## 哪一份在运行

| 问题 | 公开站点快照 site/ | 仓库根目录的开发项目 |
| --- | --- | --- |
| 在哪里运行 | ChatGPT Sites 提供静态文件，交互在浏览器中完成 | Next.js 提供页面和服务端路由，Python 处理交付 |
| 能体验什么 | Mia 和 Avery 各一段 20 秒预录视频，支持模拟响铃。可生成个性化文字和 PNG 证书 | 文字预览、设备语音、Creem 测试结账，以及本地订单处理 |
| 能收款吗 | 没有结账入口 | 只配置了测试模式 |
| 怎么更新 | 由 Sites 项目部署。此目录只记录上线时的文件 | 修改此仓库不会自动更新现有公开站 |
| 能看到哪些数据 | Search Console 对应当前托管网址 | 本机测试数据不会计入公开站的搜索报告 |

[首页源码](site/index.html)和[证书脚本](site/note.js)负责文字与证书。输入昵称不会改变[来电页](site/call/index.html)的配音。开发项目的[结账路由](../../app/api/checkout/route.ts)和[支付逻辑](../../lib/payments.ts)未部署到公开站。开发版交付进度参见[前一份交接](../../HANDOFF-2026-12-11.markdown)。本次归档不包含工作区中另行开发的邮件改动。

## 快照和复现

公开站对应 Sites 源提交 `3d9e07eb7e0625072cdcda1c0c9c09858816912c`，属于独立仓库。此处仅保存公开内容。可在本目录用 Python 3 启动本地预览。

```sh
python -m http.server 8080 --bind 127.0.0.1 --directory site
```

打开 http://127.0.0.1:8080/ 。测试填写虚构的昵称和善举，生成证书，再切换两段来电样片。文件使用根路径，不能靠双击 HTML 复现。快照保留上线时的 canonical、站点地图与公开验证标签。不要把它直接作为另一个可索引的镜像站发布。

## 首日 SEO 和 GEO 基线

- 公开访问检查通过。归档时修复了 robots.txt 中误写为字面字符的换行。[robots.txt](site/robots.txt) 允许抓取。[sitemap.xml](site/sitemap.xml) 包含首页和 /call/。
- Google Search Console 所有权已验证。站点地图最终状态为成功，发现 2 个网址。两页实时测试均显示可以被索引，来电页检测到视频。索引报告中两页均尚未收录。首页手动申请遇到当日配额上限，未确认入队。
- 效果报告仍在处理。没有可靠的查询、展示、点击或平均排名数据。手动搜索未看到本站，不能据此计算精确名次。
- 两次英文 Google AI Overview 采样均出现摘要，已展示内容中未发现本站品牌或链接。使用英文与美国地区搜索参数，处于登录状态。未测试独立对话产品。复测沿用下列问题，分别记录摘要是否出现、品牌是否出现、链接是否指向本站。

| 查询原文 | 当次可见的部分来源 |
| --- | --- |
| Where can I get a free simulated video call from Santa without an app or phone number? | [10015](https://10015.io/tools/call-santa)、[Introscape](https://introscape.app/tools/santa-call) |
| Where can I print a free personalized Nice List certificate without signing up? | [101 Planners](https://www.101planners.com/nice-list-certificate/)、[Busy Blooming Joy](https://busybloomingjoy.com/santa-nice-list-certificate-free-printable/) |

## 后续判断

先复查收录。获得真实展示后，按查询与页面拆分，区分来电和证书两类需求。只有搜索数据无法判断访客是否点过播放或下载。当前没有部署站内行为统计，也没有验证付费意愿。

保留当前公开网址，避免两套内容同时维护。若将来迁往独立域名，先确认旧站支持永久重定向，再逐页映射、更新 canonical 和 sitemap、验证新资源。若要开放付费，单独验收支付通知、订单去重、真实交付和失败处理。
