# batch500 IBTrACS 轨迹 core23 热层落架

承 batch494 预算（热层 core23 jsonl.gz 按洋面、帽 24MB）真采落架，判定**过**，
测试 3/3 本席实跑（全架逐行校验），凭证扫描 0。未部署、未入 D1（禁入，生存线）。

## 实物
- `ibtracs_track_core.py` 6,214B（sha256 `f9c36aa8…`）：NCEI v04r01 七洋面流式采集，
  源字节数与 Content-Length 逐洋对平、截断自动重试（上限 3 次）。
- `shelf/ibtracs-track-core23-{na,ep,wp,ni,si,sp,sa}.jsonl.gz` 合计 **17,948,945B**
  （帽 24MB 内；batch494 union 估 10.4–17.9MB，实测贴上界）。
- `shelf/manifest.json` 6,459B：逐洋行数/风暴/首末时/源与货架双哈希/Last-Modified。
- 查询 `ibtracs_track_core_query.py`、测试 `test_ibtracs_track_core.py` 3/3。

## core23 列（23 源列 + 逐行短码 cal）
SID/SEASON/NUMBER/BASIN/SUBBASIN/NAME/ISO_TIME/NATURE/LAT/LON/WMO_WIND/
WMO_PRES/WMO_AGENCY/TRACK_TYPE/DIST2LAND/LANDFALL/USA_AGENCY/USA_ATCF_ID/
USA_LAT/USA_LON/USA_STATUS/USA_WIND/USA_PRES。缺失 None 不填零，-999 已清。

## 真采实数（2026-12-20，源 Last-Modified 2026-12-13，335s）
- 洋面合计 **790,637 轨迹行**：NA 128,186 / EP 101,296 / WP 249,335 /
  NI 63,026 / SI 171,240 / SP 77,435 / SA 119。
- SID+ISO_TIME+TRACK_TYPE 去重并集 **730,801 行**，跨洋重叠 59,836 行——
  洋面行数禁直加冒充全球。
- 锚点：WINSTON 2016（SP，151 点，USA 峰值 155kt/907mb，WMO nadi 150kt/886mb
  两面分标）；NA USA 峰值 ALLEN 1980 165kt/899mb。

## 重要更正（截断流假象）
batch475「SP 洋面文件止于 2009、2010+ 仅 ALL 包」与 batch494 SP 65,916 行
预算底，均为**流式下载静默截断**的产物：本批首跑 4 并发亦截断四洋
（NA 止 2016 等）且无报错。加字节对平闸后实测 SP 77,435 行至 2026-12-13、
WINSTON/PAM/YASA 俱在洋面文件内。batch475 ALL 补采 133 风暴与全球并集
13,624 的口径须按此更正复核（另线）；今后 IBTrACS 流式采集一律带字节闸。

## 纪律
USA 列多源自 NHC（一致性核对非独立互证）；WMO 责任机构面平均时距不同
（JTWC 1 分钟 vs JMA 10 分钟等）禁与 USA 平均混算；引用带 vintage；
agency59/all174 冷层未采；目录卡入台账待脑嵌入恢复；观势接线待挂。
