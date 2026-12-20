# 炼金实体根治（batch648/alchemy-entity-fix，2026-12-20）

debt_concentration 按实体取数，锚点不再冒充他国数。判定：
**根治过**，测试 **15/15 过**（本席实跑；batch616 回归 10/10、
batch642 回归 10/10 不破），凭证扫描 0。未部署未接生产总线。

## 病根（实测定位）

batch260 catalog 七指标锚点写死单实体（debt=PAK 2024），
batch418 headline 无条件用锚点值——问赞比亚/美国都回
「PAK 2024 = 0.1284 HHI」。batch616 实体对齐闸只能抑制错国数，
炼金面在非巴基斯坦问句上恒缺席（闸非根治，616/642 待补明写）。

## 根治法（不重写器官）

1. **实体 HHI 全表**：batch239 matrix-2024 一手货架一遍算
   134 债务方 HHI + top3 债权人份额 + 债权人数，分布分位
   （n=134，p50 0.2421/p75 0.316/p90 0.4391）与判定色承
   batch260 percentiles/verdict_color 真器官同口径。
   份额合计 132/134≈1；ECA 0.999、SRB 0.9803 明标
   「HHI 为已列债权人下限」不藏。
2. **入口换答**：batch616 之上，检出债务卡逐方生成本人
   debt_concentration 答案（多方多答，聚合体 kind 明标）；
   旧锚点答案（相符保留件+被抑制件）转
   `replaced_anchor_answers` 对账痕，抑制表清空该指标；
   route 补 debt_concentration，answer 追加炼金面行。
3. **无卡不造数**：美国不在 IDS 134 保持抑制+诚实待补；
   俄罗斯债务×制裁面保留不覆盖；咽喉复合面板不回归。
4. **锚点审计**：其余六指标实体敏感面明标——贸易镜像
   (China→USA)/粮食覆盖(China Wheat)/航道×粮食(ID Wheat)/
   债务×制裁(RUS)/人口×就业(CHN) 五件 anchor_only 待实体化，
   制裁暴露为全球锚点可留。不冒充全根治。

## 样例锚点（11 问真跑 sample-output.json）

- 赞比亚：ZMB 2024 = 0.1672 HHI（绿），前三 Other Multiple
  Lenders 29.27%/China 21.71%/IMF 11.16%；PAK 锚点转对账痕。
- 巴基斯坦：0.1284 与旧锚点逐字相等（回归锚）；刚果（金）
  COD 0.2784 黄；中国 CHN 0.4904 橙；SSA 聚合体 0.1632 明标；
  巴基斯坦+安哥拉双实体答 PAK 0.1284/AGO 0.1313。
- 美国无炼金数诚实待补；霍尔木兹复合双标+PAK 实体答同在；
  彩票拒答不回归。免费面无 formula，member_deep 带分布/切点。

## 实物

- `alchemy_entity_fix.py` 9,963B（sha256 `e2e059b7…30894`）
- `test_alchemy_entity_fix.py` 3,215B，15/15
- `sample-output.json` 56,539B（11 问真跑）；凭证扫描 0 命中

## 待补

观势唯一入口 batch642 改指本件（现仍委托 616，赞比亚抑制
语义在 642 测试中守旧，切换须同轮改测）、其余五指标实体化、
历史年 HHI、阿/西/法词表、目录卡入台账（脑嵌入阻断）、
生产时点保留域。
