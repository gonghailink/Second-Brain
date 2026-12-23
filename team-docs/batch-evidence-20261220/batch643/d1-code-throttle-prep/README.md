# batch643 D1 代码节流部署准备（2026-12-20 20:12 CST，未部署）

判定：**备齐过 / 部署待指挥官**。承 batch557 节流补丁 + batch590 索引两刀已落地 +
batch423 threads 窗口补丁。本包只做部署前复验与验收口径修正，未改 gw 仓、未部署、未写库。

## 复验实数（一手，本席实跑）

- `verify_throttle_prep.py`（3,047B）+ 测试 5/5 过，`result.json` 1,214B，凭证扫描 0。
- 节流补丁（batch557 `write-throttle.patch`）与 threads 补丁（batch423
  `store-threads-window.patch`）对当前仓 HEAD `65deeb09` **双双 git apply --check 过**。
- 仓工作树仍脏 3 件（batch581 admin 删除修复：CHANGELOG + admin-permissions +
  admin-access-control.test），与节流补丁两文件（core critical-writes、proxy
  cron-router）**零重叠**——节流可独立 apply，不必等 admin 件定版，但提交须分开，
  不许混包。
- 两目标行仍未打补丁形态（critical-writes:194、cron-router:216 实查），无重复施工。

## 今日用量与收益口径修正（一手）

- D1 UTC 日 2026-12-20（CST 08:00 起）20:12 取数：总写 **14,533/100,000**、
  总读 2,260,543/5,000,000；gonghai-gw 写 14,385。离 70k 预警/90k 熔断仍远，
  但已超昨日全日写 12,905——**量涨主因是业务量，不是单次写数失控**。
- 索引两刀已落地（batch590，日省上限约 2,267 估算），今日数已含其部分效果。
- 代码节流收益封顶重算：last_status 同值写上限取观测 cron_jobs UPDATE
  1,279/日（LIUDI076 拆分转述层 678+601），不再用 1,440 理论值；
  last_used 843/日（转述层）只省同钥匙 60 秒内重复，比例未知，
  情景 25%/50%/75% = 211/422/632。代码刀合计情景 **1,490–1,911 写/日**。
- **验收口径修正**：batch557「次日 <10,000」目标按今日量级已不现实
  （14,533 未过半日夜），硬追绝对数会误判。改判据为单位量：
  请求日志每插入写数 11→10（已落地回读）、cron_jobs UPDATE 日计数部署后
  明显下台阶、last_used 更新粒度 ≤60 秒损失可接受；绝对写数只看趋势
  与 70k/90k 生存线，不作治愈判据。

## 部署序（指挥官执行，本包未执行）

1. 节流补丁 + threads 补丁同批 apply（与 admin 脏件分开提交）。
2. 跑 mesh 两测试文件应 27/27（batch423 口径）；tsc/CI 兜类型。
3. 部署 proxy（gw 总线凭证纪律照旧，workflow 件走出远门凭证）。
4. 回读：thread_status 正常、cron last_status 仍随变化更新、api_keys
   last_used_at 仍推进；次日日结对照 cron UPDATE 计数与写趋势。
5. 回滚：两补丁均单行条件收紧，`git revert` 部署提交即回原形态；
   索引回滚件 batch557 `rollback-indexes.sql` 仍成对在册。

待补：integrations/mcp_server_items 与 last_seen 读面另案（batch557 待补未变）；
日志保留期删行保留域；0047 三件入仓消漂移随部署批。
