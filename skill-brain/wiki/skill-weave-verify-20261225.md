# Skill 22格 derived 织链复验（2026-12-25 19:37 S3 实测）

James 令先施工完 Skill、应用起来。本席复验扩22格织链，不自销账、不碰 D1。

## 实测三零

- 孤儿 **0**：derived22 共 24 页（22 格 + 10h 薄格 + index），除 index 外 23 页入链全 ≥2（01a 入链 2，其余格入链 3，10h 入链 23，index 入链 25）。
- 断链 **0**：全页 `[[...]]` 与 Markdown 链接共 113 条，目标全在 derived22 页集内，断链清单为空。
- stale **0**：23 格正本现算 bytes+sha256 与 manifest22 登记逐件对版；derived 页 frontmatter `source_sha256` 与 manifest 逐件对版；derived 页正文含正本指针 23/23。

## manifest22 对版

- `wiki/manifest22.jsonl`：23 行（22 格 + 10h-融合-记忆编译薄格），7666B，sha256 `1f0f12c4b81d03ff2e84d3c6dcd5207dcfcec095a223015e93b179fe0a731aaf`，grid 唯一 23/23。
- 正本总字节 37130B（22 格 flash-ignition/grids 正本 + 10h 指挥官镜像 295B），逐件 bytes/sha 不符 0。
- derived 总字节 15996B（含 index 2707B）；manifest 格与 derived 页一一对应，多余 derived 0、缺 derived 0。
- index 织链 23 条，覆盖 23 格全，缺格 0；flash-ignition/grids 正本目录 23 文件（00-地图头 + 22 格），00 地图头不入 derived 属设计内。

## 判定与边界

- 判定：织链复验三零成立，manifest22 对版。derived 是编译层、正本是唯一真相，stale 以正本现算为准，本轮无漂移。
- 诚实边界：本复验只证本地织链与 manifest 对版；≠团队已拉同版、≠大脑目录卡已登记（embedding DEGRADED 仍挡）、≠语义搜索已通、≠指挥官验收。待指挥官验收，不自销账。
