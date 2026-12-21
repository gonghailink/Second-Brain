# S2 语义来源台真功能证据 (2026-12-22, 待指挥官验收, 不自销账)

本地样机, 未部署, 不揭盲. 唯一操作人 S2.

## 做成的工具
- 本体 `source_desk_2026_12_22.py` 8,747B sha256 `6ee258a9`
- 验证 `verify-source-desk-2026-12-22.py` 4,356B sha256 `63d1b8a1`: 实跑两遍均 **32 pass / 0 fail**; 回归语料登记台 29/0 未破
- 现状 `source-desk-status-2026-12-22.json` 3,030B sha256 `6aceeb93` (本体实跑生成)
- CLI: `status | audit <file.json> | check <source.json>`

## 真功能
- 来源登记校验: source_id/域名格式/kind(官方/独立/商业/社区/未知)/辖区/语言/许可状态/核查日期/操作人; 许可 clear 必须带 licence_ref; 自报 trust/tier/admitted、winner/sealed_key/identity/凭证/个人原始字段嵌套也整条拒.
- 分级推导不信自报 (提案口径): A=官方+许可clear+核查≤180天; B=官方许可clear/unclear 或独立+clear+新鲜; C=其余许可clear; D=许可restricted/unknown、kind未知、或核查>365天陈旧.
- 准入推导: 仅 A/B 且许可clear 且新鲜才 admitted, 阻断原因逐名列 (licence-*/kind-unknown/stale/not-fresh/tier-*).
- 独立性审计: 重复 source_id/同域名异 id 判无效; 逐 kind/辖区/许可/tier 计数; 域名文档集中度 max_domain_doc_share, >0.5 提案警告; 空表份额 null 不垫数.

## 现状真数 (种子语料实查)
- 种子官方补充语料 11 篇按域名归组 **9 个来源**, 全部登记有效; kind 官方 8 / 未知 1 (SEC 样本合同组, grade 非 A 如实标未知); 辖区 china 5 / united-states 3 / european-union 1.
- **许可 9/9 unknown** (未逐源核许可) → tier 全 D, **准入 0/9** 如实, 不垫绿.
- 最大域名文档份额 3/11=0.2727 (sec.gov), 未触发集中度警告.

## 边界照实
`productionReady=false, ruling=null, winner=null`, 盲评 **0/64**, 阈值 **0.40** 未动, 密封键未开. 分级/新鲜窗 180 天/陈旧 365 天/集中度 0.5 均为提案待定版.

## 待指挥官裁
分级与准入口径定版; 9 个种子来源许可逐源核查时点与唯一操作人; 新来源登记开工与语料登记台并轨方式 (准入来源才可入语料?).
