# batch594 CI 首跑一手回读

判定：**首跑真跑过 / 「首跑绿」不过——主 CI 全红，六弟转述须纠正**。一手源：gh CLI（gonghailink 账号）直查 `gonghailink/Second-Brain` Actions API，2026-12-20 19:38 CST 前后实查；窗口快照 `runs-window.json`（08:30–10:00Z 共 29 runs）。

## 对六弟 LIUDI065 转述的逐项核

| 转述 | 一手实数 | 判定 |
|---|---|---|
| 16:38 点绿钮恢复 Enabled，675 历史 runs | 首个新 run CI #237 创建 08:39:19Z（16:39 CST），与恢复时刻吻合 | 过（675 未复核，不冒充） |
| 首跑多轮完成，如 #248 3m55s | CI #248 09:54:04Z→09:57:59Z 恰 3m55s，但 conclusion=**failure** | 时长对、「绿」错 |
| ubuntu-slim 的 CI macOS auto-retry #258 Success 48s | #258 09:58:01Z→09:58:49Z 恰 48s，success；但现行 ci-macos-retry.yml runs-on=**ubuntu-latest**，非 slim | 结果对、slim 错 |
| gh/jq 面过 | retry job success（脚本内用 gh/jq），间接成立 | 基本过 |

## 真相三件

1. **主 CI 自恢复起全红**：今日 ci.yml runs failure=35、running=1、success=0（19:38 实查）。#248 六 job 五绿一红，红在 test job 的 `npm run test:coverage` 步（typecheck/check:scope 绿，其后 build 步 skipped）。即 test:coverage 红是唯一拦路虎，与 22:00 日报口径一致，归六弟修。
2. **slim 未落地**：三档提交 bfa7d79b（16:31 CST）把 retry 改 ubuntu-slim，随即 333e647c 同分钟回退全部 workflow 改动；现行所有 workflow grep ubuntu-slim=0。采集 slim 预算（batch585）的前提「slim 已验」不成立，探针 workflow 仍须真跑验证。
3. **retry 守卫在跑且绿**：macOS auto-retry 今日多轮 success（#248–#258 窗口内 11 轮全 success，单轮 10–48s），闹钟补跑器官活着，只是跑在标准机上计费。

## 待补

- test:coverage 红根因与修复回执（六弟线，今日全红 35 轮在烧分钟，concurrency 取消未落地前每推一轮全跑）。
- 三档预算制（concurrency/slim/timeout 收紧）重新落地与否指挥官裁——回退原因信里未见明说。
- 675 历史 runs 数、Billing 0.20/12 未一手复核（转述层保留）。
