// Deploy probe check (部署准备, 2026-12-23): probe faces and
// their expected statuses are pinned before any deploy nod, so
// post-deploy verification compares observed vs expected instead
// of eyeballing. Eight faces: health, auth face without token
// (discriminates old/new auth), membership panel, cockpit
// panels, ticket chain, price-null guard (real purchase stays
// rejected while price=null), rollback health, no-secret-leak.
// Claiming probe_passed while any face is missing/mismatched
// throws loudly. This face never deploys, never probes prod
// itself, price=null. Expected statuses are the acceptance
// contract; recheck at deploy HEAD before use.
const PROBES = [
  { key: "health_face", label_zh: "健康面", expected_status: 200 },
  { key: "auth_face_no_token", label_zh: "无令牌鉴权面（辨新旧）", expected_status: 401 },
  { key: "membership_panel", label_zh: "会员面板面", expected_status: 200 },
  { key: "cockpit_panels", label_zh: "驾驶舱面板面", expected_status: 200 },
  { key: "ticket_chain", label_zh: "票据链面", expected_status: 200 },
  { key: "price_null_guard", label_zh: "价格未定守卫面（真购拒）", expected_status: 403 },
  { key: "rollback_health", label_zh: "回滚后健康面", expected_status: 200 },
  { key: "no_secret_leak", label_zh: "无密钥外露面", expected_status: 200 },
  { key: "hologram_starmap_static", label_zh: "全息星图静态面", expected_status: 200, probe_path: "/js/cockpit-hologram-starmap.js" },
] as const;

export function evaluateDeployProbe(input: Record<string, unknown>) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("bad_deploy_probe_input");
  }
  // Exact input shape: ghost claim keys (deployed/sellable/
  // price/...) were silently swallowed at this face.
  if (Object.keys(input).some((k) => !["observed", "probe_passed"].includes(k))) {
    throw new Error("bad_deploy_probe_input");
  }
  const observed = (input as any)["observed"];
  if (observed !== undefined && (!observed || typeof observed !== "object" || Array.isArray(observed))) {
    throw new Error("bad_deploy_probe_input");
  }
  const known = new Set<string>(PROBES.map((p) => p.key));
  for (const [k, v] of Object.entries(observed ?? {})) {
    if (!known.has(k) || typeof v !== "number" || !Number.isInteger(v)) {
      throw new Error("bad_deploy_probe_input");
    }
  }
  if ((input as any)["probe_passed"] !== undefined && typeof (input as any)["probe_passed"] !== "boolean") {
    throw new Error("bad_deploy_probe_input");
  }
  const probes = PROBES.map((p) => {
    const obs = observed?.[p.key];
    return {
      key: p.key,
      label_zh: p.label_zh,
      expected_status: p.expected_status,
      probe_path: "probe_path" in p ? p.probe_path : null,
      observed_status: typeof obs === "number" ? obs : null,
      passed: obs === p.expected_status,
    };
  });
  const missing = probes.filter((p) => p.observed_status === null).map((p) => p.key);
  const mismatched = probes.filter((p) => p.observed_status !== null && !p.passed).map((p) => p.key);
  const probePassed = missing.length === 0 && mismatched.length === 0;
  if ((input as any)["probe_passed"] === true && !probePassed) {
    throw new Error("deploy_probe_violation:passed_claimed_with_missing_or_mismatched");
  }
  return {
    ok: true as const,
    probe_passed: probePassed,
    probe_executed: observed !== undefined && Object.keys(observed).length > 0,
    probes,
    missing,
    mismatched,
    deployed: false,
    price: null,
    purchasable: false,
  };
}

export function planDeployProbeCheck() {
  return evaluateDeployProbe({});
}
