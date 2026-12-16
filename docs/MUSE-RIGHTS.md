# Muse 视频商用与剪辑核查 · 2026-12-16

**结论：暂不放行现有 42 条视频的收费交付。** 目前没有证据可断定所有二次剪辑都被禁止，也没核到对当前账户和这批成片的明确销售许可。只查公开资料，未联系官方，未上传视频。这是项目风险判断，不是法律意见。

## 依据与适用范围

- 依据仓库中的产品链接核查 Meta Muse。当前环境访问 [Muse 条款入口](https://muse.ai/terms) 需要登录。以下使用 [2026 年 11 月 17 日起生效的补充条款公开存档](https://storage.googleapis.com/transparency_hub_documents/6abc011e56e47901b7f1b5db/supplemental_terms_of_service/1795222841.pdf)。无法确认生成当天登录态下的地区、订阅版本和其他附加规则。不同域名的同名第三方生成站定价页不适用。
- [第 1 页和第 2 条](https://storage.googleapis.com/transparency_hub_documents/6abc011e56e47901b7f1b5db/supplemental_terms_of_service/1795222841.pdf#page=1) 保留用户本来享有的权利，还要求结合适用地区的 [Meta 条款](https://www.facebook.com/terms/) 和 [Meta AI 条款](https://www.facebook.com/legal/ai-terms) 判断。第 8 条（第 7 页）讨论订阅和额外额度的计费。未找到仅凭购买积分即可将合成视频批量收费分发的明确条文。也不能仅凭未找到授权推导出一律禁止商用。
- [第 4(l)、4(m) 款](https://storage.googleapis.com/transparency_hub_documents/6abc011e56e47901b7f1b5db/supplemental_terms_of_service/1795222841.pdf#page=3) 涉及冒充人工生成与误导。面向付款家长应清楚说明是 AI 生成的预录视频、模拟来电、固定片段组合。可选家长留言只进入贺卡。核查参考图、声音、音乐等素材权利。
- [第 4(y) 款](https://storage.googleapis.com/transparency_hub_documents/6abc011e56e47901b7f1b5db/supplemental_terms_of_service/1795222841.pdf#page=4) 限制移除、禁用、改动或篡改 Meta 内嵌的 AI 生成或处理标识，包括机器可读标记、水印或元数据。未看到对拼接、音量处理、附片尾的笼统禁令或对转码丢失标识的明确例外。手工写 AI 提示语不能证明原标识已保留。

## 回家只读复核

1. 核对生成平台、生成日期、账户地区、当时套餐和适用条款，保留凭据在本机，不提交凭据或账户资料。
2. [旧检查](WAFFO-V2.md) 记录原片 19/19 发现 C2PA 相关字节，成片 0/42。此次未读取家中素材。字节扫描不能证明签名有效、确认标识用途或确认其他水印状态。
3. 保留原件与哈希，对照同一条原片、调音中间文件、最终 MP4，用支持视频的 C2PA 校验器在本机核查来源、签名及素材引用。先定位变化环节。不要把原签名直接粘贴至不同内容。参考 [C2PA 技术规范](https://spec.c2pa.org/specifications/specifications/2.5/specs/ContentCredentials.html)。重新签署衍生成片也不能自动证明符合 Meta 的许可。
4. 仍不明确时保持沙盒，独立测试贺卡。未经另行指示，不联系 Muse，不改支付。
