# batch700 CI workflow 部署准备（2026-12-20 20:41 CST）

判定：**部署备齐过 / 未部署——部署动作归指挥官亲手走出远门凭证**（workflow 凭证规矩 2026-12-19 + 凭证亲力亲为）。本件只备件+复验，未改 workflow、未推仓、未碰任何凭证值。

## 备件实数（一手复验，verify_deploy_prep.py 9 检查全过）

- 仓 HEAD `aacedf7e`（mesh 信件提交），工作树干净；现行 `.github/workflows/ci.yml` 14,187B sha256 `38646be0…`，**无 concurrency 块（未部署实证）**，paths-ignore 只有 `mesh/**`。
- 补丁 `ci-concurrency.patch` 1,049B sha256 `698923b4…`（batch605 原样、batch694 裁定随件副本，哈希与 batch694 件逐字对平）：只动 ci.yml +13 行，`git apply --check` 对当前 HEAD 干净通过，临时副本真 apply 后 YAML 解析过，concurrency group / cancel-in-progress 表达式与 batch694 裁定逐字相等，jobs 集不变，无 team-docs ignore（否决项不混入）。
- 浪费仍在发生（20:38–20:41 gh 一手）：50626232628（9d6a095f）与 50626094424（42467a29）两套 CI 同时 in_progress，前套结论已被后推取代；此前 50625293438 起连续 success（CI 已转绿，batch688/六弟 LIUDI089 对平）。

## 部署单（指挥官亲手，一次性）

1. 在仓内 apply 本补丁，只提交 `.github/workflows/ci.yml` 一件，提交说明带 batch605/694/700 出处。
2. 推仓直接走 gw 总线出远门凭证（classic token 带 workflow 权限），不拿日常 OAuth 试错被拦；凭证值不入聊/文件/日志（大脑密钥库有记录，动前查库）。
3. 推后回读：远端 ci.yml 含 concurrency 块、本地=origin、提交号登记。

## 验收（部署后）

1. 自然连推两笔（证据增量即可）：旧轮 conclusion=cancelled、新轮跑完 success，带两轮号销账；macOS-retry 看门狗只处理 failure，cancelled 不触发。
2. PR 按号分组、workflow_dispatch 唯一组不互杀、v* 发布分支豁免——语义已在补丁注释与 batch605 核过，首个 PR/dispatch 时顺带对一眼。
3. 一周后对账权重分钟（batch605 估省 ~337 job-分钟/日量级，prorated 估算非账单），对 batch585 采集档预算口径。
4. 回滚：revert 部署提交即恢复，无数据面影响。

## 待补

- 指挥官部署提交号 + 连推验收两轮号；一周权重分钟对账。脑登记待 embedding 恢复。
