-- 会员栏目生产迁移（面板线 2026-12-22 准备包）。未执行生产。
-- 顺序: entitlement四表 -> 栏目七账表; 全幂等 IF NOT EXISTS / ON CONFLICT DO NOTHING; price恒NULL。
-- 执行前闸: D1当日写预算核 + 备份包在手 + 主席亲手 + 执行后readback.sql回读。

-- Membership entitlement ledger draft (2026-12-22). LOCAL DRAFT ONLY.
-- price stays NULL and no payment channel is created. Idempotent by design.

CREATE TABLE IF NOT EXISTS entitlement_catalog (
  feature_key   TEXT PRIMARY KEY,
  tier          TEXT NOT NULL CHECK (tier IN ('basic', 'advanced')),
  default_state TEXT NOT NULL CHECK (default_state IN ('on', 'off')),
  quota_unit    TEXT NOT NULL DEFAULT '',
  price_cents   INTEGER CHECK (price_cents IS NULL),
  currency      TEXT CHECK (currency IS NULL),
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS entitlement_grants (
  id              TEXT PRIMARY KEY,
  subject_type    TEXT NOT NULL CHECK (subject_type IN ('user', 'workspace')),
  subject_id      TEXT NOT NULL,
  feature_key     TEXT NOT NULL REFERENCES entitlement_catalog(feature_key),
  source          TEXT NOT NULL CHECK (source IN ('manual', 'admin_grant', 'trial', 'import')),
  status          TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked', 'expired')),
  starts_at       INTEGER NOT NULL,
  expires_at      INTEGER CHECK (expires_at IS NULL OR expires_at > starts_at),
  quota_limit     INTEGER CHECK (quota_limit IS NULL OR quota_limit >= 0),
  quota_period    TEXT NOT NULL DEFAULT '' CHECK (quota_period IN ('', 'day', 'month', 'total')),
  granted_by      TEXT NOT NULL DEFAULT '',
  grant_reason    TEXT NOT NULL DEFAULT '',
  revoked_at      INTEGER,
  revoked_by      TEXT NOT NULL DEFAULT '',
  revoke_reason   TEXT NOT NULL DEFAULT '',
  idempotency_key TEXT NOT NULL UNIQUE,
  version         INTEGER NOT NULL DEFAULT 1,
  created_at      INTEGER NOT NULL,
  updated_at      INTEGER NOT NULL,
  CHECK ((status = 'revoked') = (revoked_at IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS idx_entitlement_grants_subject
  ON entitlement_grants(subject_type, subject_id, feature_key, status, expires_at);
CREATE INDEX IF NOT EXISTS idx_entitlement_grants_expiry
  ON entitlement_grants(expires_at) WHERE status = 'active' AND expires_at IS NOT NULL;

CREATE TABLE IF NOT EXISTS entitlement_quota_ledger (
  id              TEXT PRIMARY KEY,
  grant_id        TEXT NOT NULL REFERENCES entitlement_grants(id),
  reservation_id  TEXT NOT NULL DEFAULT '',
  event           TEXT NOT NULL CHECK (event IN ('reserved', 'committed', 'released', 'refunded', 'adjusted')),
  amount          INTEGER NOT NULL CHECK (amount > 0),
  window_start    INTEGER NOT NULL,
  window_end      INTEGER NOT NULL CHECK (window_end > window_start),
  actor_id        TEXT NOT NULL DEFAULT '',
  ref             TEXT NOT NULL DEFAULT '',
  idempotency_key TEXT NOT NULL UNIQUE,
  created_at      INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_entitlement_quota_grant
  ON entitlement_quota_ledger(grant_id, window_start, event);

CREATE TABLE IF NOT EXISTS entitlement_audit (
  id           TEXT PRIMARY KEY,
  actor_id     TEXT NOT NULL DEFAULT '',
  subject_type TEXT NOT NULL DEFAULT '',
  subject_id   TEXT NOT NULL DEFAULT '',
  feature_key  TEXT NOT NULL DEFAULT '',
  grant_id     TEXT NOT NULL DEFAULT '',
  action       TEXT NOT NULL CHECK (action IN (
                 'catalog_created', 'catalog_updated', 'granted', 'renewed',
                 'revoked', 'expired', 'quota_adjusted', 'quota_reserved',
                 'quota_committed', 'quota_released', 'quota_refunded')),
  before_json  TEXT NOT NULL DEFAULT '{}',
  after_json   TEXT NOT NULL DEFAULT '{}',
  reason       TEXT NOT NULL DEFAULT '',
  prev_hash    TEXT NOT NULL DEFAULT '',
  event_hash   TEXT NOT NULL UNIQUE,
  created_at   INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_entitlement_audit_subject
  ON entitlement_audit(subject_type, subject_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_entitlement_audit_grant
  ON entitlement_audit(grant_id, created_at DESC);

CREATE TRIGGER IF NOT EXISTS entitlement_audit_no_update
BEFORE UPDATE ON entitlement_audit
BEGIN SELECT RAISE(ABORT, 'entitlement_audit is append-only'); END;

CREATE TRIGGER IF NOT EXISTS entitlement_audit_no_delete
BEFORE DELETE ON entitlement_audit
BEGIN SELECT RAISE(ABORT, 'entitlement_audit is append-only'); END;

CREATE TRIGGER IF NOT EXISTS entitlement_quota_no_update
BEFORE UPDATE ON entitlement_quota_ledger
BEGIN SELECT RAISE(ABORT, 'entitlement_quota_ledger is append-only'); END;

CREATE TRIGGER IF NOT EXISTS entitlement_quota_no_delete
BEFORE DELETE ON entitlement_quota_ledger
BEGIN SELECT RAISE(ABORT, 'entitlement_quota_ledger is append-only'); END;

-- Existing feature names from cockpit membership-switch. Advanced stays off.
INSERT INTO entitlement_catalog
  (feature_key, tier, default_state, quota_unit, price_cents, currency, created_at, updated_at)
VALUES
  ('chart_basic',       'basic',    'on',  '', NULL, NULL, 0, 0),
  ('brain_navigate',    'basic',    'on',  '', NULL, NULL, 0, 0),
  ('matrix_social',     'advanced', 'off', '', NULL, NULL, 0, 0),
  ('data_sale',         'advanced', 'off', '', NULL, NULL, 0, 0),
  ('byo_key_ai',        'advanced', 'off', '', NULL, NULL, 0, 0),
  ('platform_compute',  'advanced', 'off', 'token', NULL, NULL, 0, 0),
  ('advanced_charts',   'advanced', 'off', '', NULL, NULL, 0, 0)
ON CONFLICT(feature_key) DO NOTHING;

-- 会员栏目真数据账表（2026-12-22 面板线）。LOCAL DRAFT ONLY，未部署。
-- 七区数据全由账表派生，面板不写死演示数；price 恒 NULL、无真支付。
-- 账本类表 append-only + 幂等键防重放；生产迁移须 D1 预算+备份+回读。

CREATE TABLE IF NOT EXISTS wallet_ledger (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL,
  event TEXT NOT NULL CHECK (event IN ('recharge','charge','refund','adjust')),
  points INTEGER NOT NULL CHECK (points <> 0),
  ref TEXT NOT NULL DEFAULT '', idempotency_key TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_wallet_user ON wallet_ledger(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS membership_orders (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, feature_key TEXT NOT NULL,
  period TEXT NOT NULL CHECK (period IN ('month','quarter','year','lifetime')),
  channel TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('pending','paid','fulfilled','expired','refunded','cancelled')),
  price_cents INTEGER CHECK (price_cents IS NULL),
  created_at INTEGER NOT NULL, paid_at INTEGER, expires_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_orders_user ON membership_orders(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS agents (
  agent_id TEXT PRIMARY KEY, user_id TEXT NOT NULL, workspace_id TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL, caps_json TEXT NOT NULL DEFAULT '[]',
  price_points INTEGER NOT NULL CHECK (price_points > 0),
  daily_quota_points INTEGER NOT NULL CHECK (daily_quota_points >= price_points),
  key_ref TEXT CHECK (key_ref IS NULL OR key_ref LIKE 'vault:%'),
  enabled INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_agents_user ON agents(user_id);

CREATE TABLE IF NOT EXISTS agent_executions (
  execution_id TEXT PRIMARY KEY, agent_id TEXT NOT NULL, user_id TEXT NOT NULL,
  capability TEXT NOT NULL, points INTEGER NOT NULL CHECK (points >= 0),
  status TEXT NOT NULL CHECK (status IN ('charged','refunded','failed')),
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_agent_exec_user ON agent_executions(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS referral_bindings (
  invitee_id TEXT PRIMARY KEY, inviter_id TEXT NOT NULL,
  invite_code TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL,
  CHECK (invitee_id <> inviter_id)
);

CREATE TABLE IF NOT EXISTS referral_ledger (
  id TEXT PRIMARY KEY, inviter_id TEXT NOT NULL, invitee_id TEXT NOT NULL DEFAULT '',
  order_ref TEXT NOT NULL DEFAULT '',
  event TEXT NOT NULL CHECK (event IN ('accrued','released','clawback','withdrawn')),
  points INTEGER NOT NULL CHECK (points <> 0),
  idempotency_key TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_referral_inviter ON referral_ledger(inviter_id, created_at DESC);

CREATE TABLE IF NOT EXISTS data_permissions (
  user_id TEXT NOT NULL, workspace_id TEXT NOT NULL DEFAULT '',
  scope TEXT NOT NULL, enabled INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL, PRIMARY KEY (user_id, workspace_id, scope)
);

CREATE TRIGGER IF NOT EXISTS wallet_no_update BEFORE UPDATE ON wallet_ledger
BEGIN SELECT RAISE(ABORT,'wallet_ledger append-only'); END;
CREATE TRIGGER IF NOT EXISTS wallet_no_delete BEFORE DELETE ON wallet_ledger
BEGIN SELECT RAISE(ABORT,'wallet_ledger append-only'); END;
CREATE TRIGGER IF NOT EXISTS agent_exec_no_update BEFORE UPDATE ON agent_executions
BEGIN SELECT RAISE(ABORT,'agent_executions append-only'); END;
CREATE TRIGGER IF NOT EXISTS agent_exec_no_delete BEFORE DELETE ON agent_executions
BEGIN SELECT RAISE(ABORT,'agent_executions append-only'); END;
CREATE TRIGGER IF NOT EXISTS referral_no_update BEFORE UPDATE ON referral_ledger
BEGIN SELECT RAISE(ABORT,'referral_ledger append-only'); END;
CREATE TRIGGER IF NOT EXISTS referral_no_delete BEFORE DELETE ON referral_ledger
BEGIN SELECT RAISE(ABORT,'referral_ledger append-only'); END;
