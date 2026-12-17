# Wonderpost · 转化事件记录

## 2026-12-17 · 订单工作台已接入正式站转化

[打开私有后台](https://wonderpost-order-desk.pebblyimage65.chatgpt.site/) 并展开「正式站转化」。可按今天、近 7 天、近 30 天（UTC）和来源筛选，展开且页面可见时每两分钟更新。七类动作统计及入口对比只读 production，排除 preview。咨询是邮件按钮点击，订单列表仍是模拟数据，不能推算成交。14:36 北京时间登录刷新成功，暂无记录。

正式站 Pages 8aeef374，代码 3a6ec98。GET /events 仅向持有只读凭据的工作台服务端返回最近 30 天汇总，匿名和错误凭据均 403。POST 原采集逻辑保留。后台源码另存于私有 Sites 版本 c0633ae，/ops/report 使用站点登录保护和 WP_REPORT_READER 运行时密钥。保持站点仅店主可见，勿将密钥提交代码或传入浏览器。


## 2026-12-17 · 免费体验后可继续选购

[预览站](https://gift-preview-1217.trywonderpost.pages.dev/) · [代码 c9805d9](https://github.com/wangqingyi98/holiday-video/commit/c9805d9d6297f6fa8b597214768b6ad4280d157c)。证书结果和来电结束页保留原免费功能，新增面向家长的单人视频入口，显示 $4.99，点击先去免费试听选择区。七个已有名字按忽略大小写精确匹配，只在当前标签中临时传预设序号，最长使用窗口一分钟。未匹配时显示七个可选名字入口。证书善举不会进入视频。首页与 /gift/ 的 16 组 FAQ 同步到 JSON-LD。

### 如何查真实计数

Cloudflare 控制台 → D1 → wonderpost-funnel-2026 → Console，执行下方 SQL。日期为 UTC，preview 包含验收模拟流量，正式站只看 production。

```sql
SELECT day,entry,source,event,sum(hits) AS actions
FROM funnel WHERE scope='production'
GROUP BY day,entry,source,event ORDER BY day DESC,entry,source,event;
```

- certificate_created 为生成证书。certificate_downloaded 是点击保存 PNG，不保证用户实际保存文件。来电页亦有独立保存按钮。
- call_answered 为点击接听，call_completed 为接听后播放至结尾，不含直接预览、重播或提前挂断。
- gift_cta_clicked 为点击新推荐，name_preview_played 为开始播放短名字片段，order_inquiry_started 为点击订单或定制邮件按钮。无法据此证明发信、付款或独立顾客数。
- 按 entry 区分 certificate、call 和 home，source 为宽泛来源，Pinterest 参数可识别。无访客级串联、无儿童资料。浏览器隐私偏好、断网、重复点击或机器人会影响次数，不能作为订单账本。
- 后续发布从 cloudflare-site 运行 Wrangler Pages，保留 wrangler.toml、functions 和 public/_routes.json。不要只拖拽 public。check-funnel.mjs 对预览站真实上报，对生产站拦截计数请求，测试禁止实际唤起邮件。

正式版本 cb237ce4。两轮预览共写入 18 次动作，正式域名已验证 D1 绑定和非法输入拒绝，生产浏览器测试拦截 9 次模拟事件，不写入正式计数。
