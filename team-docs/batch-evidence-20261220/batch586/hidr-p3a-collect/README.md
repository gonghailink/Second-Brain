# WHO HIDR P3a 落架（batch586/hidr-p3a-collect）

承 batch579 P3 审计「P3a 先落 5 集」销账（P1 batch501、P2 batch517、
注册 batch539/559、P3 审计 batch579 已闭）。分类：阿拉丁采集源，
注册表子源 `who-hidr`。

## 落架实数（2026-12-20 官方 DatasafeAPI 无钥匙真拉）
- 5 集 xlsx 合计 **282,298,781B**，5/5 下载字节与闸值逐字对平；
  落架 **2,398,215 行**，shelf jsonl.gz 合计 **116,567,254B**
  （审计估 2.49M 行 / ~89MB gz，行略少、gz 略大）。
  - rep_ghe_daly_age 58,837,823B / 502,930 行 / gz 24,958,711B
  - rep_ghe_yld_age 58,711,499B / 502,930 行 / gz 25,804,014B
  - rep_ghe_yll_age 52,405,937B / 505,305 行 / gz 20,391,953B
  - rep_ihme_prev 53,508,407B / 384,120 行 / gz 20,398,202B
  - rep_ghe_deaths_age 58,835,115B / 502,930 行 / gz 25,014,374B（见下重复）
- GHE 三面均为 Age (19 groups) 分列、197 settings、27 指标；
  ihme_prev 为 Sex 分列、194 settings、200 指标，补 P2 ihme_inc。
  中国锚点（只陈数）：daly_age China 2001 daly_0 全因 1-4 岁
  16,775.5/10 万、10-14 岁 6,795.6/10 万。

## 两处上游实证偏差（如实登记，不冒充）
1. **rep_ghe_yld_age /data 404**：审计推定 /data 回最新组
   58,708,752B 不成立——该集有伪版本 `rep_ghe_yld_age`
   （日期命名文件组 artefact）使 /data 与裸端点 404/500。
   正门为版本端点 `/api/Download/TOP/rep_ghe_yld_age/2025-12-12/data.xlsx`
   = **58,711,499B**（Files 全量版本核：2025-12-12 为最新真版本，
   daly/yll/ihme 的 /data 亦回此版且字节对平）。闸值已按真版修正。
2. **rep_ghe_deaths_age 内容与 daly_age 全同**：Data 关键元组
   (setting/date/indicator/dimension/subgroup/estimate) 全量 sha256
   两集同为 `4f9fcf16…`，指标全 daly_*，仅表名 Sheet1/wbincome2024
   异。上游误标重复，**死亡率年龄面实际未取得**（与 deaths_sex
   空文件 gap 并列，死亡面性别+年龄双缺，明标不冒充）。
   该集货架保留作上游状态证据，manifest 标
   `content_duplicate_of`，**有效新行 1,895,285**
   （总行 2,398,215 − 重复 502,930）。

## 施工实证
urllib 并行拉大文件 IncompleteRead 截断（同 P2），改 curl 单线
逐集拉 /tmp 字节对平后本地解析；xlsx 原件不保留只留哈希，
逐行带审计 verdict/overlap/download_note 标签，可续跑。

## 纪律
许可 CC BY-NC-SA 3.0 IGO：内部/免费面署名可用，
**炼金厂商付费面默认排除**（commercial_gate 单测守），
商业许可保留域。外部源集非 WHO 官方估计，禁与 GHO 主码、
batch469 五分位面静默合并；年龄面与 P2 性别面同题分列
不作独立互证。货架只落本地+冷备，仓内入 manifest；
年更慢道不进每日 4 轮。

## 判定
**P3a 落架过（4 集真新 + 1 集上游重复明标）**，测试 **9/9**
本席实跑，凭证扫描 0。待补：P3b 5 集落架、P3c ctis3 +
rep_gho 先查重、deaths_age/deaths_sex 上游修复复探、
注册表 P3a 行数登记（有效行口径）、目录卡入台账
（脑嵌入阻断）、63 vs 65 差 2 对账。未部署未接生产总线。
