# 槽位表审计转正实跑

判定：**候选正表审计过 / 正本切换待主会话**（测试 10/10 + batch388 回归
13/13 + batch381 回归 12/12 + batch385 回归 8/8，本席实跑）。
batch381 正本未覆盖（sha256 前后一致实证），切换与持续回填属主会话，
不冒充已转正生效。

## 转正实跑（2026-12-20 17:55 CST，`python3 audit_live.py`）

1. **种子表审计复现不过**：batch381 起表占用 6/7、缺口 **25**
   （running 缺实数 18 + 无 assign 事件 6 + S7 空槽无 emptied_at 1），
   与 batch388 审计结论逐项一致。
2. **证据销账 6/6**：种子六线盘面实物全在——eco-service165
   （batch227，51,801B）、pricing236（batch290，197,055B）、
   security142（batch202，687,512B）、wire-close186（batch242，
   20,928B）、govern-exec159（batch431，1,721B）、
   slot-table-reserve（batch381，26,928B，含后续快照件）。
   缺一线即拒转正（fail-closed，测试实证）。
3. **候选正表审计过**：六线交付落账（实物五字段）+ 同槽补位后继代
   （eco166/pricing238/security144/wire187/cockpit-face189/
   slot-table-backfill），S7 派本审计线（派单时刻 17:54:49 一手）。
   快照时刻审计：缺口 **0**、占用 **7/7**、补位判定 **silent**、
   交付对账 reconcile **过**（回报 6 / 表内 6 / 未回填 0）。
4. **proxy 明标不洗白**：种子线 started_at 真值无一手记录，用实物
   最早 mtime 作 proxy、后继代派单时刻取前代交付同轮补位口径，
   12 条 audit_note 事件逐条标 `started_at_source`；空槽分钟不以
   proxy 洗白，主会话回填真时刻后以真值为准（只补空不改实冲突
   拒收承 batch388）。
5. **stale 闸现场**：候选表快照 17:54:49，实跑时刻 live 审计过
   （120s 内）；测试以 18:44 时刻审计实证判不过（table_stale）——
   转正后不持续回填，审计自动翻不过，不靠记性。

首跑抓一处真问题当场修：govern-exec159 判定词「部分过/待补」含
占位标记被审计闸判 deliver_missing——判定词改「部分过」，其待补
事项（大脑四篇/书办/毛姆未清）仍在 batch431 原文登记，不藏。

## 实物

- `audit_live.py` 9,282B sha256 `1c5b63d4…ed9a`（import batch388/381
  真器官不重写）
- `slot-table-live.json` 12,714B sha256 `321b498e…bada` 候选正表
  （审计过才落盘）
- `audit-live-report.json` 8,350B sha256 `cf9f3f3e…aff6` 实跑报告
- `test_audit_live.py` 3,106B 测试 **10/10 过**

## 待补（如实）

- 主会话切换正本：以候选表替换 batch381 slot-table.json（或登记
  候选表为新正本路径）后，每派/收一线 assign/complete 同一轮回填；
  切换前补位哨仍双信号判定，不只读种子表。
- proxy 时刻回填真值：种子六线与后继代派单真时刻主会话补记，
  冲突拒收防篡改。
- 六弟席同表同审计同步（发信带哈希对版属主会话）；7 线试行
  18:44 判定（忙不过来退 6+1 不退 5，掌舵人 17:53 纠正）后
  Skill/大脑升版四步，embedding 仍 DEGRADED 阻断大脑写入。
- 未部署未接生产总线；钱/处罚永不 AI 终裁。
