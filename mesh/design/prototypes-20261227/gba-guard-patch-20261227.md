# GBA 防双点补丁 · S6（2026-12-27 07:38 北京时间开工）

代码 liudi-gba-guard-patch-s6-1227，S6。不自销账，待指挥官验收。只收尾、未弹新卡。
开工登记：ack 2026-12-27 07:38:39、taken 07:38:40 北京时间，真延迟 44.63 秒，latency_unknown=false，开工行 07:38:41。
亲核真数：sb434 fetch 后 HEAD=origin/main=`0d530b94`（LIUDI076 回执 CMD433）、工作树脏 0；triad all PASS；REFERENCE 24,659B 子弹头 grep 1（08:00 窗再核）。

## 判定

本地补丁三件齐、判定脚本亲跑 7/7 过、补丁套用验证通过；仓内本体未改、未推仓、未手动 dispatch。12-28 08:00 首个自动窗前不动生产，本补丁供窗后施工验收。服务端未认 week 键前防双点靠既有 concurrency 串行兜底，不冒充服务端已去重。

## 实物

- 原件副本 `wiki/gba-patch-work/aladdin-weekly.yml.orig` 2,055B，sha256 `6d8f8b44…7de`，与仓内 `.github/workflows/aladdin-weekly.yml` 同源复制。
- 补丁后副本 `wiki/gba-patch-work/aladdin-weekly.yml` 2,625B。
- unified diff `wiki/gba-guard-20261227.patch` 2,708B，sha256 `493d6206…412`；`git apply --check` 过、套用后与补丁后副本 cmp 一致；补丁内 `secrets.` 命中 0，无凭证值。
- 判定脚本 `wiki/scripts/gba_guard_check.py` 2,290B，sha256 `cb984567…81c9`，py_compile 过、`--selftest` exit 0、ok 7/7。

## 补丁三处

1. ISO 周键幂等：run 内 `WEEK_KEY=$(date -u +%G-W%V)`，ingest 请求带 `&week=$WEEK_KEY`，同周键重复点火由服务端同键去重（同周跳过/跨周放行）；本地判定脚本复算同一口径。服务端认键与否未亲核，窗后施工时须回读确认，未确认前 concurrency 串行兜底。
2. permissions 最小段：新增 `permissions: contents: read`（只 curl 外部 ingest，不写仓、不发 PR/issue），无 write 权限。
3. 过期注释订正：原「修复稿 2026-12-22，待指挥官裁推仓，未推仓」改为 schedule 已于 2026-12-26 入仓、首个自动窗 2026-12-28 周一北京 08:00；单触发源口径保留（gw cron 不上线，永不双触发）。

## 自测真数（亲跑 exit 0）

ok week_key_2026-12-28（2026-12-28 周一 = 2026-W53）/ same_week_skip / cross_week_allow / no_history_allow / permissions_minimal / week_in_ingest / orig_no_permissions，selftest ok 7/7。

## 边界

只做本地副本补丁+判定脚本，未改仓内本体、未推仓、未发信、未手动 dispatch、未点火、未首抓、未注册、未碰 D1、未删件、未弹新卡；delivered=0、chainClosed=0、sellable=0，embedding 仍 DEGRADED。窗后施工序：指挥官验收本补丁 → 套用推仓 → 服务端 week 键去重回读 → 同周重复点火跳过实测。
