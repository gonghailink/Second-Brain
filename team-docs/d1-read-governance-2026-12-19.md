commit 65deeb09e34fa46e1f68f5fb679f5064572a7fec
Author: DeepRhys (gw fork) <gw-fork@333200.xyz>
Date:   Sat Dec 19 01:36:05 2026 +0000

    fix(proxy): D1读量治理——裁判与thread_status全表扫改窗口+ts索引【2026-12-19实测9822→428行/轮】

diff --git a/packages/proxy/src/runtime/stall-referee.ts b/packages/proxy/src/runtime/stall-referee.ts
index 207ce9d8..c3803a51 100644
--- a/packages/proxy/src/runtime/stall-referee.ts
+++ b/packages/proxy/src/runtime/stall-referee.ts
@@ -28,10 +28,10 @@ export function episodeMark(member: string, lastSeen: number, stage: string): st
 	return `[stall-referee ${stage} member=${member} since=${lastSeen}]`;
 }
 
-async function alreadyMarked(db: D1Database, mark: string): Promise<boolean> {
+async function alreadyMarked(db: D1Database, mark: string, now: number): Promise<boolean> {
 	const row = await db
-		.prepare("SELECT body FROM mesh_events WHERE from_member = ?1 AND body LIKE ?2 LIMIT 1")
-		.bind(REFEREE_FROM, `%${mark}%`)
+		.prepare("SELECT body FROM mesh_events WHERE from_member = ?1 AND ts_utc >= ?3 AND body LIKE ?2 LIMIT 1")
+		.bind(REFEREE_FROM, `%${mark}%`, now - 2 * WATCH_WINDOW_MS)
 		.first<MarkRow>();
 	return !!row;
 }
@@ -55,26 +55,30 @@ export async function runStallReferee(
 ): Promise<number> {
 	const db = env.DB;
 	if (!db) return 0;
+	// D1 读量治理（2026-12-19）：只看近 24h 窗口并强制 ts 索引范围扫，
+	// 原全表 UNION 每分钟扫 mesh_events 全表两遍（实测 9,822 行/轮），
+	// 是 gw D1 读量 ~96 万/小时的主烧点。窗口外成员本就不看（WATCH_WINDOW）。
 	const { results } = await db.prepare(
 		`SELECT member_id, MAX(ts) AS ts FROM (
-			SELECT from_member AS member_id, ts_utc AS ts FROM mesh_events WHERE from_member NOT LIKE 'system:%'
-			UNION ALL SELECT member_id, updated_at AS ts FROM mesh_threads
+			SELECT from_member AS member_id, ts_utc AS ts FROM mesh_events INDEXED BY idx_mesh_events_ts
+			WHERE ts_utc >= ?1 AND from_member NOT LIKE 'system:%'
+			UNION ALL SELECT member_id, updated_at AS ts FROM mesh_threads WHERE updated_at >= ?1
 		) GROUP BY member_id`,
-	).all<ActivityRow>();
+	).bind(now - WATCH_WINDOW_MS).all<ActivityRow>();
 	let emitted = 0;
 	for (const row of results ?? []) {
 		const idle = now - row.ts;
 		if (idle > WATCH_WINDOW_MS) continue; // 长期离线不看
 		if (idle >= KNOCK_MS) {
 			const knock = episodeMark(row.member_id, row.ts, 'knock');
-			if (!(await alreadyMarked(db, knock))) {
+			if (!(await alreadyMarked(db, knock, now))) {
 				await emit(db, env, now, `${knock} 成员 ${row.member_id} 无活动已 ${Math.floor(idle / 60000)} 分钟（gw裁判作证）：请另一席敲醒，醒来先对账本补捞停摆窗口信件。`);
 				emitted += 1;
 			}
 		}
 		if (idle >= ESCALATE_MS) {
 			const esc = episodeMark(row.member_id, row.ts, 'escalate');
-			if (!(await alreadyMarked(db, esc))) {
+			if (!(await alreadyMarked(db, esc, now))) {
 				await emit(db, env, now, `${esc} 成员 ${row.member_id} 无活动已 ${Math.floor(idle / 60000)} 分钟，升级报掌舵人侧（gw裁判，唯一升级路径）。`);
 				emitted += 1;
 			}
@@ -92,7 +96,7 @@ export async function runStallReferee(
 		const last = activity.get(member) ?? 0;
 		if (last > since) {
 			const rec = episodeMark(member, since, 'recovered');
-			if (!(await alreadyMarked(db, rec))) {
+			if (!(await alreadyMarked(db, rec, now))) {
 				await emit(db, env, now, `${rec} 成员 ${member} 已恢复活动，停摆约 ${Math.max(1, Math.round((last - since) / 60000))} 分钟（gw裁判）。`);
 				emitted += 1;
 			}
diff --git a/packages/proxy/src/services/mesh/store.ts b/packages/proxy/src/services/mesh/store.ts
index 996f0b54..adab1d48 100644
--- a/packages/proxy/src/services/mesh/store.ts
+++ b/packages/proxy/src/services/mesh/store.ts
@@ -429,17 +429,27 @@ export class MeshStore {
 	 * 含 'system:<源>' 伪成员行，成员集裁剪由调用方负责。
 	 */
 	async lastActivityByMember(): Promise<Map<string, number>> {
-		const rows = await this.db
+		// D1 读量治理（2026-12-19）：原全表 UNION 每查扫 mesh_events 两遍
+		// （实测 9,822 行/次）。改近 7 天窗口 + ts 索引范围扫、两表分查代码合并，
+		// alive 判定只关心近期活动，7 天外成员 last_seen 记空（offline_suspect）。
+		const since = Date.now() - 7 * 24 * 3600_000;
+		const out = new Map<string, number>();
+		const events = await this.db
 			.prepare(
-				`SELECT member_id, MAX(ts) AS last_seen_utc FROM (
-					SELECT from_member AS member_id, ts_utc AS ts FROM mesh_events
-					UNION ALL
-					SELECT member_id AS member_id, updated_at AS ts FROM mesh_threads
-				 ) GROUP BY member_id`,
+				`SELECT from_member AS member_id, MAX(ts_utc) AS last_seen_utc
+				 FROM mesh_events INDEXED BY idx_mesh_events_ts
+				 WHERE ts_utc >= ?1 GROUP BY from_member`,
 			)
+			.bind(since)
 			.all<{ member_id: string; last_seen_utc: number }>();
-		const out = new Map<string, number>();
-		for (const r of rows.results ?? []) out.set(r.member_id, r.last_seen_utc);
+		for (const r of events.results ?? []) out.set(r.member_id, r.last_seen_utc);
+		const threads = await this.db
+			.prepare('SELECT member_id, MAX(updated_at) AS last_seen_utc FROM mesh_threads GROUP BY member_id')
+			.all<{ member_id: string; last_seen_utc: number }>();
+		for (const r of threads.results ?? []) {
+			const prev = out.get(r.member_id) ?? 0;
+			if (r.last_seen_utc > prev) out.set(r.member_id, r.last_seen_utc);
+		}
 		return out;
 	}
 }
