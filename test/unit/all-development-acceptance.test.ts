import { describe, expect, it } from "vitest";
import { evaluateAllDevelopmentAcceptance, planAllDevelopmentAcceptance } from "../../src/lib/all-development-acceptance-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import client from "../../public/js/all-development-acceptance.js";
import { readFileSync } from "node:fs";
const member = { session: { userId: "usr-m", role: "member" as const, exp: 1900000000 } };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("all development acceptance 全部开发验收 (price=null)", () => {
  it("one verdict over close/mothership-final/progress/revenue-total, deploy waits nod", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateAllDevelopmentAcceptance(b, { today: "2026-12-23" }) as any;
    expect(r.ok).toBe(true); expect(r.acceptance_pass).toBe(true); expect(r.aligned).toBe(true);
    expect(r.development_complete).toBe(true);
    expect(r.price).toBeNull(); expect(r.purchasable).toBe(false); expect(r.deployed).toBe(false);
    expect(r.can_deploy).toBe(false); expect(r.can_open_income).toBe(false);
    expect(r.sellable).toBe(0); expect(r.transactions).toBe(0);
    expect(r.pending).toEqual(["deployment", "final_price", "payment_opening", "call_opening"]);
    expect(r.faces).toEqual(["all_development_close", "mothership_final_acceptance", "progress_alignment_acceptance", "revenue_total_acceptance", "membership_cockpit_close_check", "membership_close", "revenue_true_close", "cockpit_close_total_acceptance", "revenue_same_ledger", "revenue_renewal_ledger"]);
    expect(r.face_checks).toEqual([
      { face: "all_development_close", check: "all_development_close_pass" },
      { face: "mothership_final_acceptance", check: "mothership_final_pass" },
      { face: "progress_alignment_acceptance", check: "progress_alignment_pass" },
      { face: "revenue_total_acceptance", check: "revenue_total_honest" },
      { face: "membership_cockpit_close_check", check: "membership_cockpit_ops_wired" },
      { face: "membership_close", check: "membership_close_pass" },
      { face: "revenue_true_close", check: "revenue_true_close_accepted" },
      { face: "cockpit_close_total_acceptance", check: "cockpit_close_total_pass" },
      { face: "revenue_same_ledger", check: "revenue_same_ledger_monthly" },
      { face: "revenue_renewal_ledger", check: "revenue_renewal_ledger_monthly" },
    ]);
    expect(r.checks.length).toBeGreaterThanOrEqual(17);
    expect(r.checks.every((c: any) => c.pass === true)).toBe(true);
    const names = r.checks.map((c: any) => c.name);
    for (const n of ["all_development_close_pass", "mothership_final_pass", "progress_alignment_pass", "revenue_total_honest", "pending_reserved_only", "record_fresh_not_stale", "deploy_after_all_dev_only", "no_face_claims_deployed_or_purchasable", "price_null_sellable_zero", "membership_cockpit_ops_wired", "membership_close_pass", "revenue_true_close_accepted", "cockpit_close_total_pass", "revenue_same_ledger_monthly", "revenue_renewal_ledger_monthly", "pending_price_all_faces_honest", "ten_faces_listed"]) expect(names).toContain(n);
  });
  it("stale fails, claiming deployable throws, garbage throws", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const stale = evaluateAllDevelopmentAcceptance(b, { today: "2026-12-26" }) as any;
    expect(stale.acceptance_pass).toBe(false); expect(stale.development_complete).toBe(false);
    expect(() => evaluateAllDevelopmentAcceptance(b, { today: "2026-12-23", can_deploy: true })).toThrow();
    expect(() => evaluateAllDevelopmentAcceptance(b, [] as never)).toThrow();
    expect(planAllDevelopmentAcceptance(b, "2026-12-24").acceptance_pass).toBe(true);
  });
  it("backend whitelisted read-only", async () => {
    expect(UI_WHITELIST["admin-superset"]).toContain("all_development_acceptance");
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = await b["admin-superset"].all_development_acceptance(member);
    expect(r.price).toBeNull(); expect(r.deployed).toBe(false); expect(r.can_deploy).toBe(false);
  });
  it("frontend fail-closed and index wired", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateAllDevelopmentAcceptance(b, { today: "2026-12-23" }) as any;
    expect(client.renderAllDevelopmentAcceptance(r)).toContain("全部开发验收");
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, price: 1 })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, deployed: true })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, can_deploy: true })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, acceptance_pass: false })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, pending: [] })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, faces: r.faces.slice(0, 8) })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, face_checks: r.face_checks.slice(0, 9) })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, checks: r.checks.filter((c: any) => c.name !== "revenue_renewal_ledger_monthly").concat([{ name: "filler", pass: true }]) })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, checks: r.checks.concat([{ name: "ten_faces_listed", pass: true }]) })).toThrow();
    // exact record/settled/blockers: loose >=8 / any-nonempty / unvalidated date must fail closed
    expect(r.record_date).toBe("2026-12-23");
    expect(r.settled_count).toBe(10);
    expect(r.blockers.length).toBeGreaterThanOrEqual(1);
    expect(r.blockers.every((b: string) => /^(cockpit_final|package_final|progress_alignment|deploy_acceptance):.+/.test(b))).toBe(true);
    expect(r.checks.map((c: any) => c.name)).toContain("record_settled_blockers_exact");
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, record_date: "2020-01-01" })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, record_date: "garbage" })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, settled_count: 8 })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, settled_count: 99 })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, blockers: ["x"] })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, blockers: [r.blockers[0], r.blockers[0]] })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, blockers: [] })).toThrow();
    // render zh only: no raw english check names leak to user
    const rendered = client.renderAllDevelopmentAcceptance(r);
    expect(rendered).toContain("十面清单精确");
    expect(rendered).not.toContain("ten_faces_listed");
    expect(rendered).not.toContain("all_development_close_pass");
    // exact binding: extra filler or reordered checks must fail closed
    expect(r.checks.length).toBe(26);
    // direct-only total gate: early mother-ship has no agent channel,
    // so share-0 true-close + same/renewal books must pass here too
    expect(r.checks.map((c: any) => c.name)).toContain("revenue_allocation_buckets_direct_only_exact");
    expect(rendered).toContain("直营分配桶精确");
    expect(rendered).not.toContain("revenue_allocation_buckets_direct_only_exact");
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, checks: r.checks.filter((c: any) => c.name !== "revenue_allocation_buckets_direct_only_exact").concat([{ name: "filler24", pass: true }]) })).toThrow();
    expect(r.checks.map((c: any) => c.name)).toContain("record_cross_face_consistent");
    // stage order cross-face: 顺序不乱 must hold at the total gate, not only inside faces
    expect(r.current_stage).toBe("cockpit_ui_membership");
    expect(r.next_stage).toBe("deployment");
    expect(r.checks.map((c: any) => c.name)).toContain("stage_order_cross_face_consistent");
    expect(rendered).toContain("驾驶舱与会员收尾");
    expect(rendered).not.toContain("cockpit_ui_membership");
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, current_stage: "deployment" })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, next_stage: "income" })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, checks: r.checks.filter((c: any) => c.name !== "stage_order_cross_face_consistent").concat([{ name: "filler20", pass: true }]) })).toThrow();
    expect(rendered).toContain("具名阻断");
    // stage table direct: labels alone can lie, pin the 5-stage table + deploy-order done flags
    expect(r.stages).toEqual([{key:"skeleton",status:"done"},{key:"organs",status:"in_progress"},{key:"cockpit_ui_membership",status:"in_progress"},{key:"deployment",status:"pending_reserved"},{key:"income",status:"pending_reserved"}]);
    expect(r.checks.map((c: any) => c.name)).toContain("stage_table_direct_exact");
    expect(rendered).toContain("骨架已成");
    expect(rendered).not.toContain("pending_reserved");
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stages: r.stages.map((x:any)=>x.key==="deployment"?{...x,status:"done"}:x) })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stages: r.stages.slice(0,4) })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, checks: r.checks.filter((c: any) => c.name !== "stage_table_direct_exact").concat([{ name: "filler21", pass: true }]) })).toThrow();
    // stage dates/evidence/labels exact: summary or date drift behind honest status must fail
    expect(r.checks.map((c: any) => c.name)).toContain("stage_table_dates_evidence_exact");
    expect(r.stage_table).toEqual([
      {key:"skeleton",order:1,date:"2026-12-22",status:"done",summary_zh:"20栏目骨架全立, 接口+功能+权限先行",evidence:"docs/skeleton 20栏目",deploy_key:"skeleton",deploy_label_zh:"骨架",deploy_done:true,status_zh:"已完成",deploy_state_zh:"部署顺序已过"},
      {key:"organs",order:2,date:"2026-12-22",status:"in_progress",summary_zh:"20引擎模块化整合总线已部署确认, 器官继续长",evidence:"gw /engines 掌舵人18:50确认",deploy_key:"organs",deploy_label_zh:"器官",deploy_done:true,status_zh:"进行中",deploy_state_zh:"部署顺序已过"},
      {key:"cockpit_ui_membership",order:3,date:"2026-12-23",status:"in_progress",summary_zh:"驾驶舱20面板全接+套餐四档定版, UI与公共会员收尾中",evidence:"12:23里程碑+四档16:04定版CMD061",deploy_key:"ui_membership",deploy_label_zh:"驾驶舱UI+公共会员收尾",deploy_done:false,status_zh:"进行中",deploy_state_zh:"部署顺序未到"},
      {key:"deployment",order:4,date:"2026-12-23",status:"pending_reserved",summary_zh:"UI+会员收尾后才部署, 等掌舵人点头",evidence:"掌舵人11:15-11:20顺序令",deploy_key:"deploy",deploy_label_zh:"部署",deploy_done:false,status_zh:"待保留",deploy_state_zh:"部署顺序未到"},
      {key:"income",order:5,date:"2026-12-23",status:"pending_reserved",summary_zh:"部署后开收入, 价格未定付费未接",evidence:"掌舵人12:12先开发",deploy_key:"income",deploy_label_zh:"开收入",deploy_done:false,status_zh:"待保留",deploy_state_zh:"部署顺序未到"},
    ]);
    // evidence exposed exact: summary/evidence must reach payload+render, not only backend-internal pin
    expect(r.checks.map((c: any) => c.name)).toContain("stage_evidence_exposed_exact");
    expect(rendered).toContain("阶段证据外露精确");
    expect(rendered).toContain("等掌舵人点头");
    expect(rendered).toContain("掌舵人11:15-11:20顺序令");
    expect(rendered).toContain("价格未定付费未接");
    expect(rendered).not.toContain("stage_evidence_exposed_exact");
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_table: r.stage_table.map((x:any)=>x.key==="deployment"?{...x,summary_zh:"已部署上线"}:x) })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_table: r.stage_table.map((x:any)=>x.key==="cockpit_ui_membership"?{...x,summary_zh:"驾驶舱20面板全接+套餐三档定版, UI与公共会员收尾中",evidence:"12:23里程碑+套餐13:06暂定"}:x) })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_table: r.stage_table.map((x:any)=>x.key==="income"?{...x,evidence:"已收款"}:x) })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_table: r.stage_table.map((x:any)=>{const {evidence,...rest}=x;return rest;}) })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, checks: r.checks.filter((c: any) => c.name !== "stage_evidence_exposed_exact").concat([{ name: "filler24", pass: true }]) })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, checks: r.checks.filter((c: any) => c.name !== "stage_evidence_exposed_exact").concat([{ name: "filler23", pass: true }]) })).toThrow();
    // stage status exposed: evidence rows must show per-stage state zh, organs semantic diff visible
    expect(r.checks.map((c: any) => c.name)).toContain("stage_status_exposed_exact");
    expect(rendered).toContain("阶段状态外露精确");
    expect(rendered).toContain("骨架（2026-12-22 · 已完成 · 部署顺序已过）");
    expect(rendered).toContain("器官（2026-12-22 · 进行中 · 部署顺序已过）");
    expect(rendered).toContain("部署（2026-12-23 · 待保留 · 部署顺序未到）");
    expect(rendered).not.toContain("stage_status_exposed_exact");
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_table: r.stage_table.map((x:any)=>x.key==="deployment"?{...x,status_zh:"已完成"}:x) })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_table: r.stage_table.map((x:any)=>x.key==="organs"?{...x,deploy_state_zh:"部署顺序未到"}:x) })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, checks: r.checks.filter((c: any) => c.name !== "stage_status_exposed_exact").concat([{ name: "filler24", pass: true }]) })).toThrow();
    // stage status summary: counts derived from rows, not hand-claimed
    expect(r.stage_status_summary).toEqual({"total":5,"done":1,"in_progress":2,"pending_reserved":2,"deploy_passed":2,"deploy_not_yet":3,"current_order":3,"next_order":4,"done_labels_zh":["骨架"],"in_progress_labels_zh":["器官","驾驶舱UI+公共会员收尾"],"pending_labels_zh":["部署","开收入"],"deploy_passed_labels_zh":["骨架","器官"],"deploy_not_yet_labels_zh":["驾驶舱UI+公共会员收尾","部署","开收入"],"current_label_zh":"驾驶舱UI+公共会员收尾","next_label_zh":"部署","summary_segments_zh":["已完成1（骨架）","进行中2（器官、驾驶舱UI+公共会员收尾）","待保留2（部署、开收入）","部署顺序已过2（骨架、器官）","未到3（驾驶舱UI+公共会员收尾、部署、开收入）","当前第3阶段（驾驶舱UI+公共会员收尾）","下一阶段（部署）"],"summary_segment_kinds_zh":["已完成","进行中","待保留","部署顺序已过","部署顺序未到","当前阶段","下一阶段"],"summary_segment_count":7,"summary_segment_kind_distinct_count":7,"summary_segment_kinds_unique":true,"summary_segment_kind_density":1,"summary_segment_kind_duplicate_count":0,"summary_segment_kind_duplicate_density":0,"summary_segment_kind_density_sum":1,"summary_segment_kind_minus_duplicate_density":1,"summary_segment_pairs_zh":[{"position":1,"kind_zh":"已完成","segment_zh":"已完成1（骨架）"},{"position":2,"kind_zh":"进行中","segment_zh":"进行中2（器官、驾驶舱UI+公共会员收尾）"},{"position":3,"kind_zh":"待保留","segment_zh":"待保留2（部署、开收入）"},{"position":4,"kind_zh":"部署顺序已过","segment_zh":"部署顺序已过2（骨架、器官）"},{"position":5,"kind_zh":"部署顺序未到","segment_zh":"未到3（驾驶舱UI+公共会员收尾、部署、开收入）"},{"position":6,"kind_zh":"当前阶段","segment_zh":"当前第3阶段（驾驶舱UI+公共会员收尾）"},{"position":7,"kind_zh":"下一阶段","segment_zh":"下一阶段（部署）"}],"summary_segment_positions":[1,2,3,4,5,6,7],"summary_segment_positions_contiguous":true,"summary_segment_first_position":1,"summary_segment_last_position":7,"summary_segment_position_span":7,"summary_segment_position_distinct_count":7,"summary_segment_positions_unique":true,"summary_segment_position_gap_count":0,"summary_segment_position_span_density":1,"summary_segment_position_gap_density":0,"summary_segment_position_density_sum":1,"summary_segment_position_span_minus_gap_density":1,"summary_segment_missing_positions":[],"summary_segment_missing_count":0,"summary_segment_missing_positions_zh":"无","summary_segment_has_missing":false,"summary_segment_first_missing_position":0,"summary_segment_last_missing_position":0,"summary_segment_missing_share":0,"summary_segment_present_share":1,"summary_segment_missing_present_share_sum":1,"summary_segment_present_minus_missing_share":1,"summary_segment_present_count":7,"summary_segment_present_positions_zh":"1、2、3、4、5、6、7","summary_segment_present_plus_missing_count":7,"summary_segment_present_positions":[1,2,3,4,5,6,7],"summary_segment_has_present":true,"summary_segment_first_present_position":1,"summary_segment_last_present_position":7,"summary_segment_present_minus_missing_count":7,"summary_segment_present_span":7,"summary_segment_present_distinct_count":7,"summary_segment_present_positions_unique":true,"summary_segment_present_positions_contiguous":true,"summary_segment_present_gap_count":0,"summary_segment_present_span_density":1,"summary_segment_present_gap_density":0,"summary_segment_present_density_sum":1,"summary_segment_present_span_minus_gap_density":1,"summary_segment_missing_span":0,"summary_segment_missing_distinct_count":0,"summary_segment_missing_positions_unique":true,"summary_segment_missing_positions_contiguous":true,"summary_segment_missing_gap_count":0,"summary_segment_missing_span_density":0,"summary_segment_missing_gap_density":0,"summary_segment_missing_density_sum":0,"summary_segment_missing_span_minus_gap_density":0,"summary_segment_span_minus_count":0,"summary_zh":"五阶段：已完成1（骨架） · 进行中2（器官、驾驶舱UI+公共会员收尾） · 待保留2（部署、开收入） · 部署顺序已过2（骨架、器官） · 未到3（驾驶舱UI+公共会员收尾、部署、开收入） · 当前第3阶段（驾驶舱UI+公共会员收尾） · 下一阶段（部署）"});
    expect(r.checks.map((c: any) => c.name)).toContain("stage_status_summary_exposed_exact");
    expect(rendered).toContain("阶段状态汇总外露精确");
    expect(rendered).toContain("阶段汇总 · 已完成1：骨架");
    expect(rendered).toContain("阶段汇总 · 进行中2：器官、驾驶舱UI+公共会员收尾");
    expect(rendered).toContain("阶段汇总 · 待保留2：部署、开收入");
    expect(rendered).toContain("阶段汇总 · 部署顺序已过2：骨架、器官");
    expect(rendered).toContain("阶段汇总 · 部署顺序未到3：驾驶舱UI+公共会员收尾、部署、开收入");
    expect(rendered).toContain("阶段汇总 · 当前第3阶段：驾驶舱UI+公共会员收尾 · 下一阶段：部署");
    // summary_zh full named sentence must reach render, not only payload validation
    expect(rendered).toContain(r.stage_status_summary.summary_zh);
    expect(rendered).toContain("阶段汇总总句 · 五阶段：已完成1（骨架）");
    // total sentence segments structured: join reconciles, each segment renders named
    expect(r.stage_status_summary.summary_segments_zh).toHaveLength(7);
    expect("五阶段：" + r.stage_status_summary.summary_segments_zh.join(" · ")).toBe(r.stage_status_summary.summary_zh);
    for (const seg of r.stage_status_summary.summary_segments_zh) expect(rendered).toContain("：" + seg);
    // segments carry kind+count: scan tells which group each segment is, reorder visible
    expect(r.stage_status_summary.summary_segment_count).toBe(7);
    expect(r.stage_status_summary.summary_segment_kinds_zh).toEqual(["已完成","进行中","待保留","部署顺序已过","部署顺序未到","当前阶段","下一阶段"]);
    expect(rendered).toContain("阶段汇总分段1/7 · 已完成：已完成1（骨架）");
    expect(rendered).toContain("阶段汇总分段7/7 · 下一阶段：下一阶段（部署）");
    expect(rendered).not.toContain("summary_segment_kinds_zh");
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_kinds_zh: [...r.stage_status_summary.summary_segment_kinds_zh].reverse()} })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_count: 6} })).toThrow();
    // kinds derived from same pairs as segments, all distinct: dup kind cannot hide
    expect(r.stage_status_summary.summary_segment_kind_distinct_count).toBe(7);
    expect(r.stage_status_summary.summary_segment_kinds_unique).toBe(true);
    expect(rendered).toContain("阶段汇总分段种类 · 共7类各一段");
    expect(rendered).not.toContain("summary_segment_kinds_unique");
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_kinds_unique: false} })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_kind_distinct_count: 6} })).toThrow();
    // kind density mirrors position density: distinct count alone hides fill ratio / duplicate margin
    expect(r.stage_status_summary.summary_segment_kind_density).toBe(1);
    expect(r.stage_status_summary.summary_segment_kind_duplicate_count).toBe(0);
    expect(r.stage_status_summary.summary_segment_kind_duplicate_density).toBe(0);
    expect(r.stage_status_summary.summary_segment_kind_density_sum).toBe(1);
    expect(r.stage_status_summary.summary_segment_kind_minus_duplicate_density).toBe(1);
    expect(rendered).toContain("种类密度100% · 重复种类0个 · 重复密度0% · 种类密度和100% · 种类减重复密度差100%");
    expect(rendered).not.toContain("summary_segment_kind_density");
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_kind_density: 0.5} })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_kind_duplicate_count: 1} })).toThrow();
    // kind+segment exposed as explicit pairs: consumer never zips two parallel arrays by index
    expect(r.stage_status_summary.summary_segment_pairs_zh).toEqual(r.stage_status_summary.summary_segment_kinds_zh.map((k: string, i: number)=>({position:i+1,kind_zh:k,segment_zh:r.stage_status_summary.summary_segments_zh[i]})));
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_pairs_zh: r.stage_status_summary.summary_segment_pairs_zh.map((x: any, i: number)=>i===0?{...x,position:7}:x)} })).toThrow();
    expect(r.stage_status_summary.summary_segment_positions).toEqual([1,2,3,4,5,6,7]);
    expect(r.stage_status_summary.summary_segment_positions_contiguous).toBe(true);
    expect(r.stage_status_summary.summary_segment_first_position).toBe(1);
    expect(r.stage_status_summary.summary_segment_last_position).toBe(7);
    expect(rendered).toContain("阶段汇总分段位置 · 1至7连续");
    expect(r.stage_status_summary.summary_segment_position_span).toBe(7);
    expect(r.stage_status_summary.summary_segment_position_distinct_count).toBe(7);
    expect(r.stage_status_summary.summary_segment_positions_unique).toBe(true);
    expect(r.stage_status_summary.summary_segment_position_gap_count).toBe(0);
    expect(rendered).toContain("跨度7无缺号");
    expect(r.stage_status_summary.summary_segment_position_span_density).toBe(1);
    expect(r.stage_status_summary.summary_segment_span_minus_count).toBe(0);
    expect(r.stage_status_summary.summary_segment_position_gap_density).toBe(0);
    expect(r.stage_status_summary.summary_segment_position_span_density + r.stage_status_summary.summary_segment_position_gap_density).toBe(1);
    expect(rendered).toContain("跨度密度100%");
    expect(r.stage_status_summary.summary_segment_missing_positions).toEqual([]);
    expect(r.stage_status_summary.summary_segment_missing_positions.length).toBe(r.stage_status_summary.summary_segment_position_gap_count);
    expect(rendered).toContain("缺号位置无");
    expect(r.stage_status_summary.summary_segment_missing_count).toBe(0);
    expect(r.stage_status_summary.summary_segment_missing_count).toBe(r.stage_status_summary.summary_segment_missing_positions.length);
    expect(r.stage_status_summary.summary_segment_missing_positions_zh).toBe("无");
    expect(rendered).toContain("缺号清单无（共0个）");
    expect(r.stage_status_summary.summary_segment_has_missing).toBe(false);
    expect(r.stage_status_summary.summary_segment_first_missing_position).toBe(0);
    expect(r.stage_status_summary.summary_segment_last_missing_position).toBe(0);
    expect(r.stage_status_summary.summary_segment_missing_share).toBe(0);
    expect(rendered).toContain("有无缺号无 · 首末缺号无 · 缺号占比0%");
    expect(r.stage_status_summary.summary_segment_present_share).toBe(1);
    expect(r.stage_status_summary.summary_segment_missing_present_share_sum).toBe(1);
    expect(r.stage_status_summary.summary_segment_present_minus_missing_share).toBe(1);
    expect(rendered).toContain("在位占比100% · 缺号在位占比和100% · 在位减缺号占比差100%");
    expect(r.stage_status_summary.summary_segment_present_count).toBe(7);
    expect(r.stage_status_summary.summary_segment_present_positions_zh).toBe("1、2、3、4、5、6、7");
    expect(r.stage_status_summary.summary_segment_present_plus_missing_count).toBe(7);
    expect(r.stage_status_summary.summary_segment_present_positions).toEqual([1,2,3,4,5,6,7]);
    expect(r.stage_status_summary.summary_segment_has_present).toBe(true);
    expect(r.stage_status_summary.summary_segment_first_present_position).toBe(1);
    expect(r.stage_status_summary.summary_segment_last_present_position).toBe(7);
    expect(r.stage_status_summary.summary_segment_present_minus_missing_count).toBe(7);
    expect(r.stage_status_summary.summary_segment_present_span).toBe(7);
    expect(r.stage_status_summary.summary_segment_present_distinct_count).toBe(7);
    expect(r.stage_status_summary.summary_segment_present_positions_unique).toBe(true);
    expect(r.stage_status_summary.summary_segment_present_positions_contiguous).toBe(true);
    expect(r.stage_status_summary.summary_segment_present_gap_count).toBe(0);
    expect(r.stage_status_summary.summary_segment_present_span_density).toBe(1);
    expect(r.stage_status_summary.summary_segment_present_gap_density).toBe(0);
    expect(r.stage_status_summary.summary_segment_position_density_sum).toBe(1);
    expect(r.stage_status_summary.summary_segment_position_span_minus_gap_density).toBe(1);
    expect(r.stage_status_summary.summary_segment_present_density_sum).toBe(1);
    expect(r.stage_status_summary.summary_segment_present_span_minus_gap_density).toBe(1);
    expect(r.stage_status_summary.summary_segment_present_span_density + r.stage_status_summary.summary_segment_present_gap_density).toBe(1);
    expect(rendered).toContain("在位清单1、2、3、4、5、6、7（共7个） · 在位加缺号7个 · 首末在位1至7 · 在位减缺号7个 · 在位跨度7连续无缺口 · 在位跨度密度100% · 在位缺口密度0% · 在位密度和100% · 在位跨度减缺口密度差100%");
    // missing span family mirrors present: no missing honestly span 0 densities 0
    expect(r.stage_status_summary.summary_segment_missing_span).toBe(0);
    expect(r.stage_status_summary.summary_segment_missing_distinct_count).toBe(0);
    expect(r.stage_status_summary.summary_segment_missing_positions_unique).toBe(true);
    expect(r.stage_status_summary.summary_segment_missing_positions_contiguous).toBe(true);
    expect(r.stage_status_summary.summary_segment_missing_gap_count).toBe(0);
    expect(r.stage_status_summary.summary_segment_missing_span_density).toBe(0);
    expect(r.stage_status_summary.summary_segment_missing_gap_density).toBe(0);
    expect(r.stage_status_summary.summary_segment_missing_density_sum).toBe(0);
    expect(r.stage_status_summary.summary_segment_missing_span_minus_gap_density).toBe(0);
    expect(rendered).toContain("缺号密度和0% · 缺号跨度减缺口密度差0%");
    expect(rendered).toContain("缺号跨度0无缺号");
    expect(rendered).not.toContain("summary_segment_missing_span");
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_missing_span: 7} })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_missing_positions_contiguous: false} })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_missing_density_sum: 1} })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_missing_span_minus_gap_density: 1} })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_present_count: 6} })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_first_present_position: 2} })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_present_positions: [1,2,3]} })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_present_share: 0.5} })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_present_span: 6} })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_present_positions_contiguous: false} })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_present_gap_count: 1} })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_present_span_density: 0.5} })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_present_gap_density: 0.5} })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_present_density_sum: 0.5} })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_position_density_sum: 0.5} })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_has_missing: true} })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_first_missing_position: 3} })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_missing_share: 0.5} })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_missing_count: 1} })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_missing_positions_zh: "3"} })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_missing_positions: [3]} })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_position_span_density: 0.5} })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_span_minus_count: 1} })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_position_gap_density: 0.5} })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_position_gap_count: 1} })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_positions_unique: false} })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_positions_contiguous: false} })).toThrow();
    expect(rendered).not.toContain("summary_segment_pairs_zh");
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_pairs_zh: r.stage_status_summary.summary_segment_pairs_zh.map((x: any, i: number)=>i===0?{...x,kind_zh:"进行中"}:x)} })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segment_pairs_zh: [...r.stage_status_summary.summary_segment_pairs_zh].reverse()} })).toThrow();
    expect(rendered).not.toContain("summary_segments_zh");
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_segments_zh: r.stage_status_summary.summary_segments_zh.slice(0,6)} })).toThrow();
    expect(rendered).not.toContain("done_labels_zh");
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, pending_labels_zh: ["部署"]} })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, current_label_zh: "部署"} })).toThrow();
    expect(rendered).not.toContain("stage_status_summary_exposed_exact");
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, done: 5} })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_status_summary: {...r.stage_status_summary, summary_zh: "五阶段全完成"} })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, checks: r.checks.filter((c: any) => c.name !== "stage_status_summary_exposed_exact").concat([{ name: "filler25", pass: true }]) })).toThrow();
    expect(rendered).toContain("阶段日期证据精确");
    expect(rendered).toContain("2026-12-22");
    expect(rendered).not.toContain("stage_table_dates_evidence_exact");
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_table: r.stage_table.map((x:any)=>x.key==="deployment"?{...x,date:"2026-12-20"}:x) })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_table: r.stage_table.map((x:any)=>x.key==="organs"?{...x,deploy_done:false}:x) })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, stage_table: r.stage_table.map((x:any)=>x.key==="income"?{...x,deploy_label_zh:"已开收入"}:x) })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, checks: r.checks.filter((c: any) => c.name !== "stage_table_dates_evidence_exact").concat([{ name: "filler22", pass: true }]) })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, checks: r.checks.filter((c: any) => c.name !== "record_cross_face_consistent").concat([{ name: "filler19", pass: true }]) })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, checks: r.checks.concat([{ name: "filler_extra", pass: true }]) })).toThrow();
    expect(() => client.validateAllDevelopmentAcceptance({ ...r, checks: [...r.checks].reverse() })).toThrow();
    expect(r.checks.slice(0, 10).map((c: any) => c.name)).toEqual(r.face_checks.map((fc: any) => fc.check));
    // direct-only evidence exposed: payload must carry the share-0 numbers, not only backend-internal check
    expect(r.direct_only_summary.agent_channel_share_of_recognized).toBe(0);
    expect(r.direct_only_summary.platform_share_of_agent_pct).toBeNull();
    expect(r.direct_only_summary.candidate_shares).toEqual({running_costs:40,development_token:30,survival_reserve:20,owner_living_small_share:10,cashout:0});
    expect(r.direct_only_summary.candidate_final).toBe(false);
    expect(r.direct_only_summary.books.map((x:any)=>[x.key,x.months])).toEqual([["revenue_true_close",null],["revenue_same_ledger",12],["revenue_renewal_ledger",24]]);
    // direct books expose exact check counts (9/8/9) + all-pass, frontend pins per book
    expect(r.direct_only_summary.books.map((x:any)=>[x.check_count,x.checks_all_pass])).toEqual([[9,true],[8,true],[9,true]]);
    expect(rendered).toContain("核9项全过");
    expect(rendered).toContain("核8项全过");
    const countLie={...r,direct_only_summary:{...r.direct_only_summary,books:r.direct_only_summary.books.map((x:any,i:number)=>i===1?{...x,check_count:9}:x)}};
    expect(()=>client.validateAllDevelopmentAcceptance(countLie)).toThrow();
    const passLie={...r,direct_only_summary:{...r.direct_only_summary,books:r.direct_only_summary.books.map((x:any,i:number)=>i===0?{...x,checks_all_pass:false}:x)}};
    expect(()=>client.validateAllDevelopmentAcceptance(passLie)).toThrow();
    // direct books check-count totals: 9+8+9=26, all passed, summary derived not hand-claimed
    expect(r.direct_only_summary.books.map((x:any)=>x.checks_passed_count)).toEqual([9,8,9]);
    expect(r.direct_only_summary.check_count_total).toBe(26);
    expect(r.direct_only_summary.checks_passed_total).toBe(26);
    expect(r.direct_only_summary.checks_all_pass).toBe(true);
    expect(rendered).toContain("三账核26项全过");
    expect(r.direct_only_summary.books.map((x:any)=>x.checks_failed_count)).toEqual([0,0,0]);
    expect(r.direct_only_summary.checks_failed_total).toBe(0);
    expect(r.direct_only_summary.checks_passed_share).toBe(1);
    expect(rendered).toContain("未过0项");
    // per-book pass rate: total rate alone hides which book slipped
    expect(r.direct_only_summary.books.map((x:any)=>x.checks_passed_share)).toEqual([1,1,1]);
    expect(r.direct_only_summary.books.map((x:any)=>x.checks_failed_share)).toEqual([0,0,0]);
    expect(rendered).toContain("通过率100%");
    const rateLie={...r,direct_only_summary:{...r.direct_only_summary,books:r.direct_only_summary.books.map((x:any,i:number)=>i===1?{...x,checks_passed_share:0.875}:x)}};
    expect(()=>client.validateAllDevelopmentAcceptance(rateLie)).toThrow();
    // summary min/full-pass: weighted total alone hides the weakest book
    expect(r.direct_only_summary.checks_passed_share_min).toBe(1);
    expect(r.direct_only_summary.books_full_pass_count).toBe(3);
    expect(rendered).toContain("逐账最低通过率100%");
    const minLie={...r,direct_only_summary:{...r.direct_only_summary,checks_passed_share_min:0.875}};
    expect(()=>client.validateAllDevelopmentAcceptance(minLie)).toThrow();
    const fullLie={...r,direct_only_summary:{...r.direct_only_summary,books_full_pass_count:2}};
    expect(()=>client.validateAllDevelopmentAcceptance(fullLie)).toThrow();
    // lowest pass rate must name the weakest books + spread, min value alone hides who slipped
    expect(r.direct_only_summary.checks_passed_share_min_book_keys).toEqual(["revenue_true_close","revenue_same_ledger","revenue_renewal_ledger"]);
    expect(r.direct_only_summary.checks_passed_share_min_books_count).toBe(3);
    expect(r.direct_only_summary.checks_passed_share_max).toBe(1);
    expect(r.direct_only_summary.checks_passed_share_spread).toBe(0);
    expect(rendered).toContain("最低账真判定账、同账12月、续费24月");
    expect(rendered).toContain("通过率极差0%");
    const minKeysLie={...r,direct_only_summary:{...r.direct_only_summary,checks_passed_share_min_book_keys:["revenue_same_ledger"]}};
    expect(()=>client.validateAllDevelopmentAcceptance(minKeysLie)).toThrow();
    const spreadLie={...r,direct_only_summary:{...r.direct_only_summary,checks_passed_share_spread:0.125}};
    expect(()=>client.validateAllDevelopmentAcceptance(spreadLie)).toThrow();
    // max value alone hides WHICH books are strongest; min count alone hides its share of books
    expect(r.direct_only_summary.checks_passed_share_max_book_keys).toEqual(["revenue_true_close","revenue_same_ledger","revenue_renewal_ledger"]);
    expect(r.direct_only_summary.checks_passed_share_max_books_count).toBe(3);
    expect(r.direct_only_summary.checks_passed_share_min_books_share).toBe(1);
    expect(rendered).toContain("最高账真判定账、同账12月、续费24月");
    expect(rendered).toContain("最低账占100%");
    const maxKeysLie={...r,direct_only_summary:{...r.direct_only_summary,checks_passed_share_max_book_keys:["revenue_true_close"]}};
    expect(()=>client.validateAllDevelopmentAcceptance(maxKeysLie)).toThrow();
    const minShareLie={...r,direct_only_summary:{...r.direct_only_summary,checks_passed_share_min_books_share:0.3333}};
    expect(()=>client.validateAllDevelopmentAcceptance(minShareLie)).toThrow();
    // min-book share exposed but max-book share missing: strongest books' share of all books hidden
    expect(r.direct_only_summary.checks_passed_share_max_books_share).toBe(1);
    expect(rendered).toContain("最高账占100%");
    const maxShareLie={...r,direct_only_summary:{...r.direct_only_summary,checks_passed_share_max_books_share:0.3333}};
    expect(()=>client.validateAllDevelopmentAcceptance(maxShareLie)).toThrow();
    // max/min book shares alone hide their gap and the non-max remainder: all tied must be explicit
    expect(r.direct_only_summary.checks_passed_share_max_min_books_share_diff).toBe(0);
    expect(r.direct_only_summary.checks_passed_share_non_max_books_count).toBe(0);
    expect(r.direct_only_summary.checks_passed_share_non_max_books_share).toBe(0);
    expect(r.direct_only_summary.checks_passed_share_all_books_tied).toBe(true);
    expect(rendered).toContain("最高最低账占比差0%");
    expect(rendered).toContain("非最高账占0%");
    expect(rendered).toContain("三账通过率并列");
    const diffLie={...r,direct_only_summary:{...r.direct_only_summary,checks_passed_share_max_min_books_share_diff:0.6667}};
    expect(()=>client.validateAllDevelopmentAcceptance(diffLie)).toThrow();
    const nonMaxLie={...r,direct_only_summary:{...r.direct_only_summary,checks_passed_share_non_max_books_share:0.3333}};
    expect(()=>client.validateAllDevelopmentAcceptance(nonMaxLie)).toThrow();
    const tiedLie={...r,direct_only_summary:{...r.direct_only_summary,checks_passed_share_all_books_tied:false}};
    expect(()=>client.validateAllDevelopmentAcceptance(tiedLie)).toThrow();
    // non-max remainder exposed but non-min complement and both remainders' names hidden
    expect(r.direct_only_summary.checks_passed_share_non_max_book_keys).toEqual([]);
    expect(r.direct_only_summary.checks_passed_share_non_min_books_count).toBe(0);
    expect(r.direct_only_summary.checks_passed_share_non_min_books_share).toBe(0);
    expect(r.direct_only_summary.checks_passed_share_non_min_book_keys).toEqual([]);
    expect(rendered).toContain("非最低账占0%");
    const nonMinLie={...r,direct_only_summary:{...r.direct_only_summary,checks_passed_share_non_min_books_share:0.3333}};
    expect(()=>client.validateAllDevelopmentAcceptance(nonMinLie)).toThrow();
    const nonMaxKeysLie={...r,direct_only_summary:{...r.direct_only_summary,checks_passed_share_non_max_book_keys:["revenue_true_close"]}};
    expect(()=>client.validateAllDevelopmentAcceptance(nonMaxKeysLie)).toThrow();
    // complements alone hide the overlap: all tied means every book is BOTH max and min, none is neither
    expect(r.direct_only_summary.checks_passed_share_both_max_min_books_count).toBe(3);
    expect(r.direct_only_summary.checks_passed_share_both_max_min_books_share).toBe(1);
    expect(r.direct_only_summary.checks_passed_share_both_max_min_book_keys).toEqual(["revenue_true_close","revenue_same_ledger","revenue_renewal_ledger"]);
    expect(r.direct_only_summary.checks_passed_share_neither_max_nor_min_books_count).toBe(0);
    expect(r.direct_only_summary.checks_passed_share_neither_max_nor_min_books_share).toBe(0);
    expect(r.direct_only_summary.checks_passed_share_neither_max_nor_min_book_keys).toEqual([]);
    expect(rendered).toContain("同为最高最低账占100%");
    expect(rendered).toContain("居中账占0%");
    const bothLie={...r,direct_only_summary:{...r.direct_only_summary,checks_passed_share_both_max_min_books_share:0.3333}};
    expect(()=>client.validateAllDevelopmentAcceptance(bothLie)).toThrow();
    const neitherKeysLie={...r,direct_only_summary:{...r.direct_only_summary,checks_passed_share_neither_max_nor_min_book_keys:["revenue_true_close"]}};
    expect(()=>client.validateAllDevelopmentAcceptance(neitherKeysLie)).toThrow();
    // both/neither alone hide the union: books at either extreme (max OR min) unnamed;
    // union + neither must partition all books, max + min = union + both (inclusion-exclusion)
    expect(r.direct_only_summary.checks_passed_share_either_max_or_min_books_count).toBe(3);
    expect(r.direct_only_summary.checks_passed_share_either_max_or_min_books_share).toBe(1);
    expect(r.direct_only_summary.checks_passed_share_either_max_or_min_book_keys).toEqual(["revenue_true_close","revenue_same_ledger","revenue_renewal_ledger"]);
    expect(r.direct_only_summary.checks_passed_share_either_max_or_min_books_count+r.direct_only_summary.checks_passed_share_neither_max_nor_min_books_count).toBe(3);
    expect(r.direct_only_summary.checks_passed_share_max_books_count+r.direct_only_summary.checks_passed_share_min_books_count).toBe(r.direct_only_summary.checks_passed_share_either_max_or_min_books_count+r.direct_only_summary.checks_passed_share_both_max_min_books_count);
    expect(rendered).toContain("最高或最低账占100%");
    const eitherLie={...r,direct_only_summary:{...r.direct_only_summary,checks_passed_share_either_max_or_min_books_share:0.6667}};
    expect(()=>client.validateAllDevelopmentAcceptance(eitherLie)).toThrow();
    const eitherKeysLie={...r,direct_only_summary:{...r.direct_only_summary,checks_passed_share_either_max_or_min_book_keys:["revenue_true_close"]}};
    expect(()=>client.validateAllDevelopmentAcceptance(eitherKeysLie)).toThrow();
    // complement partitions only had English keys: backend Chinese names must
    // ride along (frontend BOOK_ZH mapping alone can drift from backend truth)
    const allNames=["真判定账","同账12月","续费24月"];
    expect(r.direct_only_summary.checks_passed_share_min_book_names_zh).toEqual(allNames);
    expect(r.direct_only_summary.checks_passed_share_max_book_names_zh).toEqual(allNames);
    expect(r.direct_only_summary.checks_passed_share_non_max_book_names_zh).toEqual([]);
    expect(r.direct_only_summary.checks_passed_share_non_min_book_names_zh).toEqual([]);
    expect(r.direct_only_summary.checks_passed_share_both_max_min_book_names_zh).toEqual(allNames);
    expect(r.direct_only_summary.checks_passed_share_neither_max_nor_min_book_names_zh).toEqual([]);
    expect(r.direct_only_summary.checks_passed_share_either_max_or_min_book_names_zh).toEqual(allNames);
    expect(rendered).toContain("非最高账无");
    expect(rendered).toContain("同为最高最低账真判定账、同账12月、续费24月");
    const namesLie={...r,direct_only_summary:{...r.direct_only_summary,checks_passed_share_both_max_min_book_names_zh:["真判定账"]}};
    expect(()=>client.validateAllDevelopmentAcceptance(namesLie)).toThrow();
    const nonMaxNamesLie={...r,direct_only_summary:{...r.direct_only_summary,checks_passed_share_non_max_book_names_zh:["真判定账"]}};
    expect(()=>client.validateAllDevelopmentAcceptance(nonMaxNamesLie)).toThrow();
    const failedLie={...r,direct_only_summary:{...r.direct_only_summary,checks_failed_total:1}};
    expect(()=>client.validateAllDevelopmentAcceptance(failedLie)).toThrow();
    const totalLie={...r,direct_only_summary:{...r.direct_only_summary,check_count_total:25}};
    expect(()=>client.validateAllDevelopmentAcceptance(totalLie)).toThrow();
    const passedLie={...r,direct_only_summary:{...r.direct_only_summary,checks_passed_total:25}};
    expect(()=>client.validateAllDevelopmentAcceptance(passedLie)).toThrow();
    for(const bk of r.direct_only_summary.books){expect(bk.agent_share_units).toBe(0);expect(bk.cashout_units).toBe(0);expect(bk.platform_net_units).toBeGreaterThan(0);expect(Math.abs(bk.running_cost_units+bk.development_units+bk.survival_reserve_units+bk.owner_living_units-bk.platform_net_units)).toBeLessThan(2e-3);}
    expect(rendered).toContain("直营无代理");
    expect(rendered).toContain("候选份额未定版");
    expect(rendered).toContain("直营证据");
    expect(rendered).toContain("真判定账");
    expect(rendered).toContain("同账12月");
    expect(rendered).toContain("续费24月");
    expect(rendered).toContain("平台净");
    expect(rendered).toContain("代理0");
    expect(rendered).not.toContain("revenue_true_close");
    expect(()=>client.validateAllDevelopmentAcceptance({...r,direct_only_summary:{...r.direct_only_summary,agent_channel_share_of_recognized:0.4}})).toThrow();
    expect(()=>client.validateAllDevelopmentAcceptance({...r,direct_only_summary:{...r.direct_only_summary,platform_share_of_agent_pct:100}})).toThrow();
    expect(()=>client.validateAllDevelopmentAcceptance({...r,direct_only_summary:undefined})).toThrow();
    const swapped={...r,direct_only_summary:{...r.direct_only_summary,books:r.direct_only_summary.books.map((x:any,i:number)=>i===0?{...x,development_units:x.survival_reserve_units,survival_reserve_units:x.development_units}:x)}};
    expect(()=>client.validateAllDevelopmentAcceptance(swapped)).toThrow();
    expect(rendered).toContain("开发30%");
    expect(rendered).toContain("储备20%");
    // direct evidence actual shares pinned per book, candidate not final
    expect(r.direct_only_summary.shares_are_candidate_not_final).toBe(true);
    for(const bk of r.direct_only_summary.books){
      expect(bk.actual_shares_of_platform_net).toEqual({running_costs:0.4,development_token:0.3,survival_reserve:0.2,owner_living_small_share:0.1,cashout:0});
      const sh=bk.actual_shares_of_platform_net;
      expect(Math.abs(sh.running_costs*bk.platform_net_units-bk.running_cost_units)).toBeLessThan(2e-3);
      expect(Math.abs(sh.development_token*bk.platform_net_units-bk.development_units)).toBeLessThan(2e-3);
      expect(Math.abs(sh.survival_reserve*bk.platform_net_units-bk.survival_reserve_units)).toBeLessThan(2e-3);
      expect(Math.abs(sh.owner_living_small_share*bk.platform_net_units-bk.owner_living_units)).toBeLessThan(2e-3);
    }
    expect(rendered).toContain("实际份额运行40%");
    const shareLie={...r,direct_only_summary:{...r.direct_only_summary,books:r.direct_only_summary.books.map((x:any,i:number)=>i===0?{...x,actual_shares_of_platform_net:{...x.actual_shares_of_platform_net,development_token:0.2,survival_reserve:0.3}}:x)}};
    expect(()=>client.validateAllDevelopmentAcceptance(shareLie)).toThrow();
    const shareMissing={...r,direct_only_summary:{...r.direct_only_summary,books:r.direct_only_summary.books.map((x:any,i:number)=>i===0?{...x,actual_shares_of_platform_net:undefined}:x)}};
    expect(()=>client.validateAllDevelopmentAcceptance(shareMissing)).toThrow();
    expect(()=>client.validateAllDevelopmentAcceptance({...r,direct_only_summary:{...r.direct_only_summary,shares_are_candidate_not_final:false}})).toThrow();
    // deferred + owner-last exposed per book; cashout actual share rendered
    for(const bk of r.direct_only_summary.books){
      expect(Number.isFinite(bk.deferred_reserved_units)).toBe(true);
      expect(bk.deferred_reserved_units).toBeGreaterThanOrEqual(0);
      expect(bk.owner_last_smallest).toBe(true);
      expect(bk.owner_living_units).toBeLessThan(bk.survival_reserve_units);
    }
    expect(r.direct_only_summary.books[0].deferred_reserved_units).toBeGreaterThan(0);
    expect(r.direct_only_summary.books[1].deferred_reserved_units).toBe(0);
    expect(r.direct_only_summary.books[2].deferred_reserved_units).toBe(0);
    expect(rendered).toContain("套现0%");
    expect(rendered).toContain("递延");
    expect(rendered).toContain("店主最小最后");
    const deferredLie={...r,direct_only_summary:{...r.direct_only_summary,books:r.direct_only_summary.books.map((x:any,i:number)=>i===1?{...x,deferred_reserved_units:9}:x)}};
    expect(()=>client.validateAllDevelopmentAcceptance(deferredLie)).toThrow();
    const ownerLie={...r,direct_only_summary:{...r.direct_only_summary,books:r.direct_only_summary.books.map((x:any,i:number)=>i===0?{...x,owner_last_smallest:false}:x)}};
    expect(()=>client.validateAllDevelopmentAcceptance(ownerLie)).toThrow();
    // deferred tied to recognised: share of recognised+deferred exposed, true-book lie rejected
    for(const bk of r.direct_only_summary.books){
      expect(bk.recognized_units).toBeGreaterThan(0);
      expect(Math.abs(bk.recognized_units-bk.platform_net_units)).toBeLessThan(2e-3);
      expect(bk.deferred_share_of_recognized_plus_deferred).toBeCloseTo(bk.deferred_reserved_units/(bk.recognized_units+bk.deferred_reserved_units),4);
    }
    expect(r.direct_only_summary.books[0].deferred_share_of_recognized_plus_deferred).toBeGreaterThan(0);
    expect(rendered).toContain("递延占已确认加递延");
    // recognised complement: recognised share exposed, sums with deferred share to 1, lie rejected
    for(const bk of r.direct_only_summary.books){
      expect(bk.recognized_share_of_recognized_plus_deferred).toBeCloseTo(bk.recognized_units/(bk.recognized_units+bk.deferred_reserved_units),4);
      expect(bk.recognized_share_of_recognized_plus_deferred+bk.deferred_share_of_recognized_plus_deferred).toBeCloseTo(1,4);
    }
    expect(r.direct_only_summary.books[1].recognized_share_of_recognized_plus_deferred).toBe(1);
    expect(rendered).toContain("已确认占已确认加递延");
    const recognizedShareLie={...r,direct_only_summary:{...r.direct_only_summary,books:r.direct_only_summary.books.map((x:any,i:number)=>i===0?{...x,recognized_share_of_recognized_plus_deferred:0.5}:x)}};
    expect(()=>client.validateAllDevelopmentAcceptance(recognizedShareLie)).toThrow();
    const deferredBigLie={...r,direct_only_summary:{...r.direct_only_summary,books:r.direct_only_summary.books.map((x:any,i:number)=>i===0?{...x,deferred_reserved_units:999}:x)}};
    expect(()=>client.validateAllDevelopmentAcceptance(deferredBigLie)).toThrow();
    // deferred relative to recognised alone (not recognised+deferred): ratio exposed, lie/missing rejected
    for(const bk of r.direct_only_summary.books){
      expect(bk.deferred_to_recognized_ratio).toBeCloseTo(bk.deferred_reserved_units/bk.recognized_units,4);
    }
    expect(r.direct_only_summary.books[0].deferred_to_recognized_ratio).toBeGreaterThan(0);
    expect(r.direct_only_summary.books[1].deferred_to_recognized_ratio).toBe(0);
    expect(rendered).toContain("递延相对已确认");
    const ratioLie={...r,direct_only_summary:{...r.direct_only_summary,books:r.direct_only_summary.books.map((x:any,i:number)=>i===0?{...x,deferred_to_recognized_ratio:9}:x)}};
    expect(()=>client.validateAllDevelopmentAcceptance(ratioLie)).toThrow();
    const ratioMissing={...r,direct_only_summary:{...r.direct_only_summary,books:r.direct_only_summary.books.map((x:any,i:number)=>i===0?{...x,deferred_to_recognized_ratio:undefined}:x)}};
    expect(()=>client.validateAllDevelopmentAcceptance(ratioMissing)).toThrow();
    // inverse: recognised relative to deferred alone; deferred=0 is null, never fake infinity/0
    expect(r.direct_only_summary.books[0].recognized_to_deferred_ratio).toBeCloseTo(r.direct_only_summary.books[0].recognized_units/r.direct_only_summary.books[0].deferred_reserved_units,4);
    expect(r.direct_only_summary.books[1].recognized_to_deferred_ratio).toBeNull();
    expect(r.direct_only_summary.books[2].recognized_to_deferred_ratio).toBeNull();
    expect(rendered).toContain("已确认相对递延");
    expect(rendered).toContain("无递延");
    const invLie={...r,direct_only_summary:{...r.direct_only_summary,books:r.direct_only_summary.books.map((x:any,i:number)=>i===0?{...x,recognized_to_deferred_ratio:9}:x)}};
    expect(()=>client.validateAllDevelopmentAcceptance(invLie)).toThrow();
    const invFakeZero={...r,direct_only_summary:{...r.direct_only_summary,books:r.direct_only_summary.books.map((x:any,i:number)=>i===1?{...x,recognized_to_deferred_ratio:0}:x)}};
    expect(()=>client.validateAllDevelopmentAcceptance(invFakeZero)).toThrow();
    // reciprocal consistency summary: forward x inverse = 1 where deferred>0,
    // deferred=0 books honest forward 0 + inverse null; summary lie rejected
    expect(r.direct_only_summary.deferred_ratio_reciprocal_consistent).toBe(true);
    expect(r.direct_only_summary.books[0].deferred_to_recognized_ratio*r.direct_only_summary.books[0].recognized_to_deferred_ratio).toBeCloseTo(1,3);
    expect(rendered).toContain("递延反向比互为倒数");
    const recipLie={...r,direct_only_summary:{...r.direct_only_summary,deferred_ratio_reciprocal_consistent:false}};
    expect(()=>client.validateAllDevelopmentAcceptance(recipLie)).toThrow();
    const recipMissing={...r,direct_only_summary:{...r.direct_only_summary,deferred_ratio_reciprocal_consistent:undefined}};
    expect(()=>client.validateAllDevelopmentAcceptance(recipMissing)).toThrow();
    // reciprocal counts: boolean alone hides how many books are reciprocal
    // vs honest no-deferred; counts derived and pinned exact
    expect(r.direct_only_summary.deferred_ratio_reciprocal_counts).toEqual({reciprocal_books:1,no_deferred_books:2,total_books:3});
    expect(rendered).toContain("互为倒数1账");
    expect(rendered).toContain("无递延2账");
    const recipCountLie={...r,direct_only_summary:{...r.direct_only_summary,deferred_ratio_reciprocal_counts:{reciprocal_books:3,no_deferred_books:0,total_books:3}}};
    expect(()=>client.validateAllDevelopmentAcceptance(recipCountLie)).toThrow();
    const recipCountMissing={...r,direct_only_summary:{...r.direct_only_summary,deferred_ratio_reciprocal_counts:undefined}};
    expect(()=>client.validateAllDevelopmentAcceptance(recipCountMissing)).toThrow();
    // reciprocal named books: counts alone hide WHICH book is reciprocal
    expect(r.direct_only_summary.deferred_ratio_reciprocal_named).toEqual({reciprocal_book_keys:["revenue_true_close"],no_deferred_book_keys:["revenue_same_ledger","revenue_renewal_ledger"],reciprocal_book_names_zh:["真判定账"],no_deferred_book_names_zh:["同账12月","续费24月"]});
    expect(rendered).toContain("互为倒数账：真判定账");
    expect(rendered).toContain("无递延账：同账12月、续费24月");
    const recipNamedLie={...r,direct_only_summary:{...r.direct_only_summary,deferred_ratio_reciprocal_named:{reciprocal_book_keys:["revenue_same_ledger"],no_deferred_book_keys:["revenue_true_close","revenue_renewal_ledger"]}}};
    expect(()=>client.validateAllDevelopmentAcceptance(recipNamedLie)).toThrow();
    const recipNamedMissing={...r,direct_only_summary:{...r.direct_only_summary,deferred_ratio_reciprocal_named:undefined}};
    expect(()=>client.validateAllDevelopmentAcceptance(recipNamedMissing)).toThrow();
    // per-book named status: summary lists alone leave each row unlabelled
    expect(r.direct_only_summary.books.map((x:any)=>x.deferred_reciprocal_status)).toEqual(["reciprocal","no_deferred","no_deferred"]);
    expect(rendered).toContain("递延状态互为倒数");
    expect(rendered).toContain("递延状态无递延");
    const statusLie={...r,direct_only_summary:{...r.direct_only_summary,books:r.direct_only_summary.books.map((x:any,i:number)=>i===0?{...x,deferred_reciprocal_status:"no_deferred"}:x)}};
    expect(()=>client.validateAllDevelopmentAcceptance(statusLie)).toThrow();
    const statusMissing={...r,direct_only_summary:{...r.direct_only_summary,books:r.direct_only_summary.books.map((x:any)=>({...x,deferred_reciprocal_status:undefined}))}};
    expect(()=>client.validateAllDevelopmentAcceptance(statusMissing)).toThrow();
    // backend Chinese naming: frontend BOOK_ZH/status ternary alone can drift from backend truth
    expect(r.direct_only_summary.books.map((x:any)=>[x.name_zh,x.deferred_reciprocal_status_zh])).toEqual([["真判定账","互为倒数"],["同账12月","无递延"],["续费24月","无递延"]]);
    const nameZhLie={...r,direct_only_summary:{...r.direct_only_summary,books:r.direct_only_summary.books.map((x:any,i:number)=>i===0?{...x,name_zh:"同账12月",deferred_reciprocal_status_zh:"无递延"}:x)}};
    expect(()=>client.validateAllDevelopmentAcceptance(nameZhLie)).toThrow();
    const nameZhMissing={...r,direct_only_summary:{...r.direct_only_summary,books:r.direct_only_summary.books.map((x:any)=>({...x,name_zh:undefined,deferred_reciprocal_status_zh:undefined}))}};
    expect(()=>client.validateAllDevelopmentAcceptance(nameZhMissing)).toThrow();
    // per-book status vs summary counts/named: derived separately, no agreement proof
    // agreement counts alone hide the total and each status share of books
    expect(r.direct_only_summary.deferred_reciprocal_status_agreement).toEqual({status_reciprocal_books:1,status_no_deferred_books:2,status_total_books:3,status_reciprocal_share:0.3333,status_no_deferred_share:0.6667,status_share_sum:1,status_dominant:"no_deferred",status_dominant_share:0.6667,status_share_margin:0.3334,status_dominant_books:2,status_minority:"reciprocal",status_minority_books:1,status_minority_share:0.3333,status_dominant_book_margin:1,status_dominant_to_minority_ratio:2,status_dominant_book_keys:["revenue_same_ledger","revenue_renewal_ledger"],status_minority_book_keys:["revenue_true_close"],status_dominant_zh:"无递延",status_minority_zh:"互为倒数",status_dominant_book_names_zh:["同账12月","续费24月"],status_minority_book_names_zh:["真判定账"],status_reciprocal_zh:"互为倒数",status_no_deferred_zh:"无递延",summary_zh:"递延状态互为倒数1账（占33%）· 无递延2账（占67%）",agrees_with_counts:true,agrees_with_named:true});
    expect(rendered).toContain("状态占比和100%");
    expect(rendered).toContain("主导状态无递延占67%");
    expect(rendered).toContain("状态占比差33%");
    expect(rendered).toContain("主导多1账");
    expect(rendered).toContain("主导为次要状态2倍");
    expect(rendered).toContain("次要状态互为倒数占33%");
    expect(rendered).toContain("次要账真判定账");
    expect(rendered).toContain("主导账同账12月、续费24月");
    const agreeMinorityKeysLie={...r,direct_only_summary:{...r.direct_only_summary,deferred_reciprocal_status_agreement:{...r.direct_only_summary.deferred_reciprocal_status_agreement,status_minority_book_keys:["revenue_same_ledger"]}}};
    expect(()=>client.validateAllDevelopmentAcceptance(agreeMinorityKeysLie)).toThrow();
    const agreeMinorityLie={...r,direct_only_summary:{...r.direct_only_summary,deferred_reciprocal_status_agreement:{...r.direct_only_summary.deferred_reciprocal_status_agreement,status_minority:"no_deferred",status_dominant_book_margin:0,status_dominant_to_minority_ratio:1}}};
    expect(()=>client.validateAllDevelopmentAcceptance(agreeMinorityLie)).toThrow();
    const agreeDominantLie={...r,direct_only_summary:{...r.direct_only_summary,deferred_reciprocal_status_agreement:{...r.direct_only_summary.deferred_reciprocal_status_agreement,status_dominant:"reciprocal",status_dominant_share:0.3333,status_share_margin:0}}};
    expect(()=>client.validateAllDevelopmentAcceptance(agreeDominantLie)).toThrow();
    expect(rendered).toContain("逐账状态与汇总一致");
    expect(rendered).toContain("状态互为倒数1账");
    expect(rendered).toContain("状态无递延2账");
    expect(rendered).toContain("递延状态互为倒数1账（占33%）· 无递延2账（占67%）");
    const agreeLie={...r,direct_only_summary:{...r.direct_only_summary,deferred_reciprocal_status_agreement:{status_reciprocal_books:2,status_no_deferred_books:1,status_total_books:3,status_reciprocal_share:0.6667,status_no_deferred_share:0.3333,agrees_with_counts:true,agrees_with_named:true}}};
    expect(()=>client.validateAllDevelopmentAcceptance(agreeLie)).toThrow();
    const agreeShareLie={...r,direct_only_summary:{...r.direct_only_summary,deferred_reciprocal_status_agreement:{...r.direct_only_summary.deferred_reciprocal_status_agreement,status_reciprocal_share:0.5,status_no_deferred_share:0.5}}};
    expect(()=>client.validateAllDevelopmentAcceptance(agreeShareLie)).toThrow();
    const agreeZhLie={...r,direct_only_summary:{...r.direct_only_summary,deferred_reciprocal_status_agreement:{...r.direct_only_summary.deferred_reciprocal_status_agreement,status_dominant_zh:"互为倒数",status_minority_zh:"无递延",status_dominant_book_names_zh:["真判定账"],status_minority_book_names_zh:["同账12月","续费24月"]}}};
    expect(()=>client.validateAllDevelopmentAcceptance(agreeZhLie)).toThrow();
    const namedZhLie={...r,direct_only_summary:{...r.direct_only_summary,deferred_ratio_reciprocal_named:{...r.direct_only_summary.deferred_ratio_reciprocal_named,reciprocal_book_names_zh:["同账12月"],no_deferred_book_names_zh:["真判定账"]}}};
    expect(()=>client.validateAllDevelopmentAcceptance(namedZhLie)).toThrow();
    const agreeSummaryZhLie={...r,direct_only_summary:{...r.direct_only_summary,deferred_reciprocal_status_agreement:{...r.direct_only_summary.deferred_reciprocal_status_agreement,status_reciprocal_zh:"无递延",status_no_deferred_zh:"互为倒数",summary_zh:"递延状态互为倒数2账（占67%）· 无递延1账（占33%）"}}};
    expect(()=>client.validateAllDevelopmentAcceptance(agreeSummaryZhLie)).toThrow();
    const agreeMissing={...r,direct_only_summary:{...r.direct_only_summary,deferred_reciprocal_status_agreement:undefined}};
    expect(()=>client.validateAllDevelopmentAcceptance(agreeMissing)).toThrow();
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="all-development-acceptance"');
    expect(html).toContain('src="js/all-development-acceptance.js" defer');
  });
});
