# 观势入口 README 委托句修正（batch706/guanshi-readme-fix，2026-12-20）

判定：**修正过**，核查 9/9、本件测试 2/2、batch642 回归 11/11、
batch703 独立核查由 16/17 升 **17/17 过**（本席实跑），凭证扫描 0。
未部署未接生产总线。

## 病灶（batch703 唯一瑕疵）

batch642 README 标题与健康面已更新为委托 batch686、entry 1.2.0，
但「入口形态」首条仍写「只委托 batch648（batch657 切换……）」，
与代码实况不符：`guanshi_entry.py` 现 import batch686
`guanshi_indicators_wire.guanshi_ask as _ask686`，
`ENTRY_VERSION = "1.2.0"`。接线方照旧文对版会接错层。

## 修正（原地改一处，留回滚快照）

- 改前快照 `README-642.before.md` 2,658B
  sha256 `333af812…c4a5c`（回滚点）。
- batch642 README 2,658B → **2,740B** sha256 `79bba478…31aa`，
  diff 仅委托句一处：「只委托 batch686 五指标接线（batch686
  切换，entry 1.2.0；686 内含 679 五指标逐实体取数 + 648 实体
  根治→616 债务接线→575→563 合并链……）」。
- 健康面八层清单中「648 实体根治」为链内层名，非委托对象，
  保留不改；核查脚本专守此项防误改。
- test 文件头 batch657 为历史切换注释，非现行委托声明，不改。

## 实物

- `check_readme_fix.py` 1,703B：9 项核查（旧委托句清零、686
  委托句在册、1.2.0 在册、代码 import 686、快照含旧句、
  648 层名保留、凭证形扫描 0），实跑 pass。
- `test_check_readme_fix.py` 395B，2/2。
- `README-642.before.md` 2,658B 改前快照。

## 待补

总线/驾驶舱真接线以入口 1.2.0 为唯一对版面（tier 真值、生产
时点保留域）、阿/西/法词表、旧 17 份 guanshi_ask 面板标
superseded、目录卡入台账（脑嵌入阻断）、证据入仓下增量带本包
README 与修正后 batch642 README。
