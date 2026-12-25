# REFERENCE 入 manifest + flash-ignition 漂移重编清零 (S6, 2026-12-25 19:40, James令: 先把Skill施工完应用起来)

## 漂移实查 (施工前)
- flash-ignition 正本 `custom-skills/flash-ignition/SKILL.md` 实查 27596B
  sha256 `890fa197ee6b93d2916e02498459a3eb6d7bc62f50df873cc9e75e92c6f196e6`。
- wiki/manifest.jsonl 记 27767B `0f0ed836…` (18:37 入口指针版), pilot 快照
  27394B `218a5c60…` (18:04 版), 三方不一致 = stale 1。
- REFERENCE.md 24293B `0a4b6700…` 只在 manifest-merged.jsonl 有行,
  manifest.jsonl (17行) 未登记。

## 施工
1. 改前快照: `~/workspace/nexus-prime/snapshots/{wiki,pilot}-manifest.jsonl.20261225-1940-reference.bak`。
2. pilot 快照刷新为正本现版, 跑 `pilot/manifest_incremental.py`:
   recompiled=[flash-ignition] 1件, skipped 16件, 0.0129s;
   derived 页重生 495B sha256 `e721a7d0166076232ba9c01d1d9c636eb63e259d2f2f64250b923266e9c385e5`,
   claim extracted=30 inferred=0 ambiguous=7 (启发式计数, 非语义判定)。
3. REFERENCE 登记入 manifest: source_id=`flash-ignition-reference`,
   source_pointer=`custom-skills/flash-ignition/REFERENCE.md`, 24293B,
   sha256 `0a4b6700ffe7b3e312f9fd9539a542c229df9a7b230d1e90d8daf396ebad49fb`,
   claim extracted=79 inferred=0 ambiguous=9, status=compiled;
   快照 `pilot/sources/flash-ignition-reference.md` 24293B 同 sha,
   derived `pilot/derived/flash-ignition-reference.md` 538B
   sha256 `998444b26952038eed22c2784fd04ee03fc3fea974e9c4550280a7be92cf69bb`。
4. pilot/manifest.jsonl 与 wiki/manifest.jsonl 同步为同一份 18 行,
   8261B sha256 `6167129c95d5c35632baae5845bd12b4bc9629327f2d7bb020817c61016d67da`。

## 复验 stale 0 (本席实跑, 逐行 bytes+sha256 对正本)
- manifest.jsonl 18/18 对版, stale 0; 快照 18/18 对版; derived 缺失 0。
- manifest-merged.jsonl 47/47 对版, stale 0 (flash/SKILL.md 行 27596B 与重编后一致;
  其 stale_vs_cmd=true 是对指挥官旧 manifest 的标记, 未翻, 待指挥官侧重编对版)。
- manifest22.jsonl 23/23 对版, stale 0。
- pilot manifest == wiki manifest 逐字节相同。

## 诚实标注
- 本地登记+重编清零 ≠ 已推仓 ≠ 团队同版; 推仓仍主席裁后一包推。
- claim 三标是启发式行计数, 不是语义判定; 正本未改一字, 只刷新快照/derived/manifest。
- 不自销账, 待指挥官验收。
