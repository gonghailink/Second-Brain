// 面板线：会员后端接面板全链（本地半枝）。
// 面板前端 panel.mjs -> POST /cockpit/api/call -> membership-switch 后端
// (batch10 语义) -> admin_events 审计 + entitlement 四表真落账。
// 本地 session 用 x-session-user/x-session-role 头模拟母体 session，
// 生产须换母体真 session + gw capability 票；price=null、无支付、未部署。
import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';

export const BASIC = ['chart_basic', 'brain_navigate'];
export const ADVANCED = ['matrix_social', 'data_sale', 'byo_key_ai', 'platform_compute', 'advanced_charts', 'data_access', 'semantic_advanced'];
export const GRACE_MS = 3 * 864e5; // 自然过期宽限3天只读；退款立即撤不进宽限（CMD026）
export const PENDING_ORDER_TTL_MS = 30 * 60e3; // pending占位单30分钟未支付自动过期关闭，防僵尸单占位（CMD033下一件）
export const DATA_SCOPES = ['own_workspace_read', 'own_data_export', 'aggregate_opt_in', 'advanced_charts', 'data_sale_catalogue'];
export const FORBIDDEN = ['gw_bus', 'brain_body', 'credentials', 'user_raw_data', 'other_user_raw', 'admin_grant', 'payment', 'deploy', 'delete'];

// 套餐区下单占位关闸（CMD030 下一件）：前端拦截与后端拒单共用同一组原因码，
// price=null / purchasable=false 时用户下单口一律拒，提示文案同源不漂移。
// mock/zero 内部骨架链（CMD026）不经用户下单口 place_order，不受本闸影响。
export const ORDER_GATE = {
  price_pending: { code: 'ORDER_PRICE_PENDING', message: '价格待定，暂不可下单' },
  not_sellable: { code: 'ORDER_NOT_SELLABLE', message: '该套餐暂未开放购买' },
  already_owned: { code: 'ORDER_ALREADY_OWNED', message: '已开通，无需重复下单' },
  pending_exists: { code: 'ORDER_PENDING_EXISTS', message: '已有待支付订单，不重复下单' },
  unknown_sku: { code: 'ORDER_UNKNOWN_SKU', message: '套餐不存在' },
  external_forbidden: { code: 'ORDER_EXTERNAL_FORBIDDEN', message: '套餐只在驾驶舱内开放' },
};
const orderReject = (gate, extra = {}) => ({ ok: false, reason: gate === 'price_pending'
  ? 'price_null_not_purchasable' : gate, code: ORDER_GATE[gate].code,
  message: ORDER_GATE[gate].message, purchasable: false, price: null, ...extra });

export function createDb() {
  const db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE users (id TEXT PRIMARY KEY, role TEXT NOT NULL, suspended INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
    CREATE TABLE memberships (user_id TEXT NOT NULL, workspace_id TEXT NOT NULL, PRIMARY KEY(user_id, workspace_id));
    CREATE TABLE admin_events (id TEXT PRIMARY KEY, actor_id TEXT, target_user_id TEXT, workspace_id TEXT, event TEXT, payload TEXT, created_at INTEGER);
  `);
  const migration = readFileSync(new URL('./entitlement-migration.sql', import.meta.url), 'utf8');
  db.exec(migration); db.exec(migration); // 幂等双跑
  const columnMigration = readFileSync(new URL('./column-migration.sql', import.meta.url), 'utf8');
  db.exec(columnMigration); db.exec(columnMigration); // 七区真账表，幂等双跑
  const ins = db.prepare('INSERT INTO users(id,role,suspended,created_at) VALUES(?,?,0,?)');
  ins.run('admin1', 'admin', 1); ins.run('user1', 'user', 2); ins.run('user2', 'user', 3);
  db.prepare('INSERT INTO memberships VALUES(?,?)').run('user1', 'ws1');
  db.prepare('INSERT INTO memberships VALUES(?,?)').run('admin1', 'ws1');
  return db;
}

function auditEntitlement(db, actor, subjectId, feature, grantId, action, now) {
  const prev = db.prepare('SELECT event_hash FROM entitlement_audit ORDER BY rowid DESC LIMIT 1').get();
  const prevHash = prev?.event_hash ?? '';
  const body = JSON.stringify([prevHash, actor, 'user', subjectId, feature, grantId, action, {}, {}, '', now]);
  const hash = createHash('sha256').update(body).digest('hex');
  db.prepare(`INSERT INTO entitlement_audit(id,actor_id,subject_type,subject_id,feature_key,grant_id,action,before_json,after_json,reason,prev_hash,event_hash,created_at)
    VALUES(?,?,?,?,?,?,?,'{}','{}','',?,?,?)`)
    .run(randomUUID(), actor, 'user', subjectId, feature, grantId, action, prevHash, hash, now);
  return hash;
}

export function createBackend(db = createDb()) {
  // gw 短票签发密钥：生产走环境注入，本地无注入时进程内临时密钥（重启即失效，不落盘不进日志）
  const ticketSecret = process.env.GW_TICKET_SECRET || randomBytes(32).toString('hex');
  const ticketSecretSource = process.env.GW_TICKET_SECRET ? 'env' : 'ephemeral_local';
  const signTicket = (payload) => {
    const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const sig = createHmac('sha256', ticketSecret).update(body).digest('base64url');
    return `${body}.${sig}`;
  };
  const writeEvent = (actor, target, ws, event, payload) => {
    const id = randomUUID();
    db.prepare('INSERT INTO admin_events VALUES(?,?,?,?,?,?,?)')
      .run(id, actor, target, ws, event, JSON.stringify(payload), Date.now());
    return id;
  };

  const methods = {
    panel(session) {
      const users = session.role === 'admin'
        ? db.prepare(`SELECT u.id user_id,u.role,u.suspended,COUNT(m.workspace_id) workspaces FROM users u LEFT JOIN memberships m ON m.user_id=u.id GROUP BY u.id ORDER BY u.created_at`).all()
        : db.prepare(`SELECT u.id user_id,u.role,u.suspended,COUNT(m.workspace_id) workspaces FROM users u LEFT JOIN memberships m ON m.user_id=u.id WHERE u.id=? GROUP BY u.id`).all(session.userId);
      return { panel: 'membership_management', role: session.role, admin_direct: session.role === 'admin',
        membership_gate_for_admin: false, basic_features: BASIC, advanced_features: ADVANCED,
        data_scopes: DATA_SCOPES, forbidden_scopes: FORBIDDEN, price: null, tier: null, package: null,
        users, scope: session.role === 'admin' ? 'admin_panel' : 'session_user' };
    },

    can_use(session, feature, mode = 'read') {
      // mode: read=查询；write=写入/导出（导出算 write，CMD026 宽限期拒）
      if (FORBIDDEN.includes(feature)) return { allowed: false, feature, reason: 'forbidden_scope', price: null };
      if (session.role === 'admin') return { allowed: true, feature, reason: 'admin_superset_no_membership_gate', price: null };
      if (BASIC.includes(feature)) return { allowed: true, feature, tier: 'basic_free', price: null };
      if (!ADVANCED.includes(feature)) return { allowed: false, feature, reason: 'unknown_feature', price: null };
      const now = Date.now();
      const g = db.prepare(`SELECT * FROM entitlement_grants WHERE subject_type='user' AND subject_id=? AND feature_key=? AND status='active' AND starts_at<=? AND (expires_at IS NULL OR expires_at>?) ORDER BY created_at DESC LIMIT 1`)
        .get(session.userId, feature, now, now);
      if (g) return { allowed: true, feature, tier: 'advanced_entitlement', grant_id: g.id, expires_at: g.expires_at, quota: g.quota_limit, price: null };
      const grace = db.prepare(`SELECT * FROM entitlement_grants WHERE subject_type='user' AND subject_id=? AND feature_key=? AND status='active' AND expires_at IS NOT NULL AND expires_at<=? AND grace_until IS NOT NULL AND grace_until>? ORDER BY created_at DESC LIMIT 1`)
        .get(session.userId, feature, now, now);
      if (grace && mode === 'read')
        return { allowed: true, feature, tier: 'grace_read_only', grant_id: grace.id, grace_until: grace.grace_until, price: null };
      if (grace) return { allowed: false, feature, tier: 'advanced', reason: 'grace_read_only', grace_until: grace.grace_until, price: null };
      return { allowed: false, feature, tier: 'advanced', reason: 'switch_off', price: null };
    },

    // 套餐/开关目录只连驾驶舱：外部角色一律拒（CMD021/026）
    catalog_list(session) {
      if (!['user', 'admin'].includes(session.role))
        return { ok: false, reason: 'external_forbidden', price: null };
      const rows = db.prepare(`SELECT feature_key,tier,default_state,kind,sellable,bundle_members,price_cents
        FROM entitlement_catalog ORDER BY tier, feature_key`).all()
        .map((r) => ({ ...r, sellable: !!r.sellable, bundle_members: JSON.parse(r.bundle_members), price: r.price_cents }));
      return { ok: true, catalog: rows, price: null };
    },

    // 下单：sellable=0 拒；price=null 时真渠道拒，mock/zero（0元订单）只走骨架链
    create_order(session, sku, period = 'month', channel = 'mock', idempotencyKey = null) {
      if (!['user', 'admin'].includes(session.role)) return orderReject('external_forbidden');
      if (!['month', 'quarter', 'year', 'lifetime'].includes(period)) return { ok: false, reason: 'invalid_period', price: null };
      const item = db.prepare('SELECT * FROM entitlement_catalog WHERE feature_key=?').get(sku);
      if (!item) return orderReject('unknown_sku', { sku });
      if (!item.sellable) return { ...orderReject('not_sellable', { sku }), reason: 'sellable_off' };
      if (item.price_cents === null && !['mock', 'zero'].includes(channel))
        return orderReject('price_pending', { sku });
      if (item.kind === 'bundle') { // JSON 同表，写入时校验成员存在且为 feature（CMD026①）
        const members = JSON.parse(item.bundle_members);
        for (const m of members) {
          const row = db.prepare('SELECT kind FROM entitlement_catalog WHERE feature_key=?').get(m);
          if (!row || row.kind !== 'feature') return { ok: false, reason: 'bundle_member_invalid', member: m, price: null };
        }
      }
      if (idempotencyKey) {
        const dup = db.prepare('SELECT id,status FROM membership_orders WHERE idempotency_key=?').get(idempotencyKey);
        if (dup) return { ok: true, duplicate: true, order_id: dup.id, status: dup.status, sku, price: null };
      }
      // 防重复占位单（CMD034 下一件自选）：同用户同 SKU 已有未过期 pending
      // 单时不重复建单（防双击/多端重复占位、定价后双付），原样返回既有单；
      // 已超 TTL 的僵尸 pending 不挡新单（由 expire 扫清理），他人单互不影响。
      const pending = db.prepare(`SELECT id,period,created_at FROM membership_orders
        WHERE user_id=? AND COALESCE(sku,feature_key)=? AND status='pending' AND created_at>?
        ORDER BY created_at DESC LIMIT 1`)
        .get(session.userId, sku, Date.now() - PENDING_ORDER_TTL_MS);
      if (pending) return { ok: true, duplicate: true, duplicate_reason: 'pending_exists',
        code: ORDER_GATE.pending_exists.code, message: ORDER_GATE.pending_exists.message,
        order_id: pending.id, status: 'pending', sku, period: pending.period,
        pending_expires_at: pending.created_at + PENDING_ORDER_TTL_MS, price: null };
      const id = randomUUID(); const now = Date.now();
      db.prepare(`INSERT INTO membership_orders(id,user_id,feature_key,period,channel,status,price_cents,sku,provider,provider_order_id,provider_session_id,idempotency_key,created_at,paid_at,expires_at)
        VALUES(?,?,?,?,?,'pending',NULL,?,?,NULL,NULL,?,?,NULL,NULL)`)
        .run(id, session.userId, sku, period, channel, sku, channel, idempotencyKey, now);
      return { ok: true, duplicate: false, order_id: id, status: 'pending', sku, kind: item.kind,
        pending_expires_at: now + PENDING_ORDER_TTL_MS, price: null };
    },

    // 支付事件履约一条链（admin/系统面；生产由 verify_webhook 验签后同形调用）。
    // nexus-membership 亲读口径：paid 以 session_id 幂等、退款以 payment_intent
    // 查单+event_id 幂等；providerOrderId=payment_intent、providerSessionId=session_id
    // 分开存两列（CMD027 Q1），eventKey 即事件幂等键。
    payment_event(session, orderId, event, providerOrderId = null, eventKey = null, expiresAt = null, providerSessionId = null) {
      if (session.role !== 'admin') return { ok: false, reason: 'admin_only', price: null };
      if (!['paid', 'refunded'].includes(event)) return { ok: false, reason: 'invalid_event', price: null };
      const order = db.prepare('SELECT * FROM membership_orders WHERE id=?').get(orderId);
      if (!order) return { ok: false, reason: 'order_unresolved', price: null };
      const now = Date.now();
      if (event === 'paid') {
        if (order.status === 'fulfilled') {
          if (providerSessionId && !order.provider_session_id)
            db.prepare(`UPDATE membership_orders SET provider_session_id=? WHERE id=?`).run(providerSessionId, orderId);
          return { ok: true, duplicate: true, order_id: orderId, status: 'fulfilled', price: null };
        }
        if (order.status !== 'pending') return { ok: false, reason: `order_${order.status}`, price: null };
        // 迟到支付回调闸（CMD035 下一件自选）：pending 已超 TTL 但过期扫
        // 尚未跑到时，迟到 paid 不履约——当场置 expired+审计（与扫过期
        // 同形同事件），不发权益；真收款开通后迟到付款走客服退款/重下单，
        // 不凭过期占位单开通。未超 TTL 的正常回调不受影响。
        if (order.created_at + PENDING_ORDER_TTL_MS <= now) {
          const r = db.prepare(`UPDATE membership_orders SET status='expired'
            WHERE id=? AND status='pending'`).run(orderId);
          if (r.changes === 1)
            writeEvent(session.userId, order.user_id, '', 'membership_order_expired',
              { order_id: orderId, sku: order.sku || order.feature_key,
                ttl_ms: PENDING_ORDER_TTL_MS, late_payment_event: true, price: null });
          return { ok: false, reason: 'order_expired', code: 'ORDER_EXPIRED',
            message: '订单已过期，迟到支付不履约，请重新下单', status: 'expired',
            order_id: orderId, pending_expires_at: order.created_at + PENDING_ORDER_TTL_MS,
            price: null };
        }
        const item = db.prepare('SELECT * FROM entitlement_catalog WHERE feature_key=?').get(order.sku || order.feature_key);
        const features = item.kind === 'bundle' ? JSON.parse(item.bundle_members) : [item.feature_key];
        const grantIds = [];
        db.exec('BEGIN');
        try {
          for (const feature of features) {
            const gid = randomUUID();
            db.prepare(`INSERT INTO entitlement_grants(id,subject_type,subject_id,feature_key,source,status,starts_at,expires_at,quota_limit,quota_period,granted_by,grant_reason,idempotency_key,order_ref,grace_until,created_at,updated_at)
              VALUES(?,'user',?,?,'payment','active',?,?,NULL,'',?,'payment_fulfilled',?,?,?,?,?)`)
              .run(gid, order.user_id, feature, now, expiresAt, session.userId,
                `order:${orderId}:${feature}`, orderId, expiresAt ? expiresAt + GRACE_MS : null, now, now);
            auditEntitlement(db, session.userId, order.user_id, feature, gid, 'granted', now);
            grantIds.push(gid);
          }
          db.prepare(`UPDATE membership_orders SET status='fulfilled',paid_at=?,expires_at=?,
            provider_order_id=COALESCE(?,provider_order_id),
            provider_session_id=COALESCE(?,provider_session_id) WHERE id=?`)
            .run(now, expiresAt, providerOrderId, providerSessionId, orderId);
          db.exec('COMMIT');
        } catch (e) { db.exec('ROLLBACK'); throw e; }
        return { ok: true, duplicate: false, order_id: orderId, status: 'fulfilled', features, grant_ids: grantIds, price: null };
      }
      // refunded：立即全撤、不进宽限、留审计（CMD026③）
      if (order.status === 'refunded') return { ok: true, duplicate: true, order_id: orderId, status: 'refunded', price: null };
      if (order.status !== 'fulfilled') return { ok: false, reason: `order_${order.status}`, price: null };
      const grants = db.prepare(`SELECT id,feature_key FROM entitlement_grants WHERE order_ref=? AND status='active'`).all(orderId);
      db.exec('BEGIN');
      try {
        for (const g of grants) {
          db.prepare(`UPDATE entitlement_grants SET status='revoked',revoked_at=?,revoked_by=?,revoke_reason='refund',grace_until=NULL,version=version+1,updated_at=? WHERE id=?`)
            .run(now, session.userId, now, g.id);
          auditEntitlement(db, session.userId, order.user_id, g.feature_key, g.id, 'revoked', now);
        }
        db.prepare(`UPDATE membership_orders SET status='refunded' WHERE id=?`).run(orderId);
        db.exec('COMMIT');
      } catch (e) { db.exec('ROLLBACK'); throw e; }
      return { ok: true, duplicate: false, order_id: orderId, status: 'refunded', revoked_grants: grants.length, price: null };
    },

    set_entitlement(session, targetUserId, feature, action, expiresAt = null, quota = null) {
      if (session.role !== 'admin') return { ok: false, reason: 'admin_only', price: null };
      if (!ADVANCED.includes(feature)) return { ok: false, reason: 'unknown_or_basic_feature', feature, price: null };
      if (!['grant', 'revoke'].includes(action)) return { ok: false, reason: 'invalid_action', action, price: null };
      if (expiresAt !== null && expiresAt <= Date.now()) return { ok: false, reason: 'expires_at_in_past', price: null };
      const target = db.prepare('SELECT id,suspended FROM users WHERE id=?').get(targetUserId);
      if (!target || target.suspended) return { ok: false, reason: 'target_unresolved', target_user_id: targetUserId, price: null };
      const now = Date.now();
      let grantId = null;
      db.exec('BEGIN');
      try {
        if (action === 'grant') {
          grantId = randomUUID();
          db.prepare(`INSERT INTO entitlement_grants(id,subject_type,subject_id,feature_key,source,status,starts_at,expires_at,quota_limit,quota_period,granted_by,grant_reason,idempotency_key,created_at,updated_at)
            VALUES(?,'user',?,?,'admin_grant','active',?,?,?,'',?,'panel',?,?,?)`)
            .run(grantId, targetUserId, feature, now, expiresAt, quota, session.userId, randomUUID(), now, now);
          auditEntitlement(db, session.userId, targetUserId, feature, grantId, 'granted', now);
        } else {
          const g = db.prepare(`SELECT id FROM entitlement_grants WHERE subject_type='user' AND subject_id=? AND feature_key=? AND status='active' ORDER BY created_at DESC LIMIT 1`).get(targetUserId, feature);
          if (g) {
            grantId = g.id;
            db.prepare(`UPDATE entitlement_grants SET status='revoked',revoked_at=?,revoked_by=?,revoke_reason='panel',version=version+1,updated_at=? WHERE id=?`)
              .run(now, session.userId, now, grantId);
            auditEntitlement(db, session.userId, targetUserId, feature, grantId, 'revoked', now);
          }
        }
        db.exec('COMMIT');
      } catch (e) { db.exec('ROLLBACK'); throw e; }
      const eventId = writeEvent(session.userId, targetUserId, '', 'membership_entitlement_set',
        { feature, action, expires_at: expiresAt, quota, grant_id: grantId, price: null });
      return { ok: true, event_id: eventId, grant_id: grantId, target_user_id: targetUserId, feature, action, expires_at: expiresAt, quota, price: null, audit: 'admin_events+entitlement_audit' };
    },

    set_data_permission(session, targetUserId, workspaceId = '', scopes = []) {
      const clean = [...new Set(scopes)];
      const forbidden = clean.filter((s) => FORBIDDEN.includes(s));
      if (forbidden.length) {
        const eventId = writeEvent(session.userId, targetUserId, workspaceId, 'membership_data_permission_denied',
          { scopes: clean, forbidden, reason: 'FORBIDDEN_SCOPE', price: null });
        return { ok: false, reason: 'FORBIDDEN_SCOPE', forbidden, event_id: eventId, price: null };
      }
      const unknown = clean.filter((s) => !DATA_SCOPES.includes(s));
      if (!clean.length || unknown.length) return { ok: false, reason: 'unknown_scope', unknown, price: null };
      if (session.role !== 'admin' && targetUserId !== session.userId) return { ok: false, reason: 'cannot_set_other_user', price: null };
      if (workspaceId && !db.prepare('SELECT 1 FROM memberships WHERE user_id=? AND workspace_id=?').get(targetUserId, workspaceId))
        return { ok: false, reason: 'workspace_not_member', workspace_id: workspaceId, price: null };
      const now = Date.now();
      for (const scope of DATA_SCOPES) {
        db.prepare(`INSERT INTO data_permissions VALUES(?,?,?,?,?)
          ON CONFLICT(user_id,workspace_id,scope) DO UPDATE SET enabled=excluded.enabled, updated_at=excluded.updated_at`)
          .run(targetUserId, workspaceId, scope, clean.includes(scope) ? 1 : 0, now);
      }
      const eventId = writeEvent(session.userId, targetUserId, workspaceId, 'membership_data_permission_set',
        { scopes: [...clean].sort(), price: null });
      return { ok: true, event_id: eventId, target_user_id: targetUserId, workspace_id: workspaceId, scopes: [...clean].sort(), price: null, audit: 'admin_events' };
    },

    // ---- 七区真数据：全由账表派生，无写死演示数 ----
    column(session, targetUserId = null) {
      const target = targetUserId || session.userId;
      if (session.role !== 'admin' && target !== session.userId)
        return { ok: false, reason: 'cannot_view_other_user', price: null };
      const user = db.prepare('SELECT id,role,suspended FROM users WHERE id=?').get(target);
      if (!user) return { ok: false, reason: 'user_unresolved', price: null };
      const now = Date.now();
      const workspaces = db.prepare('SELECT workspace_id FROM memberships WHERE user_id=?').all(target).map((r) => r.workspace_id);
      const grants = db.prepare(`SELECT feature_key,source,starts_at,expires_at,quota_limit FROM entitlement_grants
        WHERE subject_type='user' AND subject_id=? AND status='active' AND starts_at<=? AND (expires_at IS NULL OR expires_at>?)
        ORDER BY created_at DESC`).all(target, now, now);
      const walletBalance = db.prepare('SELECT COALESCE(SUM(points),0) s FROM wallet_ledger WHERE user_id=?').get(target).s;
      const walletRecent = db.prepare('SELECT event,points,ref,created_at FROM wallet_ledger WHERE user_id=? ORDER BY created_at DESC,rowid DESC LIMIT 10').all(target);
      const enabledChannels = (process.env.PAYMENT_CHANNELS_ENABLED || '').split(',').map((s) => s.trim()).filter(Boolean);
      const channels = ['stripe', 'usdt'].map((name) => ({
        name, enabled: enabledChannels.includes(name),
        mode: process.env[`PAYMENT_CHANNEL_${name.toUpperCase()}_MODE`] || 'off', // 只显名/启停，永不显密钥值
      }));
      const orders = db.prepare(`SELECT id,feature_key,sku,period,channel,status,provider,provider_order_id,provider_session_id,created_at,paid_at,expires_at
        FROM membership_orders WHERE user_id=? ORDER BY created_at DESC LIMIT 20`).all(target)
        .map((o) => ({ ...o, cancellable: o.status === 'pending',
          pending_expires_at: o.status === 'pending' ? o.created_at + PENDING_ORDER_TTL_MS : null,
          stale_pending: o.status === 'pending' && o.created_at + PENDING_ORDER_TTL_MS <= now }));
      const agents = db.prepare('SELECT agent_id,name,workspace_id,caps_json,price_points,daily_quota_points,enabled FROM agents WHERE user_id=? ORDER BY created_at').all(target)
        .map((a) => ({ ...a, caps: JSON.parse(a.caps_json), caps_json: undefined, enabled: !!a.enabled }));
      const dayStart = new Date(); dayStart.setHours(0, 0, 0, 0);
      const agentSpentToday = db.prepare(`SELECT COALESCE(SUM(points),0) s FROM agent_executions
        WHERE user_id=? AND status='charged' AND created_at>=?`).get(target, dayStart.getTime()).s;
      const agentRecent = db.prepare(`SELECT execution_id,agent_id,capability,points,status,created_at
        FROM agent_executions WHERE user_id=? ORDER BY created_at DESC,rowid DESC LIMIT 10`).all(target);
      const permRows = db.prepare('SELECT scope,enabled FROM data_permissions WHERE user_id=? AND workspace_id=?').all(target, workspaces[0] || '');
      const permMap = Object.fromEntries(permRows.map((r) => [r.scope, !!r.enabled]));
      const referralBalance = db.prepare('SELECT COALESCE(SUM(points),0) s FROM referral_ledger WHERE inviter_id=?').get(target).s;
      const referralRecent = db.prepare(`SELECT invitee_id,order_ref,event,points,created_at FROM referral_ledger
        WHERE inviter_id=? ORDER BY created_at DESC,rowid DESC LIMIT 10`).all(target);
      const bound = db.prepare('SELECT inviter_id FROM referral_bindings WHERE invitee_id=?').get(target);
      const invitees = db.prepare('SELECT COUNT(*) c FROM referral_bindings WHERE inviter_id=?').get(target).c;
      const self = { userId: target, role: user.role };
      return {
        ok: true, data_source: 'ledger', demo: false, price: null, user_id: target,
        my_membership: { role: user.role, suspended: !!user.suspended, workspaces,
          admin_direct: user.role === 'admin', basic_features: BASIC, active_grants: grants },
        wallet: { balance_points: walletBalance, recent: walletRecent, channels,
          recharge_open: channels.some((c) => c.enabled && c.mode !== 'off') },
        switches: [...BASIC, ...ADVANCED].map((f) => methods.can_use(self, f)),
        orders: { list: orders, active_subscriptions: orders.filter((o) => o.status === 'fulfilled' && (!o.expires_at || o.expires_at > now)).length },
        agent_wallet: { agents, spent_today_points: agentSpentToday, recent: agentRecent,
          switch: methods.can_use(self, 'platform_compute') },
        data_permission: { own_workspace_read: permMap.own_workspace_read ?? true,
          own_data_export: permMap.own_data_export ?? true,
          aggregate_opt_in: permMap.aggregate_opt_in ?? false,
          other_user_raw: false, admin_reads_raw: false },
        referral: { balance_points: referralBalance, invitees, bound_inviter: bound?.inviter_id ?? null,
          recent: referralRecent, withdrawal: 'manual_approval' },
      };
    },

    // 账本写入面（系统/管理员事件入账；真支付回调生产走 gw 验票后同形入账）
    wallet_event(session, targetUserId, event, points, idempotencyKey, ref = '') {
      if (session.role !== 'admin') return { ok: false, reason: 'admin_only', price: null };
      if (!['recharge', 'charge', 'refund', 'adjust'].includes(event) || !Number.isSafeInteger(points) || points === 0)
        return { ok: false, reason: 'invalid_event', price: null };
      if ((event === 'recharge' || event === 'refund') && points < 0) return { ok: false, reason: 'sign_mismatch', price: null };
      if (event === 'charge' && points > 0) return { ok: false, reason: 'sign_mismatch', price: null };
      const dup = db.prepare('SELECT id FROM wallet_ledger WHERE idempotency_key=?').get(idempotencyKey);
      if (dup) return { ok: true, duplicate: true, price: null };
      const balance = db.prepare('SELECT COALESCE(SUM(points),0) s FROM wallet_ledger WHERE user_id=?').get(targetUserId).s;
      if (balance + points < 0) return { ok: false, reason: 'insufficient_balance', balance_points: balance, price: null };
      db.prepare('INSERT INTO wallet_ledger VALUES(?,?,?,?,?,?,?)')
        .run(randomUUID(), targetUserId, event, points, ref, idempotencyKey, Date.now());
      return { ok: true, duplicate: false, balance_points: balance + points, price: null };
    },

    record_order(session, targetUserId, feature, period, status, channel = '', expiresAt = null) {
      if (session.role !== 'admin') return { ok: false, reason: 'admin_only', price: null };
      if (!ADVANCED.includes(feature) || !['month', 'quarter', 'year', 'lifetime'].includes(period)
        || !['pending', 'paid', 'fulfilled', 'expired', 'refunded', 'cancelled'].includes(status))
        return { ok: false, reason: 'invalid_order', price: null };
      const id = randomUUID(); const now = Date.now();
      db.prepare(`INSERT INTO membership_orders(id,user_id,feature_key,period,channel,status,price_cents,sku,provider,provider_order_id,provider_session_id,idempotency_key,created_at,paid_at,expires_at)
        VALUES(?,?,?,?,?,?,NULL,?,?,NULL,NULL,NULL,?,?,?)`)
        .run(id, targetUserId, feature, period, channel, status, feature, channel, now,
          ['paid', 'fulfilled'].includes(status) ? now : null, expiresAt);
      let grantId = null;
      if (status === 'fulfilled') { // 履约发权益，与开关同账
        grantId = randomUUID();
        db.prepare(`INSERT INTO entitlement_grants(id,subject_type,subject_id,feature_key,source,status,starts_at,expires_at,quota_limit,quota_period,granted_by,grant_reason,idempotency_key,order_ref,grace_until,created_at,updated_at)
          VALUES(?,'user',?,?,'payment','active',?,?,NULL,'',?,'order_fulfilled',?,?,?,?,?)`)
          .run(grantId, targetUserId, feature, now, expiresAt, session.userId, `order:${id}:${feature}`, id,
            expiresAt ? expiresAt + GRACE_MS : null, now, now);
        auditEntitlement(db, session.userId, targetUserId, feature, grantId, 'granted', now);
      }
      return { ok: true, order_id: id, grant_id: grantId, status, price: null };
    },

    register_agent(session, targetUserId, name, caps = [], pricePoints = 1, dailyQuotaPoints = 100, keyRef = null) {
      if (session.role !== 'admin' && targetUserId !== session.userId)
        return { ok: false, reason: 'cannot_register_for_other', price: null };
      if (!Number.isSafeInteger(pricePoints) || pricePoints <= 0 || dailyQuotaPoints < pricePoints)
        return { ok: false, reason: 'bad_price_or_quota', price: null };
      if (keyRef && !keyRef.startsWith('vault:')) return { ok: false, reason: 'key_ref_must_be_vault_pointer', price: null };
      const agentId = 'agt_' + randomUUID().slice(0, 8);
      const ws = db.prepare('SELECT workspace_id FROM memberships WHERE user_id=? LIMIT 1').get(targetUserId)?.workspace_id || '';
      db.prepare('INSERT INTO agents VALUES(?,?,?,?,?,?,?,?,1,?)')
        .run(agentId, targetUserId, ws, name, JSON.stringify(caps), pricePoints, dailyQuotaPoints, keyRef, Date.now());
      return { ok: true, agent_id: agentId, price: null };
    },

    agent_execution(session, executionId, agentId, capability) {
      if (session.role !== 'admin') return { ok: false, reason: 'admin_only', price: null };
      const dup = db.prepare('SELECT status,points FROM agent_executions WHERE execution_id=?').get(executionId);
      if (dup) return { ok: true, duplicate: true, ...dup, price: null };
      const agent = db.prepare('SELECT * FROM agents WHERE agent_id=?').get(agentId);
      if (!agent || !agent.enabled) return { ok: false, reason: 'agent_unresolved_or_disabled', price: null };
      const gate = methods.can_use({ userId: agent.user_id, role: 'user' }, 'platform_compute');
      if (!gate.allowed) return { ok: false, reason: 'membership_switch_off', price: null };
      const charge = methods.wallet_event(session, agent.user_id, 'charge', -agent.price_points,
        `agent-exec:${executionId}`, executionId);
      if (!charge.ok) return { ok: false, reason: charge.reason, price: null };
      db.prepare('INSERT INTO agent_executions VALUES(?,?,?,?,?,?,?)')
        .run(executionId, agentId, agent.user_id, capability, agent.price_points, 'charged', Date.now());
      return { ok: true, duplicate: false, points: agent.price_points, balance_points: charge.balance_points, price: null };
    },

    referral_event(session, inviterId, inviteeId, event, points, idempotencyKey, orderRef = '') {
      if (session.role !== 'admin') return { ok: false, reason: 'admin_only', price: null };
      if (!['accrued', 'released', 'clawback', 'withdrawn'].includes(event) || !Number.isSafeInteger(points) || points === 0)
        return { ok: false, reason: 'invalid_event', price: null };
      const dup = db.prepare('SELECT id FROM referral_ledger WHERE idempotency_key=?').get(idempotencyKey);
      if (dup) return { ok: true, duplicate: true, price: null };
      db.prepare('INSERT INTO referral_ledger VALUES(?,?,?,?,?,?,?,?)')
        .run(randomUUID(), inviterId, inviteeId, orderRef, event, points, idempotencyKey, Date.now());
      const balance = db.prepare('SELECT COALESCE(SUM(points),0) s FROM referral_ledger WHERE inviter_id=?').get(inviterId).s;
      return { ok: true, duplicate: false, balance_points: balance, price: null };
    },

    bind_referral(session, inviteeId, inviterId, inviteCode = '') {
      if (session.role !== 'admin' && inviteeId !== session.userId)
        return { ok: false, reason: 'cannot_bind_other', price: null };
      if (inviteeId === inviterId) return { ok: false, reason: 'self_referral', price: null };
      const existing = db.prepare('SELECT inviter_id FROM referral_bindings WHERE invitee_id=?').get(inviteeId);
      if (existing) return { ok: existing.inviter_id === inviterId, already_bound: true, inviter_id: existing.inviter_id, price: null };
      db.prepare('INSERT INTO referral_bindings VALUES(?,?,?,?)').run(inviteeId, inviterId, inviteCode, Date.now());
      return { ok: true, already_bound: false, price: null };
    },

    // 驾驶舱套餐区：只渲染 sellable 行（bundle sellable=0 不露面防误售，CMD027）；
    // price=null 时 purchasable=false 只显价格待定；owned 由 can_use 真账判定。
    package_area(session) {
      if (!['user', 'admin'].includes(session.role))
        return { ok: false, reason: 'external_forbidden', price: null };
      const rows = db.prepare(`SELECT feature_key,tier,kind,bundle_members,price_cents
        FROM entitlement_catalog WHERE sellable=1 ORDER BY tier, feature_key`).all();
      const packages = rows.map((r) => {
        const members = JSON.parse(r.bundle_members);
        const owned = r.kind === 'bundle'
          ? members.length > 0 && members.every((m) => methods.can_use(session, m).allowed)
          : methods.can_use(session, r.feature_key).allowed;
        const pending = db.prepare(`SELECT id,created_at FROM membership_orders
          WHERE user_id=? AND COALESCE(sku,feature_key)=? AND status='pending' AND created_at>?
          ORDER BY created_at DESC LIMIT 1`)
          .get(session.userId, r.feature_key, Date.now() - PENDING_ORDER_TTL_MS);
        const purchasable = r.price_cents !== null && !owned && !pending;
        const gate = owned ? 'already_owned'
          : (pending ? 'pending_exists' : (r.price_cents === null ? 'price_pending' : null));
        return { sku: r.feature_key, kind: r.kind, tier: r.tier, members,
          price: r.price_cents, purchasable, owned,
          has_pending: !!pending, pending_order_id: pending?.id ?? null,
          pending_expires_at: pending ? pending.created_at + PENDING_ORDER_TTL_MS : null,
          state: owned ? 'owned' : (pending ? 'pending'
            : (r.price_cents === null ? 'price_pending' : 'available')),
          order_blocked: gate !== null,
          order_block_code: gate ? ORDER_GATE[gate].code : null,
          order_block_message: gate ? ORDER_GATE[gate].message : null };
      });
      return { ok: true, packages, price: null };
    },

    // 用户下单口（驾驶舱套餐卡点击）：与前端拦截同闸。price=null /
    // purchasable=false 一律拒单带原因码，不落单；绕过前端直调同样拒。
    // 定价后只建 pending 占位单，真收款开通仍等掌舵人点头。
    place_order(session, sku, period = 'month', idempotencyKey = null) {
      if (!['user', 'admin'].includes(session.role)) return orderReject('external_forbidden');
      const item = db.prepare('SELECT * FROM entitlement_catalog WHERE feature_key=?').get(sku);
      if (!item) return orderReject('unknown_sku', { sku });
      if (!item.sellable) return { ...orderReject('not_sellable', { sku }), reason: 'sellable_off' };
      const members = JSON.parse(item.bundle_members);
      const owned = item.kind === 'bundle'
        ? members.length > 0 && members.every((m) => methods.can_use(session, m).allowed)
        : methods.can_use(session, item.feature_key).allowed;
      if (owned && session.role !== 'admin') return orderReject('already_owned', { sku });
      if (item.price_cents === null) return orderReject('price_pending', { sku });
      return methods.create_order(session, sku, period, 'cockpit', idempotencyKey);
    },

    // 订单区取消占位单（CMD032 下一件自选）：只取消本人 pending 单；
    // 已履约/已退款/已过期不可取消（退款走 payment_event/客服，不在此撤权益）；
    // 他人单与不存在单同码不露存在性；重复取消幂等；取消留审计。
    // price=null、真收款未开通，取消不涉及退款金额。
    cancel_order(session, orderId) {
      if (!['user', 'admin'].includes(session.role))
        return { ok: false, reason: 'external_forbidden', code: 'ORDER_EXTERNAL_FORBIDDEN',
          message: '订单只在驾驶舱内开放', price: null };
      const order = db.prepare('SELECT * FROM membership_orders WHERE id=?').get(orderId);
      if (!order || (session.role !== 'admin' && order.user_id !== session.userId))
        return { ok: false, reason: 'order_not_found', code: 'ORDER_NOT_FOUND',
          message: '订单不存在', price: null };
      if (order.status === 'cancelled')
        return { ok: true, duplicate: true, order_id: orderId, status: 'cancelled', price: null };
      if (order.status !== 'pending')
        return { ok: false, reason: `order_${order.status}`, code: 'ORDER_NOT_CANCELLABLE',
          message: '该订单已生效或已结束，不可取消', status: order.status, price: null };
      db.prepare(`UPDATE membership_orders SET status='cancelled' WHERE id=? AND status='pending'`).run(orderId);
      const eventId = writeEvent(session.userId, order.user_id, '', 'membership_order_cancelled',
        { order_id: orderId, sku: order.sku || order.feature_key, price: null });
      return { ok: true, duplicate: false, order_id: orderId, status: 'cancelled',
        event_id: eventId, price: null };
    },

    // pending占位单过期清理（CMD033下一件自选）：系统/管理员面扫超TTL未支付单
    // 置expired+审计，幂等（再扫0）；已履约/已取消/未到期不动，不撤权益、
    // 不涉及退款（price=null真收款未开通）；过期单不可再履约（payment_event拒）。
    expire_stale_pending_orders(session, now = Date.now()) {
      if (session.role !== 'admin') return { ok: false, reason: 'admin_only', price: null };
      if (!Number.isSafeInteger(now) || now <= 0) return { ok: false, reason: 'invalid_now', price: null };
      const cutoff = now - PENDING_ORDER_TTL_MS;
      const stale = db.prepare(`SELECT id,user_id,sku,feature_key FROM membership_orders
        WHERE status='pending' AND created_at<=? ORDER BY created_at`).all(cutoff);
      const expiredIds = [];
      for (const o of stale) {
        const r = db.prepare(`UPDATE membership_orders SET status='expired'
          WHERE id=? AND status='pending'`).run(o.id);
        if (r.changes === 1) {
          expiredIds.push(o.id);
          writeEvent(session.userId, o.user_id, '', 'membership_order_expired',
            { order_id: o.id, sku: o.sku || o.feature_key, ttl_ms: PENDING_ORDER_TTL_MS, price: null });
        }
      }
      return { ok: true, expired: expiredIds.length, order_ids: expiredIds,
        ttl_ms: PENDING_ORDER_TTL_MS, price: null };
    },

    // gw 短票签发面：会员系统签、总线验（总线不设数据开关）；短时效+验票时复查
    // can_use，退款/撤销后旧票立即失效。price=null、无部署，本地骨架。
    issue_gw_ticket(session, feature, mode = 'read', ttlSeconds = 300) {
      if (!['user', 'admin'].includes(session.role))
        return { ok: false, reason: 'external_forbidden', price: null };
      if (!['read', 'write'].includes(mode)) return { ok: false, reason: 'invalid_mode', price: null };
      if (!Number.isSafeInteger(ttlSeconds) || ttlSeconds < 30 || ttlSeconds > 900)
        return { ok: false, reason: 'invalid_ttl', ttl_seconds: ttlSeconds, price: null };
      const gate = methods.can_use(session, feature, mode);
      if (!gate.allowed) return { ok: false, reason: gate.reason || 'switch_off', feature, price: null };
      const now = Date.now();
      const payload = { v: 1, sub: session.userId, feature, mode,
        iat: now, exp: now + ttlSeconds * 1000, jti: randomUUID() };
      const ticket = signTicket(payload);
      writeEvent(session.userId, session.userId, '', 'membership_gw_ticket_issued',
        { feature, mode, ttl_seconds: ttlSeconds, jti: payload.jti, price: null });
      return { ok: true, ticket, feature, mode, expires_at: payload.exp,
        ttl_seconds: ttlSeconds, secret_source: ticketSecretSource, price: null };
    },

    verify_gw_ticket(session, ticket) {
      if (!['user', 'admin'].includes(session.role))
        return { ok: false, reason: 'external_forbidden', price: null };
      const parts = String(ticket || '').split('.');
      if (parts.length !== 2) return { ok: false, reason: 'bad_ticket', price: null };
      const expect = createHmac('sha256', ticketSecret).update(parts[0]).digest('base64url');
      const a = Buffer.from(parts[1]); const b = Buffer.from(expect);
      if (a.length !== b.length || !timingSafeEqual(a, b))
        return { ok: false, reason: 'bad_signature', price: null };
      let p; try { p = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')); }
      catch { return { ok: false, reason: 'bad_ticket', price: null }; }
      if (p.v !== 1 || !p.sub || !p.feature) return { ok: false, reason: 'bad_ticket', price: null };
      if (p.exp <= Date.now()) return { ok: false, reason: 'ticket_expired', feature: p.feature, price: null };
      if (session.role !== 'admin' && p.sub !== session.userId)
        return { ok: false, reason: 'subject_mismatch', price: null };
      const subject = db.prepare('SELECT role FROM users WHERE id=?').get(p.sub);
      if (!subject) return { ok: false, reason: 'subject_unresolved', price: null };
      const gate = methods.can_use({ userId: p.sub, role: subject.role }, p.feature, p.mode || 'read');
      if (!gate.allowed) return { ok: false, reason: 'revoked_or_off', feature: p.feature, price: null };
      return { ok: true, sub: p.sub, feature: p.feature, mode: p.mode, expires_at: p.exp, jti: p.jti, price: null };
    },

    audit_log(session, limit = 50) {
      const rows = session.role === 'admin'
        ? db.prepare(`SELECT * FROM admin_events WHERE event LIKE 'membership_%' ORDER BY created_at DESC, rowid DESC LIMIT ?`).all(limit)
        : db.prepare(`SELECT * FROM admin_events WHERE event LIKE 'membership_%' AND (actor_id=? OR target_user_id=?) ORDER BY created_at DESC, rowid DESC LIMIT ?`).all(session.userId, session.userId, limit);
      return { events: rows.map((r) => ({ ...r, payload: JSON.parse(r.payload) })), limit, price: null };
    },
  };

  return { db, methods };
}

export function createServer(backend = createBackend()) {
  return http.createServer(async (req, res) => {
    const send = (code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };
    const session = { userId: req.headers['x-session-user'] || '', role: req.headers['x-session-role'] || 'public' };
    if (req.url.startsWith('/api/membership') || req.url.startsWith('/api/catalog'))
      return send(403, { ok: false, reason: 'external_forbidden' }); // 套餐接口不对外
    if (!session.userId) return send(401, { ok: false, reason: 'no_session' });
    if (req.method === 'POST' && req.url === '/cockpit/api/call') {
      let raw = ''; for await (const c of req) raw += c;
      let body; try { body = JSON.parse(raw); } catch { return send(400, { ok: false, reason: 'bad_json' }); }
      if (body.column !== 'membership-switch' || !backend.methods[body.method])
        return send(404, { ok: false, reason: 'unknown_method' });
      try {
        const result = backend.methods[body.method](session, ...(body.args || []));
        return send(200, { ok: true, result });
      } catch (e) { return send(500, { ok: false, reason: String(e.message || e) }); }
    }
    return send(404, { ok: false, reason: 'not_found' });
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.PORT || 8791);
  createServer().listen(port, () => console.log(`panel-membership local chain on :${port}`));
}
