# S2 语义解锁集预备更新v2证据（2026-12-22，停刷模板，待指挥官验收，不自销账）

- 缺口：解锁更新v1回链W1-W8干跑prepBuilt 8/8(31/0)，零后悔更新后加就绪8/8+正式执行门(23/0)，晨包update8登记21组85件407/0；三件逐件一致性未对账。
- 实算：v2三方对账逐件一致——名称/里程碑/依赖W1←P01 W2←P02+P12 W3←P16 W4←P09 W5←P08 W6←P07 W7←P05 W8←P11，prepBuilt=ready=8/8，正式门owner指挥官、注入字段含ruling_letter_id、停报≥4条，可注入0/8，三里程碑解锁集10/9/11全locked，待裁34三处一致，零后悔更新内解锁v1源登记新鲜对版。
- 状态机合成复跑：无ruling_letter_id恒pending/locked，部分裁定恒partial，全ruled只到unlocked-pending-execution-ruling，execution_allowed恒false；就绪/注入不等于放行，校准链缺口保持登记未擅自并入。
- 实物：unlock_set_prep_update_v2_2026_12_22.py 8206B sha256 4c4ad4ab；unlock-set-prep-update-v2-2026-12-22.json 9890B sha 838350dc（生成器实跑，晨包哈希不嵌防互嵌循环）；verify-unlock-set-prep-update-v2-2026-12-22.py 3249B sha 0f99a0f8。
- 验证：生成+验证两遍31/0，回归解锁更新31/0、零后悔更新23/0未破；校验器拒16类（自代裁/已执行/放行/winner/开密封/点名/删项/降阈值/生产/自销账/解锁当放行/待裁数变/未就绪/无裁定可注入/门缺信id/非locked）。
- 边界：ruling=null executed=false execution_allowed=false blind_scored=false(0/64) threshold=0.40 winner=null密封未开 reviewers_named=false items_deleted=0 productionReady=false self_closed=false；不部署、未打分、未揭盲、未点名、未合并删项。
- 待指挥官裁：解锁集先裁确认(P33/P34元波优先)、逐项裁定信字段定版、校准链依赖边补否、裁定过期天数(30天提案)、W1-W8注入序与正式注入确认、部分裁定登记落点。
