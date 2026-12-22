// 面板线：会员后端接面板全链（本地半枝）。
// 面板前端 panel.mjs -> POST /cockpit/api/call -> membership-switch 后端
// (batch10 语义) -> admin_events 审计 + entitlement 四表真落账。
// 本地 session 用 x-session-user/x-session-role 头模拟母体 session，
// 生产须换母体真 session + gw capability 票；price=null、无支付、未部署。
import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';

export const BASIC = ['chart_basic', 'brain_navigate'];
export const ADVANCED = ['matrix_social', 'data_sale', 'byo_key_ai', 'platform_compute', 'advanced_charts'];
export const DATA_SCOPES = ['own_workspace_read', 'own_data_export', 'aggregate_opt_in', 'advanced_charts', 'data_sale_catalogue'];
export const FORBIDDEN = ['gw_bus', 'brain_body', 'credentials', 'user_raw_data', 'other_user_raw', 'admin_grant', 'payment', 'deploy', 'delete'];

export function createDb() {
  const db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE users (id TEXT PRIMARY KEY, role TEXT NOT NULL, suspended INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
    CREATE TABLE memberships (user_id TEXT NOT NULL, workspace_id TEXT NOT NULL, PRIMARY KEY(user_id, workspace_id));
    CREATE TABLE admin_events (id TEXT PRIMARY KEY, actor_id TEXT, target_user_id TEXT, workspace_id TEXT, event TEXT, payload TEXT, created_at INTEGER);
  `);
  const migration = readFileSync(new URL('./entitlement-migration.sql', import.meta.url), 'utf8');
  db.exec(migration); db.exec(migration); // 幂等双跑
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

    can_use(session, feature) {
      if (FORBIDDEN.includes(feature)) return { allowed: false, feature, reason: 'forbidden_scope', price: null };
      if (session.role === 'admin') return { allowed: true, feature, reason: 'admin_superset_no_membership_gate', price: null };
      if (BASIC.includes(feature)) return { allowed: true, feature, tier: 'basic_free', price: null };
      if (!ADVANCED.includes(feature)) return { allowed: false, feature, reason: 'unknown_feature', price: null };
      const now = Date.now();
      const g = db.prepare(`SELECT * FROM entitlement_grants WHERE subject_type='user' AND subject_id=? AND feature_key=? AND status='active' AND starts_at<=? AND (expires_at IS NULL OR expires_at>?) ORDER BY created_at DESC LIMIT 1`)
        .get(session.userId, feature, now, now);
      if (!g) return { allowed: false, feature, tier: 'advanced', reason: 'switch_off', price: null };
      return { allowed: true, feature, tier: 'advanced_entitlement', grant_id: g.id, expires_at: g.expires_at, quota: g.quota_limit, price: null };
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
      const eventId = writeEvent(session.userId, targetUserId, workspaceId, 'membership_data_permission_set',
        { scopes: [...clean].sort(), price: null });
      return { ok: true, event_id: eventId, target_user_id: targetUserId, workspace_id: workspaceId, scopes: [...clean].sort(), price: null, audit: 'admin_events' };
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
