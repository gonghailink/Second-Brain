# 省额度 CI 改造稿（2026-12-20，五线二十批第2线）

承 batch19/actions-billing.md：私有仓 Free 每月 $12 计算额度 ≈2,000 Linux 分钟（Linux $0.006/分、Windows $0.010/分、macOS $0.062/分，外部源口径）；dispatch 422、permissions enabled=true，额度耗尽为强嫌疑未定案。本稿只备改造设计，**未推仓、未动凭证、未调 spending limit**（钱保留域；workflow 落仓走 gw 总线出远门凭证一次性推，见 AGENTS workflow 凭证规矩）。

## 现状实查（一手，2026-12-20 本地仓 ci.yml 280 行）

| job | runner | timeout | 触发 | 烧额度特征 |
|---|---|---|---|---|
| test | ubuntu | 15 | push/PR | 主力门，套件约 2 分钟（yml 注释实数） |
| smoke | ubuntu | 20 | push/PR | fetch-depth 0 全历史 |
| eval-full | ubuntu | 150 | 仅手动 | 已是手动，不动 |
| desktop | macos+windows matrix | 45 | push/PR | **最大烧点**：macOS 10 倍速，注释自认是为防 installer tag 才爆 |
| hooks-windows | windows | 30 | push/PR | Windows 1.67 倍速 |
| desktop-linux | ubuntu | 30 | push/PR | apt 装 WebKitGTK 栈，每跑重装 |

其余 workflow：aladdin-adsb 每小时 schedule、aladdin-daily 每日 2 次、brain-backup 每日、brain-singularity 每日、ci-macos-retry 每日 2 次+workflow_run、installer-release 仅 tag、release-tag/actions-probe 仅手动。paths-ignore mesh/** 已落地（001b90c7）。ci.yml 现**无 concurrency**（grep 实查 0 命中）。

## 改造五件（按省量排序）

### 1. desktop matrix 腿降频：日常 push 只跑 windows，macOS 改 tag/手动/路径触发
macOS 单价 $0.062/分 = Linux 10.3 倍。desktop 改：
```yaml
  desktop:
    strategy:
      fail-fast: false
      matrix:
        platform: ${{ (github.event_name == 'workflow_dispatch' || startsWith(github.ref, 'refs/tags/')) && fromJSON('["macos-latest","windows-latest"]') || fromJSON('["windows-latest"]') }}
```
并加路径门：仅 `installer/**` 变更才跑（用 dorny/paths-filter 或 job 级 if + changed-files；引入第三方 action 前过借智滤网，或自写 `git diff --name-only` 首步判定后 `exit 0` 跳过重步——零新依赖优先）。
风险对冲：macOS 分支 cfg(target_os) 日常不编译，靠 installer-v* tag 前手动全跑 + 每周一轮 schedule 全平台兜底（周跑 1 次 macOS ≈ 月 4 跑，可控）。ci-macos-retry 的存在理由（抽签抢机）随 macOS 日常腿取消而弱化，保留手动补跑、停每日 2 次 schedule。

### 2. concurrency 取消过期轮
```yaml
concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: ${{ github.event_name == 'pull_request' || github.ref != 'refs/heads/main' }}
```
main 连推不取消（保每提交一绿证的账本价值），PR/分支连推只跑最后一轮。五线一批高频推仓期，PR 侧省量最明显。

### 3. hooks-windows 路径门
仅 `scripts/ci/*.ps1`、`test/unit/*hooks*`、connect-ai-clients 相关变更时跑全步；无关 push 首步判定即绿跳。Windows 腿从「每推必跑」变「相关才跑」。

### 4. desktop-linux apt 缓存 + 路径门
同理仅 `installer/**` 变更跑；apt 包用 actions/cache 缓存 /var/cache/apt/archives，省每跑数分钟装包。非 installer 变更直接跳——它自认是 portability check 非 release gate，降频不伤门。

### 5. 定时类迁总线/降频（与 CI 分开记账）
- aladdin-adsb 每小时 ≈720 跑/月，是定时类最大头：迁 gw cron（总线神经定版）或降至每 3 小时；迁移前先核 CF 出口 429 现状是否仍在（yml 注释 2026-11-28 实证，迁前复测，不盲迁）。
- brain-backup/brain-singularity/aladdin-daily 每日级保留（备份是灵魂保险，不省这份）。
- ci-macos-retry 每日 2 次 schedule 停（见第 1 件），只留 workflow_run+手动。

## 省量估算（派生估算，假设标注）
假设单次全套 CI 现烧约 15–30 Linux 等效分钟（batch19 估算口径），其中 macOS 腿 5–10 分钟×10.3 ≈ 50–100 等效分钟为大头——即全套实际等效烧量可能达 65–130 分钟/推，2,000 分钟池只够约 15–30 推，与 12 月 474 提交、12-20 前后停摆时间线吻合。
改造后日常 push：test+smoke（ubuntu 约 5–10 分钟）+ windows 腿路径相关才跑 ≈ **5–12 等效分钟/推，省约八至九成**；月推 300 次计约 1,500–3,600 分钟——仍可能超池，故第 2 件 concurrency 与「代码推合并窗口」（双模式提效五件已有 15 分钟推仓合并）必须同用；超池部分靠等重置或 spending limit 小额（保留域呈裁）。

## 施工序与验收
1. 先落第 2 件（concurrency，零风险）+ 第 1 件 matrix 表达式，同一提交，出远门凭证推，仓回读 yml 全文对版。
2. 路径门三件（desktop/hooks-windows/desktop-linux）自写 diff 判定步，不引第三方；本地先以假变更集演练判定脚本。
3. Actions 恢复后（重置或调额）验：无关 push 一轮只跑 ubuntu 两 job 且绿；installer/** 变更一轮 windows 腿真跑；手动 dispatch 一轮 macOS+windows 双腿真跑；三轮运行号+分钟数记账对估算。
4. 回滚：单提交 revert 即回原样；macOS 周跑兜底先于日常腿取消落地，防 cfg 分支裸奔窗口。
判定：**稿过，施工待补**——落仓、回读、三轮验绿分钟账齐才算过；spending limit 调整与 adsb 迁总线分别呈裁/复测，不在本稿自决。
