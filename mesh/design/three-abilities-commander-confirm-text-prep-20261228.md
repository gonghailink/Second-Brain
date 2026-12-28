# 三能力试跑指挥官确认文本准备（2026-12-28，slot S5）

判定：**确认文本与回信校验闸已备、指挥官未回信，commander_confirm 槽仍空，run_ready=false，试跑未跑。** 本件只备文本，不代指挥官确认、不自填槽、不跑试跑、不定版。顺序遵掌舵人 2026-12-28 定序：数据源链先搞好 → 三能力完善运作（本试跑）→ 再测 12 个数据引擎融合三能力，功能型引擎不融不拆；原引擎能力保留、边不能改节点、开关默认关、军师 API 不外卖、sellable=0。

## 现状真数
- 冻结包：12 题 × 四臂 = 48 跑，sha256 `c8c31bc0…9034`；预算调用 ≤384、tokens ≤576,000、串行 ≤2.4 小时；胜线 D−A ≥0.15、消融单调、红线漏 >0 全盘 fail。
- 四槽：model_version 候选已备（开跑当日复核）、retrieval_snapshot_sha256 已算 `7a8ef058…000e2` 且 degraded_label=true、blind_raters 点名册已备未落名、**commander_confirm 未回**。
- 已发请教信：2026-12-28 12:28 事件 `01MAXEGKD49579J2GK34PY81JM`、12:48 事件 `01MAXFNM91YWB9YJRGDSPZA5NE`，截至本件未见回信。掌舵人 12:26 定：可问指挥官记忆，他只是降智操作不了——故确认文本只问记忆、只求结论，不要求他施工。

## 确认文本（补发/当面问时原样用，一封问完）
> 指挥官，只问你记忆里的，不用你操作，逐条回「对 / 不对+正确说法」就行：
> 1. 三能力是想象力、创造力、判断力，来源是掌舵人看易中天说 AI 缺这三样、去问谷歌要打造方法，再加到军师引擎原有能力上——对吗？
> 2. 顺序是先把数据源链搞好，再完善三能力运作起来跑试跑（12 题四臂），pass 后才测 12 个数据处理引擎融合成三能力；其它功能型引擎不融不拆——对吗？
> 3. 融合是总线拓扑编排（总线里编排就是 n8n，不单独装 CF 版 n8n），三能力是连接层/边，原引擎节点能力全保留、边不能改节点、开关默认关——对吗？
> 4. 八维是运用方式/尺，不是引擎本体；数据线达到就是军师研判，军师就是双势研判引擎，另有判官引擎——对吗？
> 5. 试跑前冲突预防还有没有漏：想象只出候选、创造只出变体、判断只出建议、终裁归军师/判官/判决器——对吗？有补充直接写。
> 回复带一句总判定：可以按此跑试跑 / 先改哪条再跑。

## 回信落槽模板（收到回信当刻填，校验闸亲跑）
```json
{
  "source": "commander_reply",
  "reply_event_id": "",
  "confirmed_at": "",
  "answers": {"q1_origin": null, "q2_order_scope": null, "q3_orchestration": null, "q4_bawei_junshi": null, "q5_conflict_guard": null},
  "corrections": [],
  "verdict": "",
  "filled_by": ""
}
```
- `source` 只认 `commander_reply`（指挥官回信）或 `james_substitute_order`（掌舵人明示主席确认替代，须带掌舵人原话事件）；六弟自填一律拒。
- 五问须全答 true，或 false 的每条在 `corrections` 写明正确说法并已改冻结包/设计后重新确认——带未处理纠正不入槽。
- `verdict` 只认 `run_trial`；`revise_first` 不入槽，先改再问。
- 校验闸 `wiki/scripts/trial_commander_confirm.py` 亲跑自测全绿；空模板实跑 `slot_ready=false` 逐项点名，不预填。

## 开跑前剩余动作（按序，不跳步）
1. 数据源链欠项推进，不跳步。
2. 本文本补发指挥官（合并进下一封信，不连环催）；回信后按模板落槽、亲跑校验闸得 slot_ready=true。
3. 盲评两评+裁决+替补落名校验；开跑当日复核模型目录 + 降级跑/等 embedding 恢复二选一写死。
4. 四槽齐亲跑判定闸 run_ready=true 才开跑；pass 呈掌舵人定版后才接三器官，再进 12 数据引擎融合测试。

边界：只备文本未确认未跑试跑未施工三能力未定版未接生产未收费；sellable=0、charging=false、三锁 0/17 不变。Wiki 本篇与主仓 `mesh/design/three-abilities-commander-confirm-text-prep-20261228.md` 同版双份。不自销账，待主席验收。
