# batch632 CI docs 修复信

判定：**发信过 / 六弟平移+绿运行号待回**。承 batch599 诊断「修法给六弟」+ batch594 首跑纠正销账发信格。

## 实物

- 信件 **CMD202612200084**《CI红根因定案：19件docs平移team-docs，带绿运行号销账》，3,961B，提交 `94302b6f` 已推账本仓 main，fetch 回读 local=origin=`94302b6fecf95286ba9fe12c5a51ea3ea6275384`。
- 本 README。

## 发信前一手复查（2026-12-20 20:08 CST）

- `git ls-files docs/` 仍 20 件 = 允许 1（docs/dashboard-architecture.md）+ tracked-but-ignored **19**，与 batch599 诊断逐字一致，未平移、未自愈。
- 19 件清单逐字入信（data-proxy v12/v13/distributor、cmd072 意见、采集登记、slim 清单、liudi-evidence-20261220-1400/ 六件等）。

## 信内要点

1. 根因：privacy guard 复发，非覆盖率阈值（无 thresholds）、非计时红（945e5c23 后未复发）；CI #271 唯一失败 guard 1，Tests 1 failed | 9593 passed。
2. 纠正转述：#248 是 failure 非绿，#258 是 ubuntu-latest 非 slim；以后报 CI 带 run 号+结论。
3. 修法：19 件 `git mv` 到 `team-docs/liudi-20261220/`（子目录整体平移，.mjs 同目录相对 import 不断链，平移后跑 verify）；勿削弱 guard、勿改 .gitignore docs/*；历史信旧路径不改写，今后用新路径；一推即验不分多推。
4. 验收：回信带平移提交号、verify 结果、**绿运行号**（test job 全绿才销账）。
5. 防复发结构闸（指挥官裁）：六弟推仓前自检 `git ls-files docs/` >1 即拦；证据默认 team-docs/。
6. 不在本单：ci.yml concurrency（batch605）指挥官走出远门凭证，六弟不动 workflow；顺带回 slim 回滚（333e647c）原因供三档重落裁定。

## 待补

- 六弟平移提交 + verify + 绿运行号回信 → 指挥官核 run 销账。
- docs/ 自检闸装机回执；slim 回滚原因。
- concurrency 补丁部署（batch605，出远门凭证）另线。
