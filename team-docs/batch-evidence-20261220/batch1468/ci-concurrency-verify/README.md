# batch1468 CI concurrency 补丁复核（2026-12-20 23:43 CST）

判定：**补丁仍可干净 apply / 未部署——部署仍待指挥官亲手走出远门凭证**（workflow 凭证规矩 2026-12-19）。本线只查不部署、未改 workflow、未推仓、未碰凭证。凭证扫描 0。

## 一手实数（本席 23:43 实算）

- 补丁：`~/workspace/brain-maintenance/batch700/ci-workflow-deploy-prep/ci-concurrency.patch`，**1,049B**，sha256 `698923b4…`，与 batch700 记录逐字对平。只动 `.github/workflows/ci.yml` +13 行（concurrency 块：group 按 dispatch 唯一/PR 号/ref，cancel-in-progress 豁免 v* 发布分支），无 team-docs paths-ignore（batch694 否决项未混入）。
- 目标仓：`~/workspace/repos/second-brain`，fetch 后 HEAD = origin/main = `197a72b2`（CMD108 nav skill grids split aebd66e），工作树干净。仓已自 batch700 时的 `aacedf7e` 前进多笔。
- 现行 ci.yml：**14,187B**，sha256 `38646be0…`，与 batch700 时逐字相同（ci.yml 本身未被后续提交触碰）；grep concurrency **无命中——仍未部署**；paths-ignore 仍只有 `mesh/**`。
- `git apply --check` 对当前 HEAD：**干净通过**（Checking patch .github/workflows/ci.yml，无冲突、无 fuzz 报告）。
- 临时副本真 apply（/tmp 隔离，未动仓内文件）：apply 后 ci.yml 14,187B → **15,054B**（+867B）；YAML 解析过；jobs 集不变（desktop / desktop-linux / eval-full / hooks-windows / smoke / test 共 6）；concurrency group 与 cancel-in-progress 表达式与补丁逐字相等。

## 部署单（不变，指挥官亲手一次性）

1. 仓内 apply 本补丁，只提交 `.github/workflows/ci.yml` 一件，提交说明带 batch605/694/700/1468 出处。
2. 推仓直接走 gw 总线出远门凭证（classic token 带 workflow 权限），不拿日常 OAuth 试错；凭证值不入聊/文件/日志，动前查大脑密钥库。
3. 推后回读：远端 ci.yml 含 concurrency 块、local=origin、提交号登记。
4. 验收：自然连推两笔，旧轮 conclusion=cancelled、新轮 success，带两轮号销账；macOS-retry 看门狗只处理 failure，cancelled 不触发。回滚 revert 部署提交即可。

## 待补

- 指挥官部署提交号 + 连推验收两轮号；一周权重分钟对账（batch605 估省约 337 job-分钟/日量级，prorated 估算非账单）。脑登记待 embedding 恢复。
