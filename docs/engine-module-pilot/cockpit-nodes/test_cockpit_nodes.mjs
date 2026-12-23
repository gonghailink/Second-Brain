import assert from 'node:assert/strict';
import { buildRouter, runSample, cockpitView, adminSuperset, ledgerSummary } from './cockpit_nodes.mjs';

const router = await runSample(buildRouter());

// Role filtering: public 1 / user 2 / team 3 / admin 3
const { views, counts, missing, superset_ok } = adminSuperset(router);
assert.deepEqual(counts, { public: 1, user: 2, team: 3, admin: 3 });
assert.deepEqual(views.public.nodes.map((n) => n.id), ['health']);
assert.deepEqual(views.user.nodes.map((n) => n.id), ['health', 'semantic']);
assert.deepEqual(views.admin.nodes.map((n) => n.id), ['health', 'semantic', 'junshi']);

// Admin superset: missing [] (2026-12-19 admin-superset ruling)
assert.deepEqual(missing, []);
assert.equal(superset_ok, true);

// Execution ledger true numbers: 4 entries, 3 ok, 1 denied, 0 failed, hash chain verifies
const ledger = ledgerSummary(router);
assert.equal(ledger.entries, 4);
assert.equal(ledger.ok, 3);
assert.equal(ledger.denied, 1);
assert.equal(ledger.failed, 0);
assert.equal(ledger.verify, true);
assert.match(ledger.head_hash, /^[0-9a-f]{64}$/);

// Live-line state derived from ledger
const byId = Object.fromEntries(views.admin.nodes.map((n) => [n.id, n]));
assert.equal(byId.health.runs, 1);
assert.equal(byId.health.live_state, 'flowing');
assert.equal(byId.health.live_color, 'green');
assert.equal(byId.semantic.runs, 1);
assert.equal(byId.semantic.live_state, 'flowing');
assert.equal(byId.junshi.runs, 2);
assert.equal(byId.junshi.ok_runs, 1);
assert.equal(byId.junshi.denied_runs, 1);
assert.equal(byId.junshi.amber_marker, true);
assert.equal(byId.junshi.last_ok, true);
assert.equal(byId.junshi.live_state, 'flowing');

// Workflow sub-node edge from declared nodes only
assert.deepEqual(views.admin.edges, [
  { from: 'alchemy.collect', to: 'verdict.gate', parent: 'junshi', state: 'flowing', color: 'green' },
]);
assert.deepEqual(views.public.edges, []);

// Idle state before any run
const fresh = buildRouter();
const idle = cockpitView(fresh, 'admin');
assert.equal(idle.nodes.every((n) => n.live_state === 'idle' && n.live_color === 'grey' && n.runs === 0), true);
assert.equal(ledgerSummary(fresh).entries, 0);

console.log('PASS cockpit_nodes: role_counts public1/user2/team3/admin3, admin_missing [], ledger 4/ok3/denied1/verify true, edges 1');
