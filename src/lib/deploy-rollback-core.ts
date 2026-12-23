// Deploy rollback check (部署准备, 2026-12-23): before any deploy
// nod, rollback must be provable, not promised. Seven checks:
// previous version recorded, rollback artifact ready, DB backup
// done, migration reversible, config snapshot done, post-rollback
// health probe defined, rollback trigger defined. Claiming
// rollback_ready while any check is open throws loudly. Deploy
// additionally needs the user's nod. This face never deploys,
// never rolls back, price=null.
const CHECKS = [
  { key: "prev_version_recorded", label_zh: "上一版版本号已记录" },
  { key: "rollback_artifact_ready", label_zh: "回滚包/旧版产物就绪" },
  { key: "db_backup_done", label_zh: "数据库部署前备份完成" },
  { key: "migration_reversible", label_zh: "迁移可逆或有还原路" },
  { key: "config_snapshot_done", label_zh: "配置/变量快照完成" },
  { key: "health_probe_defined", label_zh: "回滚后健康探针已定" },
  { key: "rollback_trigger_defined", label_zh: "回滚触发条件已定" },
] as const;

export function evaluateDeployRollback(input: Record<string, unknown>) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("bad_deploy_rollback_input");
  }
  // Exact input shape: ghost claim keys (deployed/can_deploy/
  // sellable/price/...) were silently swallowed at this face.
  const DECLARED = [...CHECKS.map((c) => c.key), "user_deploy_nod", "rollback_ready"];
  if (Object.keys(input).some((k) => !DECLARED.includes(k))) {
    throw new Error("bad_deploy_rollback_input");
  }
  for (const k of [...CHECKS.map((c) => c.key), "user_deploy_nod", "rollback_ready"]) {
    const v = (input as any)[k];
    if (v !== undefined && typeof v !== "boolean") throw new Error("bad_deploy_rollback_input");
  }
  const checks = CHECKS.map((c) => ({
    key: c.key,
    label_zh: c.label_zh,
    done: (input as any)[c.key] === true,
  }));
  const missing = checks.filter((c) => !c.done).map((c) => c.key);
  const rollbackReady = missing.length === 0;
  if ((input as any)["rollback_ready"] === true && !rollbackReady) {
    throw new Error("deploy_rollback_violation:ready_claimed_with_missing_checks");
  }
  return {
    ok: true as const,
    rollback_ready: rollbackReady,
    checks,
    missing,
    can_deploy: rollbackReady && (input as any)["user_deploy_nod"] === true,
    deployed: false,
    rollback_executed: false,
    price: null,
    purchasable: false,
  };
}

export function planDeployRollbackCheck() {
  return evaluateDeployRollback({});
}
