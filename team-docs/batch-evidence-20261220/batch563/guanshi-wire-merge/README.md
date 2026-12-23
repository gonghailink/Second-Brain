# 观势接线合并（batch563/guanshi-wire-merge，2026-12-20）

三条并行链合并为单一现行入口 `guanshi_ask`，不重写任一器官。
判定：**合并过**，测试 **18/18 过**（本席实跑；batch507 英文回归
OK、batch526 津轻回归 35/35、batch504 刻赤回归 65/65 不破），
凭证扫描 0。未部署未接生产总线。

## 合并了什么

此前三链互不相通：英文面 batch507 只接 batch418 路由活面（英文
咽喉问拿不到双标面板）；咽喉面板链 batch526 是中文入口（英文/
注册表面未同挂）；注册表 provenance batch477 只挂在 495/504 旧
入口。本件顺序合流：

1. **英文转写**（507 真器官）：实体别名/路由同义词转中文正名+
   触发词附问句，原文保留 `original_question`，命中证据
   `english_entities/english_routes` 随答；纯中文零污染。
   补 507 后新面板咽喉英文名 20 别名（津轻/巽他/龙目/望加锡/
   巴拉巴克/翁拜/渤海/巴拿马单名/吕宋单名等，正名承 batch443
   CHOKEPOINTS），不改 507 原件。
2. **面板链**（526 真器官）：链含前咽喉至 443 双标底座与 418
   路由活面，指标/面板/双标闸不重写。
3. **双基线补挂**：探针实测发现 443–492 早期面板（霍尔木兹/
   博斯普鲁斯/龙目等）在 526 链内缺 `dual_baseline`（此前靠
   495 层挂载，链改指后丢失）；合并层用 490 `dual_baseline()`
   同法补挂+headline 双比值后缀，`gate_panel()` 实算入闸。
4. **注册表 provenance**（477 grv4，495/504 同款）：answers 附
   `registry_provenance`，实跑注册表 v5 正本 **83 源/26 边/
   炼金 7**、未解析 0；无 answers 不附账如实
   `registry_attached=False`。
5. **合并完整性闸**：grv4 闸 + `dual_gate_problems` +
   `dual_baseline_gate_problems` + 面板缺双基线判待补，任一非空
   verdict 降待补；`panel_chain=batch563-wire-merge(...)` 版本标
   防新旧入口混读。

## 样例锚点（13 问真跑 sample-output.json）

英文津轻/Kerch/Hormuz 均命中对应双标面板且闸净（507 单链时
英文咽喉无面板）；霍尔木兹双基线 /2025 **0.032**、/2022–24
结构 **0.030** 与既有锚点全等；英文巴基斯坦外债、俄罗斯
债务+制裁复合单答、中文债务不回归；tell us/status 与彩票问
无路由诚实拒答不附注册表。诚实注：双咽喉同问（Sunda+Lombok）
现行链只出一面板（Lombok），多面板同答未做不冒充。

## 实物

- `guanshi_wire_merge.py` 9,232B（sha256 `895c6595…f53`）
- `test_guanshi_wire_merge.py` 2,994B，18/18
- `sample-output.json` 93,850B（13 问真跑）；凭证扫描 0 命中

## 待补

观势真接线（总线/令牌 tier 真值）以本件为现行入口、其余咽喉
同法接入、多咽喉同问多面板同答、阿/西/法词表、134 债务国
全表、目录卡入台账（脑嵌入阻断）、生产时点保留域。
