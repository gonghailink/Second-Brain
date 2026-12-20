# 观势入口 1.2 核查（batch703/guanshi-entry-12-check，2026-12-20）

独立复核 batch642 唯一入口 entry_version **1.2.0**（batch686 五指标
接线切换后），不采信 README 自述，全部本席实跑。判定：**过带瑕疵**
（核查 16/17，上游测试 batch642 11/11 + batch686 13/13 实跑过），
凭证扫描 0。未部署未接生产总线。

## 核查实数（check_entry_12.py 真跑，result.json）

- 版本 1.2.0、health overall=pass、panel_chain=
  `batch686-guanshi-indicators-wire(648-entity-fix+679-five)`。
- 链清单八层（642/686/679/648/616/575/563/584）全 present，
  逐件重算 bytes+sha256 与 manifest **8/8 对平**无漂移
  （642 入口 7,976B `1296ddaf…fb2ff`、686 接线 20,454B
  `7dfac891…a61b97` 等）。
- 健康六锚 6/6 pass：巴基斯坦债务卡 129.921bn、赞比亚实体
  HHI、霍尔木兹双标 0.032、德国对美国镜像 -6.94 非锚点、
  印尼小麦暴露 38.77、彩票无路由拒答。
- 额外探针全过：巴基斯坦 129.921、德国镜像 -6.94（实体非
  中国锚点）、印尼 38.77、伊朗 OFAC 2,783 × IDS 9.657bn、
  美国无卡诚实待补（debt_debtor_not_in_ids134）、空问/非文本
  诚实拒答、彩票无路由；sample-output 33,308B 含 1.2.0。

## 唯一瑕疵（文档漂移，非功能）

batch642 README「入口形态」仍写「只委托 batch648（batch657
切换…）」，与现行委托 batch686 不符——标题与健康面已更新，
正文首条漏改。建议下增量改该句为委托 batch686（内含 648+
679），防接线方照旧文对版。本件只核查未改上游文件。

## 实物

- `check_entry_12.py` 4,119B（sha256 `01d96bd0…e554`）独立核查器
- `result.json` 2,070B（sha256 `1f4d8d83…268b2`）17 项逐项结果
- `test_check_entry_12.py` 467B，4/4（守版本/health/16-17/唯一
  允许失败=README 漂移）

## 待补

642 README 委托句修正、总线/驾驶舱真接线以入口 1.2.0 为唯一
对版面（tier 真值、生产时点保留域）、阿/西/法词表、旧 17 份
guanshi_ask 面板标 superseded、目录卡入台账（脑嵌入阻断）、
证据入仓下增量带本包 README。
