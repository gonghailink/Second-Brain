// Admin save face for tier switches (可视化画布开关保存面).
//   POST /cockpit/admin/api/membership/tier-switches
// Admin-only, effective role re-read fail-closed, actor/time
// server-side. Client sends only changes/reason and optional
// expected_version. Corrupt stored config refuses 503 and is
// never overwritten. Saving switches never opens payment:
// sellable=0, price=null, reserved switches refused in core.
import type { CockpitSession } from "./cockpit-gate-core";
import { readBodyCappedUtf8 } from "./membership-firewall";
import {
  adminSetTierSwitches,
  defaultTierSwitchConfig,
  validateTierSwitchConfig,
  type TierSwitchConfig,
} from "./membership-tier-switch-core";

export const TIER_SWITCH_ADMIN_PATH =
  "/cockpit/admin/api/membership/tier-switches";

export interface TierSwitchAdminDeps {
  loadConfig: () => Promise<TierSwitchConfig | null>;
  saveConfig: (
    config: TierSwitchConfig,
    expectedVersion: number,
  ) => Promise<void>;
  now?: () => string;
  resolveEffectiveSession?: (
    session: CockpitSession,
  ) => Promise<CockpitSession | null>;
}

const MAX_BODY_BYTES = 16384;
const REASON_ZH: Record<string, string> = {
  admin_only: "只有管理员能修改档位开关",
  method_not_allowed: "请求方法不对",
  config_unavailable: "档位开关配置暂时读不到，未作修改",
  config_invalid: "档位开关配置已损坏，拒绝覆盖，请先核查",
  body_too_large: "提交内容太大",
  body_invalid: "提交内容格式不对",
  version_conflict: "配置版本已变化，请刷新后重试",
  config_save_failed: "档位开关保存失败，未生效",
  input_invalid: "提交内容不完整",
  audit_attribution_required: "改动必须留痕，理由不能为空",
  changes_empty: "开关修改不能为空",
  duplicate_tier: "同一档位不能重复修改",
  unknown_tier: "档位不存在，不能修改",
  switches_invalid: "开关名称不合法或重复",
  reserved_switch: "预留开关不能开通",
  superset_broken: "高档必须包含低档全部开关",
  no_op: "开关未变化，不重复留痕",
  session_unavailable: "账号信息暂时读不到，未作修改",
  clock_unavailable: "服务器时间暂时读不到，未作修改",
};

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json",
      "cache-control": "private, no-store",
    },
  });
}
// Session own face: the effective session was read naked —
// Object.create({role:"admin"}) impersonated an admin nobody
// authenticated, a hidden/accessor role counted the same, and
// a flipping userId getter could pass the admin gate as one
// identity and land in the audit trail as another. Only own
// enumerable data descriptors snapshot once; accessors are
// never invoked. sellable=0 unchanged.
function ownData(obj: unknown, key: string): unknown {
  if (!obj || typeof obj !== "object") return undefined;
  try {
    const d = Object.getOwnPropertyDescriptor(obj, key);
    return d && d.enumerable && "value" in d ? d.value : undefined;
  } catch {
    return undefined;
  }
}
function cleanActor(v: unknown): v is string {
  return typeof v === "string" && !!v.trim() && v === v.trim() &&
    v.length <= 500 && v === v.normalize("NFC") &&
    !/[\u0000-\u001f\u007f-\u009f]/u.test(v) && !/\p{Cf}/u.test(v) &&
    !/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/u
      .test(v);
}
function snapshotAdminSession(
  session: unknown,
): { userId: string } | null {
  if (ownData(session, "role") !== "admin") return null;
  const userId = ownData(session, "userId");
  return cleanActor(userId) ? { userId } : null;
}

function fail(status: number, reason: string): Response {
  return json(status, {
    ok: false, reason,
    reason_zh: REASON_ZH[reason] ?? "档位开关修改被拒绝",
    sellable: 0, price: null,
  });
}

export async function handleTierSwitchAdminRoute(
  request: Request,
  session: CockpitSession,
  deps: TierSwitchAdminDeps,
): Promise<Response> {
  if (request.method !== "POST") return fail(405, "method_not_allowed");
  let effective = session;
  if (deps.resolveEffectiveSession) {
    let resolved: CockpitSession | null;
    try {
      resolved = await deps.resolveEffectiveSession(session);
    } catch {
      return fail(503, "session_unavailable");
    }
    if (!resolved) return fail(403, "admin_only");
    effective = resolved;
  }
  const admin = snapshotAdminSession(effective);
  if (!admin) return fail(403, "admin_only");
  const read = await readBodyCappedUtf8(request, MAX_BODY_BYTES);
  if (!read.ok) {
    return read.error === "body_too_large"
      ? fail(413, "body_too_large")
      : fail(400, "body_invalid");
  }
  const raw = read.text;
  let body: {
    changes?: unknown; reason?: unknown; expected_version?: unknown;
  };
  try {
    body = JSON.parse(raw) as typeof body;
  } catch {
    return fail(400, "body_invalid");
  }
  if (!body || typeof body !== "object" || Array.isArray(body) ||
      Object.keys(body).some((k) =>
        !["changes", "reason", "expected_version"].includes(k))) {
    return fail(400, "input_invalid");
  }
  let stored: TierSwitchConfig | null;
  try {
    stored = await deps.loadConfig();
  } catch {
    return fail(503, "config_unavailable");
  }
  const config = stored ?? defaultTierSwitchConfig();
  if (!validateTierSwitchConfig(config).ok) {
    return fail(503, "config_invalid");
  }
  if (body.expected_version !== undefined &&
      body.expected_version !== config.version) {
    return fail(409, "version_conflict");
  }
  let at: string;
  try {
    at = deps.now ? deps.now() : new Date().toISOString();
  } catch {
    return fail(503, "clock_unavailable");
  }
  if (typeof at !== "string" || !at || at !== at.trim() ||
      !Number.isFinite(Date.parse(at))) {
    return fail(503, "clock_unavailable");
  }
  const result = adminSetTierSwitches(config, {
    actor_is_admin: true,
    actor: admin.userId,
    changes: body.changes as never,
    at,
    reason: body.reason as string,
  });
  if (!result.ok) {
    return fail(result.reason === "config_invalid" ? 503 : 400, result.reason);
  }
  try {
    await deps.saveConfig(result.config, config.version);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    return msg.includes("version_race")
      ? fail(409, "version_conflict")
      : fail(503, "config_save_failed");
  }
  return json(200, {
    ok: true,
    version: result.config.version,
    tiers: result.config.tiers,
    sellable: 0,
    price: null,
  });
}
