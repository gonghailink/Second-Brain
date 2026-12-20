# 观势入口切换（batch657/guanshi-entry-switch，2026-12-20）

唯一入口 batch642 委托面由 batch616 切到 batch648，同轮改测。
判定：**切换过**，验证 **11/11 检查过**、本包测试 **4/4 过**、
batch642 入口测试 **11/11 过**（本席实跑；batch648 回归、
batch616 回归 10/10 不破），凭证扫描 0。未部署未接生产总线。

## 切换内容

- `batch642/guanshi-entry/guanshi_entry.py`（6,917B，sha256
  `333e3e0b…cb98`）：import 面 616→648，`_ask616`→`_ask648`，
  entry_version 1.0.0→**1.1.0**；链清单五层→**六层**
  （642 入口/648 实体根治/616 债务/575 多面板/563 合并/
  584 债务卡），panel_chain 现为
  `batch648-alchemy-entity-fix(616-debt-wire+entity-hhi)`；
  健康探针三锚→**四锚**，新增 `debt_entity_zmb`。
  切换前快照留 /tmp（guanshi_entry.py.pre657 /
  test_guanshi_entry.py.pre657）可回滚。
- `test_guanshi_entry.py`（4,113B）同轮改测：赞比亚
  「抑制保留」旧语义删除，改实体 HHI 语义；清单断言六层
  顺序；健康断言四锚；新增美国无卡诚实一测。旧语义
  grep（suppression_preserved/三锚/委托 batch616）0 命中。
- `batch642/sample-output.json` 切换后重跑 31,803B，
  health overall=pass 四探针。

## 语义变化（真跑锚点）

- 赞比亚：切换前炼金面被抑制（suppressed=1）；切换后回
  **ZMB 2024 = 0.1672 HHI** 本人值，suppressed=[]，旧 PAK
  锚点转 `replaced_anchor_answers` 1 件对账痕。
- 巴基斯坦：129.921bn/中国债权 22.385bn 不变（回归锚）。
- 美国：无债务卡仍 applied=False、suppressed=1，诚实待补
  不造数，切换不改变。
- 霍尔木兹双标 0.032、彩票无路由拒答不回归。

## 实物

- `switch_verify.py` 3,206B（sha256 `3159af14…3d5`）11 检查
- `test_switch_verify.py` 1,479B，4/4
- `sample-output.json` 32,627B（5 问真跑 + 健康四探针）

## 待补

总线/驾驶舱真接线以 642 入口 1.1.0 为唯一对版面（令牌 tier
真值、生产时点保留域）、其余五指标实体化、历史年 HHI、
阿/西/法词表、目录卡入台账（脑嵌入阻断）、旧面板
guanshi_ask 标 superseded 防误接、证据入仓下增量带本包与
642 改版 README。
