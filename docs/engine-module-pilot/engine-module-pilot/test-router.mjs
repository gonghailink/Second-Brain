import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EngineModuleRouter } from './router.mjs';

const manifest = JSON.parse(readFileSync(new URL('./modules.json', import.meta.url), 'utf8'));
const handlers = {
  'health.check': async () => ({ ok: true, d1: 'ok' }),
  'semantic.search': async ({ query, limit = 5 }) => ({ hits: [{ title: `hit:${query}` }].slice(0, limit), degraded: true, mode: 'keyword_fallback' }),
  'junshi.assess': async () => { throw new Error('workflow_entry_must_not_be_called_directly'); },
  'alchemy.collect': async (state) => ({ ...state, indicators: { green: 3, yellow: 1, red: 3 } }),
  'verdict.gate': async (state) => ({ ...state, verdict: '待补', evidence: ['alchemy:7'] }),
};
const router = new EngineModuleRouter(manifest, handlers);
assert.equal(router.modules.size, 3);
assert.deepEqual(router.toolsList('public').map((x) => x.name), ['health__check']);
assert.deepEqual(router.toolsList('admin').map((x) => x.name), ['health__check', 'semantic__search', 'junshi__assess']);
const health = await router.callByRoute('/engines/health/check', {}, { role: 'public' });
assert.equal(health.ok, true);
const semantic = await router.callByTool('semantic__search', { query: '八维' }, { role: 'user' });
assert.equal(semantic.mode, 'keyword_fallback');
const denied = await router.callByTool('junshi__assess', { subject: 'test' }, { role: 'user' });
assert.equal(denied.error, 'permission_denied');
const junshi = await router.callByRoute('/engines/junshi/assess', { subject: 'test' }, { role: 'team' });
assert.equal(junshi.verdict, '待补');
assert.deepEqual(junshi.trace, ['alchemy.collect', 'verdict.gate']);
assert.equal(router.ledger.length, 4);
assert.equal(router.verifyLedger(), true);
assert.equal(router.cockpitNodes('admin').length, 3);
console.log(JSON.stringify({ modules: 3, routes: router.routes.size, tools_admin: router.toolsList('admin').length, ledger: router.ledger.length, verify: router.verifyLedger(), cockpit_nodes: router.cockpitNodes('admin') }, null, 2));
