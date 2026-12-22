# GitHub开发方案多源收集

真数：方案10件，融8/改后融2/不融0。

|方案|来源|核心|裁|与我们咬合/差异|
|---|---|---|---|---|
|Walking Skeleton 行走骨架|Cockburn/TechLead/distilledpatterns|最薄端到端真跑通+部署+一E2E，再加肉|融|与骨架先行同根；补：骨架须真跑通非只保存，部署面我们开关关保存待接|
|Vertical Slice/Tracer Bullet 垂直切片|Pragmatic/aipatternbook/eligoss|一功能穿所有层，不横切层|改后融|外部含薄UI早贴；我们栏目骨架齐后统一UI，只取穿层不取早贴UI|
|Skeleton-First stub→mock→wire→fill|incremental-implementation skill|栏目内先桩后填，每步可观测|融|对应栏目内分功能文件切片|
|Contract-First 契约先行|OpenAPI guides|接口契约先审，代码跟契约，漂移变构建错|融|对应接口卡9键；补契约测试/lint|
|Package/Feature by Feature 功能包|mateonunez/bulletproof/oneenv|按功能/栏目组织，技术层只在栏目内，窄公开面|融|对应栏目是切片单位、功能文件；补rule-of-two第二消费者才抽共享|
|Small PR Slice Stack 小PR叠栈|ankurjain slice skill|一PR一事，10文件/500行预算，共享件独立切片|改后融|数作拟数实测；对应改动包上限|
|Trunk+Feature Flag 主干+开关|DORA/Unleash/mainline|小批日合并，未完藏开关后，部署≠发布|融|对应开关默认关；补flag owner+expiry防烂尾|
|Brief+ADR+Rules 先决|AI-First playbook|先简报/不可逆决策/规则，再骨架再切片，模块化单体起步|融|对应图纸行+开工闸；不新开层|
|Branch by Abstraction/Keystone 抽象分支|mainline/trunk|大改先抽象层新旧共存，入口最后接|融|对应骨架插座、UI最后接入口|
|Risk-First Ordering 风险先行排序|AI-First/vertical slices|最险切片先做，集成问题早暴露|融|补栏目排序：先险后易，非任意序|

## 关键差异（诚实）
- 外部垂直切片多含薄UI早端到端；我们全部骨架后统一UI。差异须样本验：UI最后接时插座对齐成本。
- Walking skeleton强调早部署真跑通；我们骨架保存未部署。补：每骨架至少本地真跑通+测试，部署开关关。
- 外部数字（PR 10文件/500行等）拟数未实测，不照收定版。

判定：方向与外部共识同构，接近完美差样本（跨夜班/两席/UI对接一轮），不定版不入Skill。
