# HIDR 注册（batch539/hidr-registry）

承 batch486 法律门 / batch490 预算 / batch501 P1 落架 / batch512 P2 查重
待补「注册表加 `who-hidr` 子源」销账。分类：阿拉丁采集源。

## 合并实数（2026-12-20）
- 注册表 v5 正本 `batch485/registry-v5-switch/source-registry-v5.json`
  279,357B sha256 `5f6e87dc…` → **284,565B sha256 `6e08d12f…`**；
  合并前快照同目录可回滚，乐观锁（who-hidr 不存在、counts 82/25/7）守。
- **82→83 源、25→26 边、炼金 7 不变**：新增子源 `who-hidr`
  （parent `who-gho`，who-gho.children 追加），新边
  who-hidr→who-gho「同机构分工+禁混算」。其余 81 源逐字不变（单测守）。
- 登记行数只记已核实：P1 **20 集 / 938,465 行**（xlsx 99,927,701B、
  shelf 28,981,879B，与 batch501 manifest 一手对平后才合并；
  rep_ghe_deaths_sex 上游空文件 gap 入册不填零）。
- P2 **31 集查重**（collect_new 22 / disagg_only 9 / skip 0，
  与 batch512 audit 对平）落架 batch517 **在制未完**，
  existing_status/shelf_detail 明标在制，行数不预登记、不冒充完成。
- 采集面：年度慢道 official-calendar、欧洲 R2 17:00 主轮、
  不进每日 4 轮（承 who-gho 同口径），SLA 400 日。

## 纪律
- 许可 CC BY-NC-SA 3.0 IGO：license_gate 全 false、
  **paid_api_eligible=false fail-closed**，全表付费合格仍 **25**，
  who-hidr 不进厂商付费面；商业许可属保留域。
- 外部源集（DHS/IHME/OECD/IGME/Eurostat 等）非 WHO 官方估计，
  逐集守原源口径；禁与 GHO 主码、batch469 财富五分位静默合并，
  disagg 集同源禁冒充独立互证。
- 历史快照测试（batch485/506 写死 82 源）属当时口径，
  本合并后与正本计数漂移为预期，不改旧测试冒充全绿。

## 判定
**注册过**（83/26/7、P1 实数对平、许可 fail-closed、测试 8/8
本席实跑、凭证扫描 0）/ **待补**：P2 落架 batch517 完成后再登记
行数、P3 大集价值审计、rep_ghe_deaths_sex 复探、63 vs 65 差 2
对账、目录卡入台账 5356d4c6（脑嵌入阻断）、货架入仓/观势真接线。
未部署未接生产总线。
