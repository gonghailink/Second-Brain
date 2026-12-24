# 三补丁应用顺序施工单（2026-12-24，只本地未应用）

图纸行：会员 0/15。`price=null`，未入仓、未部署、未售卖，不翻真数。
三补丁备件（指挥官 2026-12-24 15:26 裁定张力①②③）：
① `STORAGE-QUOTA-ALIGN-PATCH.md`（6,054B，配额四档对位）
② `MATRIX-SWITCH-PRIORITY-PATCH.md`（7,548B，开关优先于管理员直通）
③ `DATA-SALE-SPLIT-PATCH.md`（8,586B，data_sale 拆购买/转售两授权）
本单只定应用顺序与中间态纪律；应用须主席令、主席亲手推仓，
一补丁一提交、各自可 revert，不许三包揉一个提交。

## 顺序裁定（施工口径，主席一句话可推翻）

**② Matrix 开关 → ① Storage 配额 → ③ data_sale 拆分**，
三提交同窗连推、逐提交验收，窗内不留过夜中间态。

理由（依赖实查）：
- ② 与另两包零共享锚点（registry 加可选字段、判定顺序前插），
  且现行是「假关」安全面：管理员/grant 绕 UI 直调仍 allowed。
  先关真，再动钱与容量面。
- ① 先于 ③ 是硬依赖：存储三面现读 `data_sale` 叠 10G
  （storage_quota L2953 / stickiness L3020 / repo_provision
  L3766）。① 先摘容量叠加语义，③ 拆行时容量面已与数据腿
  脱钩，中间态不可能出现「转售升 10G」；反序则须临时映射
  只读购买腿再二次拆除，多一次中间态、多一处漏点。
- ③ 最后：行数 29→30、advanced 23→24、旧 grant 过渡读、
  购买资格闸，波及面最广（套餐/scope/package/映射表/骨架
  镜像）；前两包验收绿后再动，回归定位不串扰。

## 禁止的中间态（任一出现即停工回主席）

1. ③ 已推、① 未推，且存储面读到 `data_resale` 升容量。
2. ② 已推但任一面（单查/批查/admin-superset 行名/列名/
   batch4/package/matrix_group_chat）管理员仍 allowed
   ——半关比假关更骗人，不许带病进下一包。
3. ① 已推但写闸与显示面配额不同源（显示 300M、写闸放 1G）。
4. 任一包推后 `price` 非 null、`purchasable` 转 true、
   会员真数被口头翻动——三包都不含定价与开通。

## 每包开工前置（逐包重复，不许省）

1. 核 origin 实物锚点：三包行号基于 staging 副本
   （batch10 216,090B 等），origin 漂移先对锚再改，
   锚对不上停工回主席，不许按旧行号硬套。
2. 未核 core 逐处回填：① tier 来源函数 /
   storage-quota-gate-core / price-feel core；
   ② matrix-group-chat-core / tencent-tier-fusion-core；
   ③ scope 外部消费方 / 深数据 API 入口 / 转售结算面。
   核不到 = 该包停工，不编造函数名与现状。
3. 跑对应校验脚本改判前基线：`check_matrix_switch_priority.py` /
   `check_storage_quota_align.py` / `check_data_sale_split.py`
   现判错位在（PASS 指锚点与文档一致）；应用后改判
   错位锚点消失，三包验收节第末项照办。

## 逐包验收闸（过闸才推下一包）

- ② 过闸：补丁验收 1–6 全项，尤其四路全关 + grant 三态
  reason 不泄露 + 其余 28 行不回归 + registry 仍 29 行。
- ① 过闸：补丁验收 1–7 全项，尤其 entry+data 授权仍
  300MiB（此时 data_sale 仍单行，叠加退役先行实证）、
  写闸 300MiB 边界与显示一致、配置改数随改生效。
- ③ 过闸：补丁验收 1–6 全项，尤其旧 grant 只通购买腿
  永不升转售、低档下单 `tier_below_minimum` 不落单、
  registry 30 行 / advanced 24、映射表分布
  free 6 / entry 8 / medium 15 / advanced 1、
  骨架镜像同批同步。

## 回滚顺序（与应用逆序）

③ → ① → ② 逐提交 revert，不许跳步：
- 回滚 ③ 前先核 `data_resale` grant 存量并明标处置
  （回滚后变未知行、不生效不删除，不静默吞授权）。
- 回滚 ① 后入门显示回 1G，同步报偏差；此时若 ③ 已回滚，
  存储面读旧名叠加语义随之恢复，明标不藏。
- 回滚 ② 后 matrix 对管理员复开、与定版相撞状态恢复，
  同步报偏差。只回滚单包时，其余两包语义须复验不串扰
  （尤其只回 ① 不回 ③：容量面不得因旧代码读新行名失效
  而报错或误升——施工时核 revert 后读数面）。

## 窗后对账

三包全过闸后：会员真数仍 0/15（入仓≠开通≠售卖），
张力①②③在 REGISTRY-TIER-MAP 销账登记、双账窗口记
三件一等（代码+测试入仓回读），CI 结果单独核不冒充绿。
任一包停工：已推包照常验收登记，未推包明标半枝照报，
不拿「三包施工中」冒充完成。

## 诚实边界

本单基于三补丁包文本与 staging 锚点，未核 origin 现行版、
未核六处目录外 core/消费面，未应用、未推仓。顺序理由中
「②零共享锚点」指与①③的改动面不重叠，registry 文件
三包都会碰（②加字段、③换行），同窗连推时后包须在前包
提交之上改，不许三包并行分支合流。
