# 观势唯一入口（batch642/guanshi-entry，2026-12-20）

现行链定版为单一入口，调用方不再猜哪份 guanshi_ask 是现行。
判定：**入口立过**，测试 **10/10 过**（本席实跑；batch616 回归
10/10 不破），凭证扫描 0。未部署未接生产总线。

## 缺口

`def guanshi_ask` 散在 18 个 batch（28 面板各一份 + 563 合并 +
575 多面板 + 616 债务接线），batch616 待补明写「观势真接线以
本件为现行入口」但无定版入口件，总线/驾驶舱接线方无对版面。

## 入口形态（不重写器官）

- `guanshi_entry.guanshi_ask(question, tier, vendor_approved,
  context)` 只委托 batch616（内含 575→563 合并链、28 咽喉双标、
  炼金面、注册表、584 债务卡 134、实体对齐闸），只加信封
  `entry/entry_version/ok/entry_elapsed_ms`，不改 answer/route/
  verdict 任一字段。tier 原样透传，真值须来自令牌，本层不自封。
- 入参闸：空问/非字符串诚实拒答（ok=False、verdict 待补、
  route 空、completeness_problems 标 empty_or_nontext_question），
  不抛异常不编造。
- `guanshi_health()`：链清单五层（642 入口/616 债务/575 多面板/
  563 合并/584 债务卡）逐层现算 bytes+sha256，缺件明标；三锚
  探针真跑——巴基斯坦债务卡 129.921bn/中国债权 22.385bn、
  霍尔木兹双标 0.032、彩票无路由拒答——逐锚 pass/fail，任一锚
  挂 overall=fail 不冒充绿。本席实跑 overall=pass。
- CLI：`guanshi_entry.py ask <问句> | health | manifest`，JSON
  出，供总线/驾驶舱接线对版；无参回 usage 退出码 2。

## 实物

- `guanshi_entry.py` 6,149B（sha256 `93865803…c5b79`）
- `test_guanshi_entry.py` 3,199B，10/10（信封/赞比亚抑制保留/
  霍尔木兹锚/多面板不回归/拒答/入参闸/清单哈希对文件/健康三锚/
  CLI 双路/usage）
- `sample-output.json` 25,854B（5 问真跑含空问拒答 + health
  overall）；凭证扫描 0 命中

## 待补

总线/驾驶舱真接线以本入口为唯一对版面（令牌 tier 真值、生产
时点保留域）、炼金面 debt_concentration 按实体取数根治（616
抑制闸非根治）、阿/西/法词表、目录卡入台账（脑嵌入阻断）、
旧 17 份 guanshi_ask 面板件标 superseded 防误接。
