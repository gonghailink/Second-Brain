-- 执行后回读（只读）: 11表在册 + catalog种子7 + price全NULL + 触发器10
SELECT name FROM sqlite_master WHERE type='table' AND name IN
 ('entitlement_catalog','entitlement_grants','entitlement_quota_ledger','entitlement_audit',
  'wallet_ledger','membership_orders','agents','agent_executions','referral_bindings','referral_ledger','data_permissions')
 ORDER BY name;
SELECT feature_key,tier,default_state,price_cents FROM entitlement_catalog ORDER BY feature_key;
SELECT count(*) AS price_not_null FROM entitlement_catalog WHERE price_cents IS NOT NULL;
SELECT count(*) AS triggers FROM sqlite_master WHERE type='trigger' AND name LIKE '%_no_%';
