import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = '/home/hatch/workspace/repos/second-brain/docs/skeleton';
const dirs = readdirSync(root).filter((d) => d.endsWith('-skeleton')).sort();
const drafts = dirs.map((dir) => {
  const card = JSON.parse(readFileSync(join(root, dir, 'interface-card.json'), 'utf8'));
  const id = dir.replace(/-skeleton$/, '');
  return {
    id,
    version: '0.1.0-draft',
    kind: 'TBD',
    runtime_tier: 'TBD',
    entry: `${id}.run`,
    route: `/engines/${id}/run`,
    tool: `${id}__run`,
    roles: ['admin'],
    title: card.title,
    blueprint_line: card.blueprint_line,
    inputs_from_card: card.inputs,
    outputs_from_card: card.outputs,
    fields_from_card: card.fields,
    errors_from_card: card.errors,
    acceptance_from_card: card.acceptance,
    gaps: ['kind', 'runtime_tier', 'roles', 'input_schema', 'output_schema', 'timeout_ms', 'retry', 'cost', 'capabilities', 'secrets_refs', 'health', 'handler_or_upstream'],
  };
});
writeFileSync(new URL('./modules-20-draft.json', import.meta.url), JSON.stringify({ version: 1, status: 'draft_not_importable', count: drafts.length, modules: drafts }, null, 2));
console.log(JSON.stringify({ cards: dirs.length, drafts: drafts.length, status: 'draft_not_importable', gaps_per_module: drafts[0].gaps.length }));
