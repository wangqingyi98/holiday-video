# 12 月 16 日 · 购买页私有验收

**后续更新**　以下介绍原静态预览。优先使用[新版联调购买页](https://wonderpost-order-desk.pebblyimage65.chatgpt.site/shop/)，模拟订单已接入[店主工作台](ORDER-DESK-1216.md)，新增试听确认、发音转定制、使用教程和 13 条问答。旧站未替换。

[手机预览](https://wonderpost-call-test-7f810d0.pebblyimage65.chatgpt.site) 使用原测试站的所有者权限。北京时间 12 月 19 日零点起页面提示过期。此为前端展示时限，站点未自动删除。用虚构信息，打开声音，保持网页在前台。

0. 首屏 Try a free call & letter 直接跳到个性化区。先选 Mia 或 Avery，点名字下的 Hear Santa say… 直接试听，关闭后选场景，可写一句虚构故事。点 Try the call & letter free，接听、拆信、点 Continue with this gift。核对返回原配置、无需登录产品或下单、可以重试。仅测试站本身要求所有者登录。体验视频为固定 Mia 或 Avery，仅信件使用选择项。未生成新视频。正式开放后可比较免费体验开始、接听、拆信、继续、下单的比例与活跃停留时长，本次未上线分析代码或收集儿童资料。

1. 点 Play Mia’s sample 体验 20 秒来电。单份 $4.99，选 Emma 和在家帮忙，输入 Emma helped set the table. 展开信件并试打印，再模拟下单。
2. Family set 选两个不同名字，切换检查独立场景和留言。$7.99 比两份单买少 $1.99。在确认页返回修改一份，再提交。测试收件箱分别打开两封信，第二份使用 Avery 样片，接听后核对信件。
3. Custom 输入 Sophia、短台词和贺卡留言，核对台词与信件是两个字段。$9.99 起仅演示询价。平安夜场景需要确认 12 月 24 日使用。
4. 记录最难理解的一步、声音、交付内容是否符合预期。重点观察能否分清标准版仅改信件与定制可申请改口播。

## 边界

单份和家庭均为浏览器模拟，测试编号仅用于页面展示，没有后端建单、支付、真实发信或自动生成视频。计划正式版每份 35 秒，演示只有两条 20 秒公开样片。仅播放严格同名的录音。选 Emma、Oliver、Noah、Olivia、Liam 或无匹配定制名时仅提供信件预览。样片不包含客户故事，拆信和确认页使用实际选择。换姓名会清除该份旧留言，切换场景清除留言并重置平安夜确认。只用虚构资料，勿加入学校、地址等。旧来电测试站首页已更新为本页面，正式站及库存不变。

## SEO 与 GEO

英文标题、描述、H1、价格及节省金额、模拟通话边界和常见问题都位于静态 HTML，FAQPage 数据与可见问答来自同一文件。测试站始终 noindex。正式发布前另行确认授权、价格、真实履约、退款和隐私，去掉测试描述、过期逻辑及测试标识，替换为获准的正式页面地址、canonical、站点地图和内链。不得将整个沙盒直接上线。上线后再用 GSC 与实际 AI 引用验证，不承诺摘要或排名。尚未接用户埋点。

## 复验

Node 24 在仓库根目录运行 node sandbox-store/build.mjs ，默认输出 .wonderpost/store。按 [来电测试](PAID-CALL-DEMO.md) 配置 CHROME 和 PLAYWRIGHT_MODULE。运行 node sandbox-store/check.mjs 自动启动并关闭本机 HTTP 服务。测试时间为预览有效期内，过期后仅为新的独立演示重新设定截止时间。测试覆盖 390×844、320×568、1280×820，核对 FAQ、模拟订单、家庭切换、改稿、单页 PDF、样片接听与跳到片尾拆信、询价、输入错误和不发起外部请求。真实手机声音需另测。

## 回家接入七个 10 秒开场

先在独立目录核对 raw 下的 mia.mp4、avery.mp4、oliver.mp4、emma.mp4、noah.mp4、olivia.mp4、liam.mp4。只读取七个文件并原样复制，不转码、不取中段、不上传、不改变正式素材。仅在本机生成，路径示例中的批次目录替换为实际位置。

~~~sh
node sandbox-store/build.mjs .wonderpost/opening-preview "批次目录/raw"
node sandbox-store/check.mjs .wonderpost/opening-preview --seven
~~~

使用上文的 Chrome 测试环境，在有效期内运行。缺片、头部格式异常或重复文件会阻止构建。自动测试检查路径、时长和浏览器播放，不能识别实际喊出的名字。人工逐条听完，检查读音、口型和音量，避免文件错标。未核验前不要将本地输出部署至线上。默认构建仅用两条公开样片。单测 node --test sandbox-store/openings.test.mjs 只使用文件标记验证七个映射。
