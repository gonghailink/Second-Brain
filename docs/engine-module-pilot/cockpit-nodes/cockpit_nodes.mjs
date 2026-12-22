// Cockpit node sample derived from engine-module-pilot cockpitNodes() + execution ledger.
// Local sample only: no deployment, no production wiring claim.
import { readFileSync } from 'node:fs';
import { EngineModuleRouter } from '../engine-module-pilot/router.mjs';

export function buildRouter() {
  const manifest = JSON.parse(readFileSync(new URL('../engine-module-pilot/modules.json', import.meta.url), 'utf8'));
  const handlers = {
    'health.check': async () => ({ ok: true, d1: 'ok' }),
    'semantic.search': async ({ query, limit = 5 }) => ({ hits: [{ title: `hit:${query}` }].slice(0, limit), degraded: true, mode: 'keyword_fallback' }),
    'junshi.assess': async () => { throw new Error('workflow_entry_must_not_be_called_directly'); },
    'alchemy.collect': async (state) => ({ ...state, indicators: { green: 3, yellow: 1, red: 3 } }),
    'verdict.gate': async (state) => ({ ...state, verdict: '待补', evidence: ['alchemy:7'] }),
  };
  return new EngineModuleRouter(manifest, handlers);
}

export async function runSample(router) {
  await router.callByRoute('/engines/health/check', {}, { role: 'public' });
  await router.callByTool('semantic__search', { query: '八维' }, { role: 'user' });
  await router.callByTool('junshi__assess', { subject: 'test' }, { role: 'user' }); // denied, ledgered
  await router.callByRoute('/engines/junshi/assess', { subject: 'test' }, { role: 'team' });
  return router;
}

// Live-line state per node, derived only from ledger entries for that module.
export function liveState(node, ledger) {
  const runs = ledger.filter((e) => e.module === node.id);
  const denied = runs.filter((e) => e.error === 'permission_denied').length;
  const failed = runs.filter((e) => !e.ok && e.error !== 'permission_denied').length;
  const ok = runs.filter((e) => e.ok).length;
  const last = runs.at(-1) || null;
  const state = runs.length === 0 ? 'idle' : last.ok ? 'flowing' : 'blocked';
  const color = state === 'flowing' ? 'green' : state === 'blocked' ? 'red' : 'grey';
  return {
    ...node,
    runs: runs.length,
    ok_runs: ok,
    denied_runs: denied,
    failed_runs: failed,
    last_ok: last ? last.ok : null,
    last_seq: last ? last.seq : null,
    live_state: state,
    live_color: color,
    amber_marker: denied > 0,
  };
}

export function cockpitView(router, role) {
  const nodes = router.cockpitNodes(role).map((n) => liveState(n, router.ledger));
  // Edges only from declared workflow sub-nodes (sample topology, not production wiring).
  const edges = [];
  for (const node of nodes) {
    for (let i = 0; i + 1 < node.nodes.length; i++) {
      edges.push({ from: node.nodes[i], to: node.nodes[i + 1], parent: node.id, state: node.live_state, color: node.live_color });
    }
  }
  return { role, nodes, edges };
}

export function adminSuperset(router) {
  const roles = ['public', 'user', 'team', 'admin'];
  const views = Object.fromEntries(roles.map((r) => [r, cockpitView(router, r)]));
  const adminIds = new Set(views.admin.nodes.map((n) => n.id));
  const union = new Set(roles.flatMap((r) => views[r].nodes.map((n) => n.id)));
  const missing = [...union].filter((id) => !adminIds.has(id));
  return { views, counts: Object.fromEntries(roles.map((r) => [r, views[r].nodes.length])), missing, superset_ok: missing.length === 0 };
}

export function ledgerSummary(router) {
  return {
    entries: router.ledger.length,
    ok: router.ledger.filter((e) => e.ok).length,
    denied: router.ledger.filter((e) => e.error === 'permission_denied').length,
    failed: router.ledger.filter((e) => !e.ok && e.error !== 'permission_denied').length,
    verify: router.verifyLedger(),
    head_hash: router.ledger.at(-1)?.hash || null,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const router = await runSample(buildRouter());
  const { views, counts, missing, superset_ok } = adminSuperset(router);
  console.log(JSON.stringify({
    sample: 'engine-pilot-cockpit-nodes',
    deployed: 0,
    role_counts: counts,
    admin_missing: missing,
    admin_superset_ok: superset_ok,
    ledger: ledgerSummary(router),
    admin_nodes: views.admin.nodes,
    admin_edges: views.admin.edges,
    public_nodes: views.public.nodes.map((n) => n.id),
    user_nodes: views.user.nodes.map((n) => n.id),
  }, null, 2));
}
