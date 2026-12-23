// Engine module import acceptance gate (local only).
// A module is importable only when every hard rule passes. Warnings never
// silently become passes: callers must surface them in the judgement table.

export const DEFAULT_POLICY = Object.freeze({
  kinds: ['builtin', 'mcp_adapter', 'workflow'],
  roles: ['public', 'user', 'developer', 'vendor', 'team', 'admin'],
  max_model_hops: 3,
  max_retry: 3,
  min_timeout_ms: 100,
  max_timeout_ms: 120_000,
  // Per-call ceilings stop one imported module from eating the D1 day.
  max_d1_reads_per_call: 100_000,
  max_d1_writes_per_call: 1_000,
  // Projected-day ceilings mirror the house D1 guard: warn at 70k writes,
  // reject above the 90k stop line; reads warn/reject around the 4M sentinel.
  warn_d1_writes_per_day: 70_000,
  max_d1_writes_per_day: 90_000,
  warn_d1_reads_per_day: 4_000_000,
  max_d1_reads_per_day: 5_000_000,
  dangerous_terms: [
    'deploy', 'delete', 'destroy', 'freeze', 'trade', 'payment', 'charge',
    'set_tier', 'credential', 'rotate_key', 'grant_admin', 'gw_admin',
    'manage_admin', 'purge', 'drop_table',
  ],
  secret_keys: ['api_key', 'apikey', 'token', 'secret', 'password', 'private_key', 'authorization'],
});

const REQUIRED = ['id', 'version', 'kind', 'entry', 'route', 'tool', 'roles', 'input', 'output', 'timeout_ms', 'retry', 'cost'];
const COST_KEYS = ['d1_reads', 'd1_writes', 'model_hops'];
const ID_RE = /^[a-z][a-z0-9-]{1,63}$/;
const ENTRY_RE = /^[a-z][a-z0-9_-]*(\.[a-z][a-z0-9_-]*)+$/;
const SEMVER_RE = /^\d+\.\d+\.\d+$/;
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isNonNegInt = (v) => Number.isInteger(v) && v >= 0;

function findSecretKeys(value, policy, path = '', found = []) {
  if (Array.isArray(value)) {
    value.forEach((item, i) => findSecretKeys(item, policy, `${path}[${i}]`, found));
  } else if (isObject(value)) {
    for (const [key, child] of Object.entries(value)) {
      const childPath = path ? `${path}.${key}` : key;
      if (policy.secret_keys.includes(key.toLowerCase())) found.push(childPath);
      findSecretKeys(child, policy, childPath, found);
    }
  }
  return found;
}

function dangerousHits(mod, policy) {
  const surfaces = [mod.id, mod.entry, mod.route, mod.tool,
    ...(Array.isArray(mod.actions) ? mod.actions : []),
    ...(Array.isArray(mod.scopes) ? mod.scopes : []),
    ...(Array.isArray(mod.nodes) ? mod.nodes : [])]
    .filter((v) => typeof v === 'string')
    .join(' ')
    .toLowerCase();
  return policy.dangerous_terms.filter((term) => surfaces.includes(term));
}

export function validateEngineManifest(manifest, handlers = {}, policyOverrides = {}) {
  const policy = { ...DEFAULT_POLICY, ...policyOverrides };
  const errors = [];
  const warnings = [];
  const fail = (code, module, detail) => errors.push({ code, module: module || null, detail });
  const warn = (code, module, detail) => warnings.push({ code, module: module || null, detail });
  const handlerNames = new Set(Array.isArray(handlers) ? handlers : Object.keys(handlers || {}));

  if (!isObject(manifest)) {
    fail('manifest_not_object', null, 'manifest must be an object');
    return finish(manifest, errors, warnings, policy);
  }
  if (manifest.version !== 1) fail('bad_manifest_version', null, `version must be 1, got ${JSON.stringify(manifest.version)}`);
  if (!Array.isArray(manifest.modules) || manifest.modules.length === 0) {
    fail('modules_empty', null, 'modules must be a non-empty array');
    return finish(manifest, errors, warnings, policy);
  }
  for (const path of findSecretKeys(manifest, policy)) {
    fail('secret_in_manifest', null, `credential-like key is forbidden in manifest: ${path}`);
  }

  const seen = { id: new Map(), route: new Map(), tool: new Map(), entry: new Map() };
  let projectedReads = 0;
  let projectedWrites = 0;
  let projectedKnown = true;

  manifest.modules.forEach((mod, index) => {
    const label = isObject(mod) && typeof mod.id === 'string' ? mod.id : `modules[${index}]`;
    if (!isObject(mod)) {
      fail('module_not_object', label, 'module must be an object');
      projectedKnown = false;
      return;
    }
    for (const key of REQUIRED) if (!(key in mod)) fail(`missing_${key}`, label, `required field missing: ${key}`);

    if (typeof mod.id !== 'string' || !ID_RE.test(mod.id)) fail('bad_id', label, 'id must match ^[a-z][a-z0-9-]{1,63}$');
    if (typeof mod.version !== 'string' || !SEMVER_RE.test(mod.version)) fail('bad_version', label, 'version must be semver x.y.z');
    if (!policy.kinds.includes(mod.kind)) fail('bad_kind', label, `kind must be one of ${policy.kinds.join('/')}`);
    if (typeof mod.entry !== 'string' || !ENTRY_RE.test(mod.entry)) fail('bad_entry', label, 'entry must be a dotted handler name');
    if (typeof mod.route !== 'string' || !mod.route.startsWith(`/engines/${mod.id}/`)) {
      fail('bad_route', label, `route must start with /engines/${mod.id}/`);
    }
    if (typeof mod.tool !== 'string' || !mod.tool.startsWith(`${String(mod.id).replaceAll('-', '_')}__`)) {
      fail('bad_tool', label, 'tool must be namespaced as <module_id>__<method>');
    }
    if (!isObject(mod.input)) fail('bad_input', label, 'input must be an object schema');
    if (!Array.isArray(mod.output) || mod.output.length === 0 || mod.output.some((v) => typeof v !== 'string' || !v)) {
      fail('bad_output', label, 'output must be a non-empty string array');
    } else if (new Set(mod.output).size !== mod.output.length) {
      fail('duplicate_output', label, 'output fields must be unique');
    }
    if (!Number.isInteger(mod.timeout_ms) || mod.timeout_ms < policy.min_timeout_ms || mod.timeout_ms > policy.max_timeout_ms) {
      fail('bad_timeout', label, `timeout_ms must be ${policy.min_timeout_ms}..${policy.max_timeout_ms}`);
    }
    if (!Number.isInteger(mod.retry) || mod.retry < 0 || mod.retry > policy.max_retry) {
      fail('bad_retry', label, `retry must be 0..${policy.max_retry}`);
    }

    for (const field of ['id', 'route', 'tool', 'entry']) {
      const value = mod[field];
      if (typeof value !== 'string') continue;
      if (seen[field].has(value)) fail(`duplicate_${field}`, label, `${field} already used by ${seen[field].get(value)}: ${value}`);
      else seen[field].set(value, label);
    }

    // Permission gate.
    if (!Array.isArray(mod.roles) || mod.roles.length === 0) {
      fail('bad_roles', label, 'roles must be a non-empty array');
    } else {
      if (new Set(mod.roles).size !== mod.roles.length) fail('duplicate_role', label, 'roles must be unique');
      for (const role of mod.roles) if (!policy.roles.includes(role)) fail('unknown_role', label, `unknown role: ${role}`);
      if (!mod.roles.includes('admin')) fail('admin_missing', label, 'admin superset rule: every module must include admin');
      if (mod.roles.includes('public') && isObject(mod.cost) && mod.cost.d1_writes > 0) {
        fail('public_write_forbidden', label, 'public modules must be read-only (d1_writes=0)');
      }
    }

    // Handler gate: import is refused before routing if code is absent.
    if (typeof mod.entry === 'string' && !handlerNames.has(mod.entry)) {
      fail('missing_handler', label, `handler not registered: ${mod.entry}`);
    }
    if (mod.kind === 'workflow') {
      if (!Array.isArray(mod.nodes) || mod.nodes.length === 0) {
        fail('missing_nodes', label, 'workflow modules require non-empty nodes');
      } else {
        if (new Set(mod.nodes).size !== mod.nodes.length) fail('duplicate_node', label, 'workflow nodes must be unique');
        for (const node of mod.nodes) {
          if (typeof node !== 'string' || !ENTRY_RE.test(node)) fail('bad_node', label, `bad workflow node: ${node}`);
          else if (!handlerNames.has(node)) fail('missing_node_handler', label, `workflow node handler not registered: ${node}`);
        }
      }
    } else if (Array.isArray(mod.nodes) && mod.nodes.length > 0) {
      fail('nodes_on_non_workflow', label, 'only workflow modules may declare nodes');
    }

    // Cost / model-hop / D1 budget gate.
    if (!isObject(mod.cost)) {
      fail('bad_cost', label, 'cost must be an object');
      projectedKnown = false;
    } else {
      for (const key of COST_KEYS) {
        if (!isNonNegInt(mod.cost[key])) fail(`bad_cost_${key}`, label, `cost.${key} must be a non-negative integer`);
      }
      for (const key of Object.keys(mod.cost)) {
        if (!COST_KEYS.includes(key)) warn('unknown_cost_key', label, `unknown cost key ignored by router: ${key}`);
      }
      if (isNonNegInt(mod.cost.model_hops) && mod.cost.model_hops > policy.max_model_hops) {
        fail('model_hops_exceeded', label, `model_hops ${mod.cost.model_hops} > ${policy.max_model_hops}`);
      }
      if (isNonNegInt(mod.cost.d1_reads) && mod.cost.d1_reads > policy.max_d1_reads_per_call) {
        fail('d1_reads_per_call_exceeded', label, `d1_reads/call ${mod.cost.d1_reads} > ${policy.max_d1_reads_per_call}`);
      }
      if (isNonNegInt(mod.cost.d1_writes) && mod.cost.d1_writes > policy.max_d1_writes_per_call) {
        fail('d1_writes_per_call_exceeded', label, `d1_writes/call ${mod.cost.d1_writes} > ${policy.max_d1_writes_per_call}`);
      }
      const calls = mod.expected_daily_calls;
      if (calls === undefined) {
        projectedKnown = false;
        warn('daily_calls_undeclared', label, 'expected_daily_calls absent; projected D1 day budget is incomplete');
      } else if (!isNonNegInt(calls)) {
        fail('bad_expected_daily_calls', label, 'expected_daily_calls must be a non-negative integer');
        projectedKnown = false;
      } else if (isNonNegInt(mod.cost.d1_reads) && isNonNegInt(mod.cost.d1_writes)) {
        projectedReads += mod.cost.d1_reads * calls;
        projectedWrites += mod.cost.d1_writes * calls;
      }
    }

    // Dangerous-action gate: reserved actions never auto-import as runnable.
    const hits = dangerousHits(mod, policy);
    if (hits.length > 0) {
      const approved = mod.approval === 'reserved' && mod.execution_mode === 'manual_approval';
      const exposed = Array.isArray(mod.roles) && mod.roles.some((r) => ['public', 'user', 'developer', 'vendor'].includes(r));
      if (!approved) fail('dangerous_action_unapproved', label, `dangerous surface requires approval=reserved + execution_mode=manual_approval: ${hits.join(',')}`);
      if (exposed) fail('dangerous_action_exposed', label, `dangerous surface must not expose public/user/developer/vendor roles: ${hits.join(',')}`);
    }
    if (mod.approval !== undefined && !['none', 'team', 'reserved'].includes(mod.approval)) {
      fail('bad_approval', label, 'approval must be none/team/reserved');
    }
    if (mod.execution_mode !== undefined && !['auto', 'manual_approval'].includes(mod.execution_mode)) {
      fail('bad_execution_mode', label, 'execution_mode must be auto/manual_approval');
    }
  });

  if (projectedWrites > policy.max_d1_writes_per_day) {
    fail('d1_write_day_budget_exceeded', null, `projected d1 writes/day ${projectedWrites} > ${policy.max_d1_writes_per_day}`);
  } else if (projectedWrites > policy.warn_d1_writes_per_day) {
    warn('d1_write_day_budget_warning', null, `projected d1 writes/day ${projectedWrites} > ${policy.warn_d1_writes_per_day}`);
  }
  if (projectedReads > policy.max_d1_reads_per_day) {
    fail('d1_read_day_budget_exceeded', null, `projected d1 reads/day ${projectedReads} > ${policy.max_d1_reads_per_day}`);
  } else if (projectedReads > policy.warn_d1_reads_per_day) {
    warn('d1_read_day_budget_warning', null, `projected d1 reads/day ${projectedReads} > ${policy.warn_d1_reads_per_day}`);
  }

  return finish(manifest, errors, warnings, policy, {
    projected_d1_reads_per_day: projectedReads,
    projected_d1_writes_per_day: projectedWrites,
    projected_budget_complete: projectedKnown,
  });
}

function finish(manifest, errors, warnings, policy, extra = {}) {
  const modules = isObject(manifest) && Array.isArray(manifest.modules) ? manifest.modules : [];
  return {
    ok: errors.length === 0,
    verdict: errors.length === 0 ? (warnings.length === 0 ? 'pass' : 'pass_with_warnings') : 'reject',
    modules: modules.length,
    errors,
    warnings,
    stats: {
      routes: new Set(modules.map((m) => m?.route).filter(Boolean)).size,
      tools: new Set(modules.map((m) => m?.tool).filter(Boolean)).size,
      max_model_hops: Math.max(0, ...modules.map((m) => (isNonNegInt(m?.cost?.model_hops) ? m.cost.model_hops : 0))),
      d1_reads_per_call_total: modules.reduce((sum, m) => sum + (isNonNegInt(m?.cost?.d1_reads) ? m.cost.d1_reads : 0), 0),
      d1_writes_per_call_total: modules.reduce((sum, m) => sum + (isNonNegInt(m?.cost?.d1_writes) ? m.cost.d1_writes : 0), 0),
      ...extra,
    },
    policy: {
      max_model_hops: policy.max_model_hops,
      max_d1_reads_per_call: policy.max_d1_reads_per_call,
      max_d1_writes_per_call: policy.max_d1_writes_per_call,
      max_d1_writes_per_day: policy.max_d1_writes_per_day,
      max_d1_reads_per_day: policy.max_d1_reads_per_day,
    },
  };
}

export function assertImportable(manifest, handlers, policyOverrides) {
  const result = validateEngineManifest(manifest, handlers, policyOverrides);
  if (!result.ok) {
    const codes = result.errors.map((e) => `${e.code}${e.module ? `:${e.module}` : ''}`).join(',');
    throw new Error(`engine_import_rejected:${codes}`);
  }
  return result;
}
