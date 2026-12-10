# AI 魔法祝福与来电矩阵站：10 天上线与支付闭环执行蓝图

> **项目定位**：中性品牌矩阵站（圣诞节首发验证闭环 → 节后平滑扩展全年常青词）  
> **核心体验**：网页模拟 FaceTime 来电（免费病毒钩子）+ 预制高清分镜与 AI 语音插名合成视频 + 《Nice List》官方证书（混合定价交付）  
> **目标周期**：10 天内完成建站、部署、GSC 收录申请与真实支付链路跑通

---

## 一、 商业定调与域名规划

### 1. 品牌与域名命名原则
因为路线已锁定为 **“圣诞首发 + 节后转常青矩阵”**，域名**绝不能出现 `santa`、`christmas`、`xmas` 等单一节日词**，建议从“魔法、来电、祝福、故事”方向选取简洁好记的 `.com`（次选 `.ai` / `.co`）：
* **推荐命名公式**：
  * `Wish` / `Magic` / `North` / `Wonder` + `Call` / `Greet` / `Video` / `Clip`
  * 例如思路：`WishCall`、`MagicGreet`、`WonderCall`、`JoyClip`（购买前检查 `.com` 未被注册且无美国商标冲突）
* **绝对避坑**：不要用 `FaceTime`、`Bluey`、`Elf on the Shelf`（品牌商标词）放进主域名，防止支付审核被拒或收到律师函。

### 2. 混合定价设计（对应 `free` 与 `commercial` 词）
* **Free 免费体验钩子**（承接 `call from santa free`、`fake santa call free`）：
  * 免费体验网页模拟视频来电（支持选 2 个基础场景，不限次触发）；
  * 支持免费生成 **15~20 秒带水印预览版** 定制视频（可试听孩子名字）。
* **单次解锁 Single Video（\$4.99）**（低门槛跑通第一笔成交）：
  * 解锁当前定制的 45~60 秒 1080p 无水印 MP4 高清下载；
  * 附赠 1 份带孩子姓名与专属编号的 **PDF 版《Official Nice List Certificate》**。
* **假日/家庭通行证 Holiday Pass（\$12.99，锚定主推）**：
  * 最多支持 **4 个孩子**，无限次生成定制视频与高清下载；
  * 解锁全部来电场景（包含 `naughty list` 淘气提醒、圣诞夜提醒睡觉等）；
  * 附赠 `AI Bedtime Story` 圣诞主题语音睡前故事生成权限。

---

## 二、 支付通道选型与“零基础 / 家人账号”避坑指南

> [!CAUTION]
> **10 天跑通支付的生命线是 KYC 审核周期与风控红线！** 务必在 Day 1-2 就先部署合规静态页去申请支付，不要等全部代码写完才去提交。

### 1. 零基础个人开发者推荐优先级
1. **首选：Creem (`creem.io`)**（当前中国大陆个人开发者最友好 MoR 平台）
   * **优势**：支持中国大陆个人身份证/护照 + 人脸识别 KYC，审核通常较快（约 1~2 个工作日），支持绑定支付宝直接提现人民币，并由平台代扣全球 VAT/GST。
   * **审核要点**：对 AI 包装站点审核较严，网站顶部与页脚必须声明为独立创意祝福工具，不得冒充官方大牌；必须有完整的 Pricing、Privacy Policy、Terms of Service、Refund Policy 页面。
2. **备选：Paddle (`paddle.com`)**
   * **优势**：老牌合规 MoR 平台，支持个人护照申请，长期抗风险能力强。
   * **注意**：需要完整的英文落地页和基于自有域名的客服邮箱（如 `support@yourdomain.com`，可用 Cloudflare Email Routing 免费转发到个人邮箱），结算需配合 Payoneer / WorldFirst / 港卡。
3. **关于“使用家人账号”的特别提醒**：
   * 如果家人**已经拥有现成且审核通过的海外主体 Stripe / PayPal / MoR 账号**，可以直接复用，但网站页脚、`Terms of Service`、`Privacy Policy` 中的**运营主体名称与联系邮箱必须与该收款账号主体一致**；
   * 如果是借用家人身份**重新注册**个人收款账号，KYC 通常需要**本人配合人脸活体认证**，且后续所有流水、提现和税务归属都在家人名下，务必提前沟通清楚。

### 2. 测试支付防封号铁律
* **严禁使用自己的国内双币/全币信用卡在生产环境（Live Mode）下单自测！** 极易触发反洗钱/欺诈风控导致直接封号。
* 开发与联调阶段**全程使用支付平台的 Test Mode / Sandbox 测试卡**；上线后可用极低金额优惠券测试，或等待真实海外用户下单完成闭环。

---

## 三、 个人电脑 30 分钟极简环境初始化清单

回到个人电脑后，按以下顺序一次性装好基础环境（不要在公司电脑存任何源码和密钥）：

1. **安装基础工具**：
   * 安装 **Git** + **Node.js (v20 LTS 或 v22 LTS)**
   * 安装 **VS Code** 或 **Antigravity**，在终端运行 `npm install -g pnpm`
   * 注册/登录 **GitHub**，新建一个 **Private（私有）仓库**，把本蓝图保存为仓库根目录的 `BLUEPRINT.md`
2. **注册并开通 6 个零门槛/低成本核心账号**：
   * **域名**：Cloudflare Registrar 或 Porkbun（约 \$10/年，支持免费开启 Cloudflare DNS 与免费域名邮箱转发 `support@yourdomain.com`）
   * **前端托管**：Vercel（绑定 GitHub，Push 代码自动部署，个人起步免费）
   * **数据库与鉴权**：Supabase（PostgreSQL，个人起步免费）
   * **音视频对象存储**：Cloudflare R2（**关键优势：10GB 内免费且零出口流量费**，不用担心视频被下载爆破账单）
   * **TTS 语音合成**：OpenAI API 充值 \$5~\$10（`tts-1` 或 `gpt-4o-mini-tts`，单条音频仅约 \$0.01，极稳）或 ElevenLabs
   * **邮件交付**：Resend（免费额度足够每日发货通知，支持绑定自有域名发信）
   * **支付网关**：Creem 或 Paddle

---

## 四、 技术栈、页面架构与 SEO / AEO / GEO 设计

### 1. 闪电技术栈选型
* **框架**：Next.js (App Router, TypeScript) + Tailwind CSS + Shadcn UI
* **视频合成与交付策略（路线 1 最优解）**：
  * **模拟 FaceTime 来电**：纯前端实现！内置 4~6 段 Grok 预制的高清圣诞老人视频片段（存于 R2 CDN）+ 调用 `navigator.mediaDevices.getUserMedia` 开启用户手机前置摄像头做右上角画中画 + 真实来电铃声/震动反馈 + 动态合成并播放带有孩子名字的 TTS 音频。**零视频渲染成本，0 秒延迟响应！**
  * **定制 MP4 视频下载**：
    1. 提前批量预生成 **Top 200 常见英文男女孩名字**的祝福开场音频存入 R2（命中即零成本秒取）；未命中则实时调用 OpenAI TTS 生成该名字片段并回存 R2 缓存（越用越省钱）。
    2. 利用预设多段圣诞老人高清视频 + 前端/轻量 Worker（或 Cloud Run / Render 上的 `ffmpeg` 轻量接口，如单台 \$5 微型 VPS 或 serverless ffmpeg）将“开场 + 孩子名字音频 + 孩子上传的照片/愿望清单图文卡片 + 结尾挥手”合成为 1080p MP4 写入 R2 私有桶。
    3. **证书交付**：使用 `@react-pdf/renderer` 或 HTML Canvas 在服务端/前端瞬间生成可打印的高清 PDF 证书，成本为 0。

### 2. 数据库核心表结构设计（Supabase PostgreSQL）

```sql
-- 1. 预制视频模板表（方便节后扩展生日、牙仙、复活节）
create table video_templates (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,              -- e.g. 'santa-classic', 'santa-naughty-list'
  category text not null,                 -- 'christmas' | 'birthday' | 'tooth_fairy' | 'easter'
  title text not null,
  base_video_url text not null,           -- R2 公开 CDN 地址
  thumbnail_url text not null,
  is_active boolean default true,
  created_at timestamptz default now()
);

-- 2. 常见姓名语音缓存表（省钱+秒级出片核心）
create table name_audio_cache (
  id uuid primary key default gen_random_uuid(),
  normalized_name text not null,          -- 小写去空格，如 'olivia'
  voice_persona text not null,            -- 'santa' | 'elf' | 'birthday_host'
  audio_r2_key text not null,
  created_at timestamptz default now(),
  unique (normalized_name, voice_persona)
);

-- 3. 订单与视频生成任务表
create table orders (
  id uuid primary key default gen_random_uuid(),
  user_email text not null,
  child_name text not null,
  age integer,
  wish_item text,
  behavior_note text,                     -- 乖孩子夸奖 / 淘气提醒内容
  child_photo_r2_key text,                -- 用户上传的头像（可选，24小时自动清理）
  template_slug text references video_templates(slug),
  plan_type text not null,                -- 'single' | 'holiday_pass'
  payment_status text default 'pending',  -- 'pending' | 'paid' | 'failed' | 'refunded'
  payment_provider text,                  -- 'creem' | 'paddle' | 'stripe'
  provider_checkout_id text,
  preview_video_key text,                 -- 带水印试看视频 key
  final_video_key text,                   -- 高清无水印成品视频 key（私有桶，凭鉴权发 Signed URL）
  certificate_key text,                   -- PDF 证书 key
  created_at timestamptz default now(),
  paid_at timestamptz
);

-- 4. 家庭季卡通行证表
create table holiday_passes (
  id uuid primary key default gen_random_uuid(),
  user_email text not null,
  order_id uuid references orders(id),
  remaining_children_slots integer default 4,
  expires_at timestamptz not null,
  created_at timestamptz default now()
);
```

### 3. 全站 URL 矩阵规划（精准对应截图中的低 KD 词 + 节后常青扩展）

| 路由 URL | 唯一 `H1` 规划 | 目标覆盖词（来自截图） | 搜索意图与页面形态 |
| :--- | :--- | :--- | :--- |
| `/` | AI Personalized Santa Calls & Magical Greeting Videos | 品牌词 + 矩阵总入口 | 品牌总览 + 一键进入“免费模拟通话”或“定制视频” |
| `/call-from-santa` | Free Simulated Video Call from Santa Claus | `call from santa`, `santa facetime`, `santa video call`, `ai santa video call` (KD 0, CPC \$9.05) | **交互工具页**：即开即用的网页版 FaceTime 来电体验 + 下方无缝引导定制高清录像 |
| `/santa-video-generator` | AI Santa Video Generator: Create Custom Christmas Messages | `ai santa video generator` (KD 2), `santa video generator` (KD 7), `personalized video message from santa` | **核心转化页**：3 步表单定制视频 → 免费试看 → 解锁 \$4.99 / \$12.99 |
| `/call-from-santa-naughty-list` | Santa Naughty List Call & Friendly Reminder Video | `call from santa naughty list` (KD 11) | **场景分化页**：主打“淘气名单幽默提醒”专属剧本 |
| `/elf-video-maker` | Free Elf Video Maker & Elf on the Shelf Ideas | `elf video maker` (KD 8), `elf on the shelf videos` (KD 9) | **细分爆款页**：精灵主题视频模板（后续可快速补全素材） |
| `/pricing` | Simple Pricing for Magical Holiday Memories | `personalized video from santa free` | 合规透明定价页（支付审核必看页面） |
| `/happy-birthday-video` *(Day 7 占位，节后主推)* | Personalized Happy Birthday Video Generator with Name | `happy birthday video` (KD 0, Vol 5,400), `birthday video message` (KD 0, CPC \$4.99), `happy birthday video download with name` (KD 9) | **节后第一常青主战场**：12 月先上线“预约/基础贺卡版”抢先让谷歌收录，12 月 26 日直接切换为主力功能 |
| `/tooth-fairy-video` *(节后扩展)* | Magical Tooth Fairy Video Message for Kids | `tooth fairy video` (KD 0, CPC \$2.58) | 全年每日均有需求的冷门高转化词 |
| `/ai-bedtime-story` *(节后扩展)* | AI Bedtime Story Generator for Kids | `ai bedtime story` (KD 0), `ai bedtime story generator` (KD 0) | 搭配 Holiday Pass 增强留存 |

### 4. 为未来铺路：Day 8 顺手埋下的 SEO + AEO + GEO 地基
1. **哥飞 SEO 必过清单**：
   * 每个路由独立 `metadata`（`title` 60 字符内放核心词，`description` 155 字符内含行动号召）；
   * 全页严格 **1 个 `H1`**，用 `H2`/`H3` 合理穿插英式/美式变体（`personalized` / `personalised`）；
   * 所有图片/视频缩略图语义化命名（如 `santa-facetime-call-preview.webp`）并填写 `alt`；
   * 使用 Next.js 原生 `sitemap.ts` 与 `robots.ts`，上线当天去 **Google Search Console (GSC)** 验证并手动提交核心 URL 请求编入索引。
2. **AEO（Answer Engine Optimization）直答种子**：
   * 在每个功能页底部，围绕真实问答词（例如 *"How to get a free AI call from Santa?"*、*"What to say in a birthday video message?"*）写 **40~60 词直接给答案的 Q&A**，并由 Codex 自动注入标准的 `FAQPage` 与 `SoftwareApplication`/`Product` **JSON-LD Schema**。
3. **GEO（Generative Engine Optimization）可读性种子**：
   * 在 `public/llms.txt` 放置一份清晰规范的站点说明书，明确写出网站定位、支持的节日视频类型、免费政策、定价区间与隐私保护承诺（**不公开存储儿童照片、24 小时自动销毁**——这是家长和 AI 推荐引擎极其看重的信任信号）。

---

## 五、 10 天分步执行与 AI 提示词包（直接复制使用）

### 阶段 0：素材制备（Day 1 ~ Day 2 · 交给 Grok Bot Pre）

将以下指令直接发给 **Grok Bot Pre**：

```text
我需要为一个面向欧美家长的“AI 圣诞老人定制祝福与模拟来电”网站制作底层高清视觉素材。请帮我生成以下素材（风格要求：温暖、电影级真实感或高品质皮克斯级童话质感、光线柔和、面部表情自然亲切，竖屏 9:16 适合手机 FaceTime 通话视角，以及横屏 16:9 适合贺卡视频）：

1. 6 段 5~8 秒无缝循环/自然动作视频镜头描述与生成提示词（并直接帮我生成视频/首尾帧）：
   - 镜头 A：圣诞老人在温暖壁炉前微笑挥手打招呼（适合开场接通瞬间，不要剧烈张嘴说话）
   - 镜头 B：圣诞老人戴着老花镜，认真翻看一本发光的金色《Nice List 乖孩子大书》，然后惊喜点头微笑
   - 镜头 C：圣诞老人调皮地眨眨眼，微笑着做“嘘/早点睡觉”或“提醒注意表现”的温和表情（用于 Naughty List 提醒）
   - 镜头 D：北极工坊背景，小精灵在远处包装礼物，圣诞老人对着镜头举起热可可祝贺
   - 镜头 E：圣诞老人走向雪橇，驯鹿在身后闪烁铃铛，挥手道别
2. 网站 Hero 封面图（16:9）：温馨圣诞夜客厅，孩子正开心地看着手机屏幕上圣诞老人的视频来电（不出现真实品牌 Logo）。
3. 3 条 15 秒 TikTok/Reels 短视频冷启动脚本：展示家长偷拍孩子接到网页端“Santa FaceTime 来电”时惊喜反应的高情绪钩子脚本与英文口播文案。
```

---

### 阶段 1：合规外壳先上线送审支付（Day 2 · 交给 Codex Plus）

在个人电脑新建 Git 仓库并打开终端后，把以下 Prompt 交给 **Codex Plus**：

```text
请读取项目根目录的 BLUEPRINT.md。现在执行【阶段 1：合规静态官网骨架搭建】，目标是今天部署到 Vercel 并提交 Creem/Paddle 支付平台审核：

1. 使用 Next.js 15 (App Router) + TypeScript + Tailwind CSS + Shadcn UI 初始化项目。
2. 构建高质感、极具圣诞节日氛围但保持品牌可扩展性的首页 `/`（先预留圣诞与常青生日入口卡片）。
3. 必须完整实现以下审核刚需页面，文案使用地道英文：
   - `/pricing`：清晰展示 Free 免费体验、$4.99 Single Video、$12.99 Holiday Pass 三档方案。
   - `/privacy`：明确说明儿童姓名与临时照片仅用于视频合成，24 小时自动删除，绝不用于广告或模型训练。
   - `/terms`：标准独立 SaaS 服务条款（注明为 AI 辅助创意娱乐产品，不冒充任何第三方品牌）。
   - `/refund`：清晰的 7 天内未下载/技术故障退款政策。
   - `/contact`：展示客服邮箱 `support@yourdomain.com` 与联系表单。
4. 创建 `src/app/sitemap.ts`、`src/app/robots.ts` 和 `public/llms.txt` 初版。
5. 保证所有页面移动端响应式完美、无死链、可通过 `pnpm build`。
```

---

### 阶段 2：核心产品功能开发（Day 3 ~ Day 5 · 交给 Codex Plus）

等 Day 2 上线并提交支付审核后，立刻让 **Codex Plus** 并行开发核心玩法：

```text
现在执行【阶段 2：两大核心功能与数据库接入】，请按以下规范实现：

1. 数据库与存储封装：
   - 在 `src/lib/supabase/` 中初始化 Supabase Client 与 Server Client，生成 BLUEPRINT.md 中定义的 4 张核心表的迁移 SQL 文件（`supabase/migrations/001_init.sql`）。
   - 在 `src/lib/r2.ts` 中使用 `@aws-sdk/client-s3` 封装 Cloudflare R2 客户端（支持上传公开素材、私有成品、以及生成带有效期的 Signed Download URL）。

2. 功能 A：`/call-from-santa` 网页端模拟 FaceTime 通话体验（免费钩子）：
   - 表单输入：Child's Name、Scene（Nice List Praise / Naughty List Warning / Bedtime Reminder）。
   - 语音生成 API（`POST /api/tts/name`）：先查 `name_audio_cache` 表，若已命中常见名直接返回 R2 地址；未命中则调用 OpenAI TTS 生成简短个性化语音片段（如 "Ho ho ho! Hello [Name]! Santa has been checking his big golden book..."）并存入 R2 与缓存表。
   - 模拟通话 UI：仿 iOS 来电接听界面（Accept / Decline 按钮 + 铃声播放）→ 接通后全屏播放预制圣诞老人循环视频 + 同步播放个性化 TTS 语音 → 请求 `getUserMedia` 权限在右上角显示前置摄像头孩子实时画面（未授权则优雅降级为可爱麋鹿贴纸占位）→ 提供“录制反应 / 下载纪念 / 升级定制完整高清祝福视频”强引导按钮。

3. 功能 B：`/santa-video-generator` 定制高清祝福视频工作台：
   - 3 步式向导表单：孩子姓名、年龄、愿望礼物、今年最棒的一件事、可选照片上传（前端压缩后直传 R2 私有桶）、邮箱。
   - 提交后创建 `orders` 记录，生成 20 秒带半透明品牌水印的试看版本（或浏览器 Canvas + 音频同步试看预览器），同时生成 PDF 证书预览图（打马赛克/水印），底部弹出清晰解锁支付墙（$4.99 vs $12.99）。

请分模块编写代码并补充必要的 Vitest 单元测试验证名字标准化、缓存命中逻辑和表单校验。
```

---

### 阶段 3：支付闭环与 Webhook 安全交付（Day 6 ~ Day 7 · 交给 Codex Plus）

支付平台审核一旦通过（填入环境变量 `CREEM_API_KEY` / `CREEM_WEBHOOK_SECRET` 等），立刻发给 **Codex Plus**：

```text
支付平台审核已通过，现在执行【阶段 3：支付闭环与自动交付】。

1. 抽象一层干净的支付适配器 `src/lib/payments/`（支持 Creem 或 Paddle 官方 SDK/REST 协议——请先确认其官方最新签名头规范再编码）。
2. 实现 `POST /api/checkout`：根据用户选择的 `single`（$4.99）或 `holiday_pass`（$12.99）创建 Checkout Session，将 `order_id` 写入 metadata，返回跳转链接。
3. 实现 `POST /api/webhooks/payment`：
   - 严格校验官方 Webhook 签名（校验失败直接返回 401）。
   - 保证幂等性：仅当 `orders.payment_status !== 'paid'` 时执行解锁动作。
   - 解锁动作：将订单置为 `paid`，触发无水印 1080p 视频生成与《Official Nice List Certificate》PDF 生成存入 R2 私有桶；若是 `holiday_pass` 则同步写入 `holiday_passes` 表。
   - 通过 Resend 发送交付邮件，邮件中附带网站内专属订单查询页链接 `/order/[id]?token=...`。
4. 实现 `/order/[id]` 交付页：严禁直接暴露 R2 永久直链，服务端校验 `payment_status === 'paid'` 及安全 Token 后，再动态签发 1 小时有效的 R2 Signed Download URL 供用户下载 MP4 与 PDF 证书。
5. 使用 Test Mode 跑通“下单 → Webhook 回调 → 状态更新 → Signed URL 下载”完整测试链路。
```

---

### 阶段 4：批量 SEO / AEO / GEO 内容矩阵（Day 7 ~ Day 8 · 交给 Meta Muse 10亿积分）

把海量文案、多页面扩展、外链清单重活全交给 **Meta Muse**：

```text
我目前在搭建一个欧美向的 AI 个性化节日视频与模拟来电 SaaS 网站。请利用你的长文本与多文件处理优势，为我生成一套可以直接填入 Next.js 项目的结构化内容数据包（JSON / MDX 格式）：

1. 生成 6 个核心落地页的完整 SEO/AEO 内容配置（覆盖：`call from santa`、`ai santa video generator`、`call from santa naughty list`、`elf video maker`、`personalized video message from santa`、`happy birthday video`）：
   - 每页包含：1 个精准 H1、Meta Title（<60字符）、Meta Description（<155字符）、3 个痛点场景卖点、以及 5 组直接给结论的 FAQ 问答（每条答案控制在 45~65 词之间，方便 Google AI Overview 和 ChatGPT 引用，并配套输出合规的 `FAQPage` JSON-LD 结构化数据模板）。
   - 注意同时自然融入美式拼写 `personalized` 与英式拼写 `personalised`。
2. 撰写 25 组“圣诞老人/生日祝福定制开场与表扬英文话术模板”，按年龄段（3-5岁、6-8岁、9-12岁）和场景分类，确保地道欧美家长语气。
3. 整理一份 30 个适合 AI 工具站与新站冷启动的免费海外目录站、导航站和社区提交清单（包含名称、提交 URL、是否需要互链、权重等级与推荐提交文案）。
```

---

## 六、 上线当天与圣诞后动作清单（Day 9 ~ Day 12+）

1. **Day 9**：手机 Safari + Chrome 真机实测全流程（含前置摄像头权限拒绝降级、微信/X 内置浏览器打开提示引导、加载速度检查）。
2. **Day 10（正式上线）**：
   * 在 Google Search Console 提交 `sitemap.xml`，并对 `/call-from-santa`、`/santa-video-generator`、`/happy-birthday-video` 手动点击 **Request Indexing**；
   * 发布 Product Hunt、Reddit、X（附带孩子接通 Santa FaceTime 的 15 秒实拍演示短视频）、TikTok / Reels，开始获取第一批爬虫与真实转化。
3. **12 月 26 日（无缝切换常青树）**：
   * 保留圣诞频道作为长尾权重资产，立即把首页推荐位与开发重心切换到截图里的 **KD=0 常青金矿**：`/happy-birthday-video`（月搜索 5,400, KD 0）和 `/tooth-fairy-video`（KD 0, CPC \$2.58），让网站一年 365 天持续产生自然流量与收入。
