// Cockpit UI production backends, batch UI注入四 — next columns after
// health + brain-article/audit/chart (batch 三): membership-switch + call-placeholder
// (semantic/auth claimed by batch 二续, not duplicated here). Membership advanced features stay switch_off (PRICE=None,
// payment reserved); call stays OFF_RESERVED grey placeholder for every
// role including admin (ruling 2026-12-20/21).
import type { Env } from "../env";
import type { CockpitSession } from "./cockpit-gate-core";
import type { UiBackends } from "./cockpit-ui-api-core";
import {
  MEMBERSHIP_ADVANCED_FEATURES,
  MEMBERSHIP_BASIC_FEATURES,
} from "./feature-registry-core";
import { hasLoneSurrogate } from "../text/chunk";

type Ctx = { session: CockpitSession };

function ctxOf(args: unknown[]): Ctx {
  const last = args[args.length - 1] as Ctx | undefined;
  if (!last?.session?.userId) throw new Error("no_session");
  return last;
}

// Single source of truth: feature-registry-core (gap3).
const BASIC_FEATURES: readonly string[] = MEMBERSHIP_BASIC_FEATURES;
const ADVANCED_FEATURES: readonly string[] = MEMBERSHIP_ADVANCED_FEATURES;

export function buildCockpitBackendsBatch4(_env: Env): UiBackends {
  return {
    "membership-switch": {
      can_use: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        // Feature names are registry identifiers: a malformed name
        // (non-string/empty/overlong/lone surrogate) is never echoed
        // back raw — downstream UTF-8 encoding would silently rewrite
        // a lone surrogate to U+FFFD, and an unbounded name is an
        // echo-amplification channel. Admin superset does not rescue
        // a name that cannot be a feature.
        const raw = args[0];
        if (
          typeof raw !== "string" ||
          raw.length === 0 ||
          raw.length > 128 ||
          hasLoneSurrogate(raw)
        ) {
          return { allowed: false, feature: null, reason: "unknown_feature" };
        }
        const feature = raw;
        // OFF_RESERVED matrix faces stay off for every role,
        // admin included (same gate as batch10 reservedOffGate).
        if (feature === "matrix_social" || feature === "matrix_group_chat") {
          return { allowed: false, feature, reason: "off_reserved", price: null };
        }
        if (session.role === "admin") {
          return { allowed: true, feature, reason: "admin_superset_no_membership_gate" };
        }
        if (BASIC_FEATURES.includes(feature)) {
          return { allowed: true, feature, tier: "basic_free" };
        }
        if (ADVANCED_FEATURES.includes(feature)) {
          return {
            allowed: false,
            feature,
            tier: "advanced",
            reason: "switch_off",
            price: null,
          };
        }
        return { allowed: false, feature, reason: "unknown_feature" };
      },
    },
    "call-placeholder": {
      placeholder: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        return {
          state: "OFF_RESERVED",
          visible: true,
          grey: true,
          enabled: false,
          // Only the two producer roles are echoed; anything else a
          // caller smuggled into the session shape reads as null.
          role:
            session.role === "admin" || session.role === "member"
              ? session.role
              : null,
          gates_required: ["helmsman_order", "host_price", "full_cost_ledger", "compliance_list"],
        };
      },
    },
  };
}
