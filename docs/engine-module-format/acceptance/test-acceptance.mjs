import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateEngineManifest, assertImportable } from './acceptance.mjs';

const base = JSON.parse(readFileSync(new URL('../engine-module-pilot/modules.json', import.meta.url), 'utf8'));
const handlers = {
  'health.check': async () => ({}),
  'semantic.search': async () => ({}),
  'junshi.assess': async () => ({}),
  'alchemy.collect': async () => ({}),
  'verdict.gate': async () => ({}),
};
const clone = () => structuredClone(base);
const codes = (result) => result.errors.map((e) => e.code);
let cases = 0;
function check(name, fn) {
  fn();
  cases += 1;
  console.log(`ok ${cases} - ${name}`);
}
function rejects(name, mutate, expectedCode, handlerMap = handlers) {
  check(name, () => {
    const manifest = clone();
    mutate(manifest);
    const result = validateEngineManifest(manifest, handlerMap);
    assert.equal(result.ok, false, JSON.stringify(result, null, 2));
    assert.ok(codes(result).includes(expectedCode), `${expectedCode} not in ${codes(result).join(',')}`);
  });
}

check('pilot manifest passes clean with declared daily calls', () => {
  const result = validateEngineManifest(base, handlers);
  assert.equal(result.ok, true, JSON.stringify(result, null, 2));
  assert.equal(result.verdict, 'pass');
  assert.equal(result.modules, 3);
  assert.equal(result.stats.routes, 3);
  assert.equal(result.stats.tools, 3);
  assert.equal(result.stats.max_model_hops, 1);
  assert.equal(result.stats.d1_reads_per_call_total, 71);
  assert.equal(result.stats.d1_writes_per_call_total, 1);
  assert.equal(result.warnings.filter((w) => w.code === 'daily_calls_undeclared').length, 0);
  assert.equal(assertImportable(base, handlers).ok, true);
});

check('declared daily calls inside budget passes clean', () => {
  const manifest = clone();
  manifest.modules[0].expected_daily_calls = 1000;
  manifest.modules[1].expected_daily_calls = 1000;
  manifest.modules[2].expected_daily_calls = 1000;
  const result = validateEngineManifest(manifest, handlers);
  assert.equal(result.verdict, 'pass', JSON.stringify(result, null, 2));
  assert.equal(result.stats.projected_d1_reads_per_day, 71_000);
  assert.equal(result.stats.projected_d1_writes_per_day, 1_000);
  assert.equal(result.stats.projected_budget_complete, true);
});

rejects('bad manifest version rejected', (m) => { m.version = 2; }, 'bad_manifest_version');
rejects('empty modules rejected', (m) => { m.modules = []; }, 'modules_empty');
rejects('missing required field rejected', (m) => { delete m.modules[0].cost; }, 'missing_cost');
rejects('bad kind rejected', (m) => { m.modules[0].kind = 'plugin'; }, 'bad_kind');
rejects('bad route namespace rejected', (m) => { m.modules[0].route = '/health/check'; }, 'bad_route');
rejects('bad tool namespace rejected', (m) => { m.modules[0].tool = 'check'; }, 'bad_tool');
rejects('duplicate id rejected', (m) => { m.modules[1].id = 'health'; }, 'duplicate_id');
rejects('duplicate route rejected', (m) => { m.modules[1].route = m.modules[0].route; }, 'duplicate_route');
rejects('duplicate tool rejected', (m) => { m.modules[1].tool = m.modules[0].tool; }, 'duplicate_tool');
rejects('duplicate entry rejected', (m) => { m.modules[1].entry = m.modules[0].entry; }, 'duplicate_entry');
rejects('missing handler rejected', (m) => { m.modules[1].entry = 'semantic.missing'; }, 'missing_handler');
rejects('missing workflow node handler rejected', (m) => { m.modules[2].nodes = ['alchemy.collect', 'verdict.missing']; }, 'missing_node_handler');
rejects('workflow without nodes rejected', (m) => { delete m.modules[2].nodes; }, 'missing_nodes');
rejects('unknown role rejected', (m) => { m.modules[0].roles.push('root'); }, 'unknown_role');
rejects('admin superset missing rejected', (m) => { m.modules[1].roles = ['user', 'team']; }, 'admin_missing');
rejects('public write module rejected', (m) => { m.modules[0].roles.push('public'); m.modules[0].cost.d1_writes = 1; }, 'public_write_forbidden');
rejects('negative cost rejected', (m) => { m.modules[0].cost.d1_reads = -1; }, 'bad_cost_d1_reads');
rejects('model hops above cap rejected', (m) => { m.modules[2].cost.model_hops = 4; }, 'model_hops_exceeded');
rejects('D1 reads per call above cap rejected', (m) => { m.modules[1].cost.d1_reads = 100_001; }, 'd1_reads_per_call_exceeded');
rejects('D1 writes per call above cap rejected', (m) => { m.modules[2].cost.d1_writes = 1_001; }, 'd1_writes_per_call_exceeded');
rejects('projected D1 write day budget rejected', (m) => {
  m.modules.forEach((mod) => { mod.expected_daily_calls = 0; });
  m.modules[2].expected_daily_calls = 90_001;
}, 'd1_write_day_budget_exceeded');
rejects('projected D1 read day budget rejected', (m) => {
  m.modules.forEach((mod) => { mod.expected_daily_calls = 0; });
  m.modules[1].expected_daily_calls = 250_001; // 20 reads * 250001 > 5,000,000
}, 'd1_read_day_budget_exceeded');
rejects('dangerous action without reserved approval rejected', (m) => {
  m.modules[2].actions = ['deploy'];
}, 'dangerous_action_unapproved');
rejects('dangerous action exposed to user rejected even if approved', (m) => {
  m.modules[1].actions = ['delete'];
  m.modules[1].approval = 'reserved';
  m.modules[1].execution_mode = 'manual_approval';
}, 'dangerous_action_exposed');
rejects('secret key in manifest rejected', (m) => { m.modules[0].api_key = 'must-not-be-here'; }, 'secret_in_manifest');
rejects('retry above cap rejected', (m) => { m.modules[0].retry = 4; }, 'bad_retry');
rejects('timeout above cap rejected', (m) => { m.modules[2].timeout_ms = 120_001; }, 'bad_timeout');

check('reserved dangerous action for team/admin manual approval passes gate', () => {
  const manifest = clone();
  manifest.modules[2].actions = ['deploy'];
  manifest.modules[2].approval = 'reserved';
  manifest.modules[2].execution_mode = 'manual_approval';
  const result = validateEngineManifest(manifest, handlers);
  assert.equal(result.ok, true, JSON.stringify(result, null, 2));
});

check('assertImportable throws stable rejection codes', () => {
  const manifest = clone();
  manifest.modules[2].cost.model_hops = 9;
  assert.throws(() => assertImportable(manifest, handlers), /engine_import_rejected:model_hops_exceeded:junshi/);
});

console.log(JSON.stringify({ cases, passed: cases, failed: 0 }, null, 2));
