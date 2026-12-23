-- Membership entitlement ledger draft (2026-12-22). LOCAL DRAFT ONLY.
-- price stays NULL and no payment channel is created. Idempotent by design.

CREATE TABLE IF NOT EXISTS entitlement_catalog (
  feature_key   TEXT PRIMARY KEY,
  tier          TEXT NOT NULL CHECK (tier IN ('basic', 'advanced')),
  default_state TEXT NOT NULL CHECK (default_state IN ('on', 'off')),
  quota_unit    TEXT NOT NULL DEFAULT '',
  kind          TEXT NOT NULL DEFAULT 'feature' CHECK (kind IN ('feature', 'bundle')),
  sellable      INTEGER NOT NULL DEFAULT 0 CHECK (sellable IN (0, 1)),
  bundle_members TEXT NOT NULL DEFAULT '[]',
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
  source          TEXT NOT NULL CHECK (source IN ('manual', 'admin_grant', 'trial', 'import', 'payment')),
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
  order_ref       TEXT NOT NULL DEFAULT '',
  grace_until     INTEGER,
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
-- 合版 CMD025/026：catalog 即开关注册表同表（kind/sellable/bundle_members JSON，
-- 不开第二表）；首批数据类+语义高级档 sellable=1 但 price 恒 NULL 真下单仍拒，
-- 套餐 bundle 只备机制、打包售卖后加；军师/通话不入 catalog（双保险防误售）。
INSERT INTO entitlement_catalog
  (feature_key, tier, default_state, quota_unit, kind, sellable, bundle_members, price_cents, currency, created_at, updated_at)
VALUES
  ('chart_basic',       'basic',    'on',  '',      'feature', 0, '[]', NULL, NULL, 0, 0),
  ('brain_navigate',    'basic',    'on',  '',      'feature', 0, '[]', NULL, NULL, 0, 0),
  ('matrix_social',     'advanced', 'off', '',      'feature', 0, '[]', NULL, NULL, 0, 0),
  ('data_sale',         'advanced', 'off', '',      'feature', 0, '[]', NULL, NULL, 0, 0),
  ('byo_key_ai',        'advanced', 'off', '',      'feature', 0, '[]', NULL, NULL, 0, 0),
  ('platform_compute',  'advanced', 'off', 'token', 'feature', 0, '[]', NULL, NULL, 0, 0),
  ('advanced_charts',   'advanced', 'off', '',      'feature', 0, '[]', NULL, NULL, 0, 0),
  ('data_access',       'advanced', 'off', '',      'feature', 1, '[]', NULL, NULL, 0, 0),
  ('semantic_advanced', 'advanced', 'off', '',      'feature', 1, '[]', NULL, NULL, 0, 0),
  ('bundle_data_semantic', 'advanced', 'off', '',   'bundle',  0, '["data_access","semantic_advanced"]', NULL, NULL, 0, 0)
ON CONFLICT(feature_key) DO NOTHING;

-- CMD027 Q2：bundle 行 sellable 先改 0 防误售，套餐打包售卖后加时再开；
-- 存量库重跑迁移也强制关（将来开售须先撤此守卫再改行）。
UPDATE entitlement_catalog SET sellable=0 WHERE kind='bundle';
