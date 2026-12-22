import { createHash } from 'node:crypto';

const KINDS = new Set(['builtin', 'mcp_adapter', 'workflow']);
const sha = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

export class EngineModuleRouter {
  constructor(manifest, handlers) {
    if (!manifest || manifest.version !== 1 || !Array.isArray(manifest.modules)) throw new Error('invalid_manifest');
    this.modules = new Map();
    this.routes = new Map();
    this.tools = new Map();
    this.handlers = handlers;
    this.ledger = [];
    for (const mod of manifest.modules) this.register(mod);
  }

  register(mod) {
    for (const key of ['id', 'version', 'kind', 'entry', 'route', 'tool', 'roles', 'input', 'output', 'timeout_ms', 'retry', 'cost']) {
      if (!(key in mod)) throw new Error(`missing_${key}:${mod.id || 'unknown'}`);
    }
    if (!KINDS.has(mod.kind)) throw new Error(`bad_kind:${mod.id}`);
    if (this.modules.has(mod.id) || this.routes.has(mod.route) || this.tools.has(mod.tool)) throw new Error(`duplicate:${mod.id}`);
    if (!this.handlers[mod.entry]) throw new Error(`missing_handler:${mod.entry}`);
    if (mod.kind === 'workflow') {
      if (!Array.isArray(mod.nodes) || mod.nodes.length === 0) throw new Error(`missing_nodes:${mod.id}`);
      for (const node of mod.nodes) if (!this.handlers[node]) throw new Error(`missing_node_handler:${node}`);
    }
    this.modules.set(mod.id, mod);
    this.routes.set(mod.route, mod);
    this.tools.set(mod.tool, mod);
  }

  toolsList(role = 'public') {
    return [...this.modules.values()]
      .filter((mod) => mod.roles.includes(role))
      .map((mod) => ({ name: mod.tool, module: mod.id, kind: mod.kind, route: mod.route, input: mod.input, output: mod.output }));
  }

  async callByRoute(route, input = {}, ctx = {}) {
    const mod = this.routes.get(route);
    if (!mod) return this.record(null, route, input, ctx, { ok: false, error: 'module_not_found' });
    return this.callModule(mod, input, ctx);
  }

  async callByTool(tool, input = {}, ctx = {}) {
    const mod = this.tools.get(tool);
    if (!mod) return this.record(null, tool, input, ctx, { ok: false, error: 'tool_not_found' });
    return this.callModule(mod, input, ctx);
  }

  async callModule(mod, input, ctx) {
    const role = ctx.role || 'public';
    if (!mod.roles.includes(role)) return this.record(mod, mod.route, input, ctx, { ok: false, error: 'permission_denied' });
    const started = Date.now();
    try {
      let result;
      if (mod.kind === 'workflow') {
        let state = { ...input };
        const trace = [];
        for (const node of mod.nodes) {
          state = await this.handlers[node](state, ctx);
          trace.push(node);
        }
        result = { ok: true, ...state, trace };
      } else {
        result = { ok: true, ...(await this.handlers[mod.entry](input, ctx)) };
      }
      return this.record(mod, mod.route, input, ctx, result, Date.now() - started);
    } catch (error) {
      return this.record(mod, mod.route, input, ctx, { ok: false, error: String(error.message || error) }, Date.now() - started);
    }
  }

  record(mod, route, input, ctx, result, durationMs = 0) {
    const prev = this.ledger.at(-1)?.hash || 'GENESIS';
    const entry = {
      seq: this.ledger.length + 1,
      module: mod?.id || null,
      kind: mod?.kind || null,
      route,
      role: ctx.role || 'public',
      input_hash: sha(input),
      output_hash: sha(result),
      ok: result.ok === true,
      error: result.error || null,
      duration_ms: durationMs,
      cost: mod?.cost || null,
      prev,
    };
    entry.hash = sha(entry);
    this.ledger.push(entry);
    return { ...result, execution: { seq: entry.seq, hash: entry.hash, module: entry.module, kind: entry.kind } };
  }

  verifyLedger() {
    let prev = 'GENESIS';
    for (const entry of this.ledger) {
      if (entry.prev !== prev) return false;
      const { hash, ...unsigned } = entry;
      if (sha(unsigned) !== hash) return false;
      prev = hash;
    }
    return true;
  }

  cockpitNodes(role = 'admin') {
    return this.toolsList(role).map((tool) => {
      const mod = this.modules.get(tool.module);
      const runs = this.ledger.filter((entry) => entry.module === mod.id);
      return { id: mod.id, kind: mod.kind, route: mod.route, tool: mod.tool, roles: mod.roles, runs: runs.length, last_ok: runs.at(-1)?.ok ?? null, nodes: mod.nodes || [] };
    });
  }
}
