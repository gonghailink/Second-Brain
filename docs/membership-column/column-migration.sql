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
  sku TEXT NOT NULL DEFAULT '', provider TEXT NOT NULL DEFAULT '',
  provider_order_id TEXT, provider_session_id TEXT, idempotency_key TEXT,
  created_at INTEGER NOT NULL, paid_at INTEGER, expires_at INTEGER
);
-- provider_order_id 存支付侧退款查键（nexus-membership 亲读：payment_intent）；
-- provider_session_id 另列存 checkout session_id，与 payment_intent 分开存、查账清楚（CMD027 Q1）；
-- idempotency_key 存下单/事件幂等键（refund=event_id 口径）。
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_provider_ref
  ON membership_orders(provider, provider_order_id) WHERE provider_order_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_provider_session
  ON membership_orders(provider, provider_session_id) WHERE provider_session_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_idempotency
  ON membership_orders(idempotency_key) WHERE idempotency_key IS NOT NULL;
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
