import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const d=JSON.parse(readFileSync(new URL('./modules-20-adjudicated.json',import.meta.url),'utf8'));
assert.equal(d.count,20); assert.equal(new Set(d.modules.map(m=>m.id)).size,20);
assert.equal(d.tier_counts.A_bus,17); assert.equal(d.tier_counts.B_isolated_execution,3);
for(const m of d.modules){
  assert.ok(m.roles_draft.includes('admin'),m.id);
  assert.ok(m.capabilities_draft.length>0 && !m.capabilities_draft.includes('*'),m.id);
  assert.ok(m.health.entry && m.health.degraded_mode,m.id);
  assert.ok(m.pending_ruling && m.basis,m.id);
  assert.equal(m.status,'draft_adjudicated_not_importable');
  if(!['health','semantic-column','junshi'].includes(m.id)) assert.equal(m.cost_draft.d1_reads,null,m.id);
}
assert.equal(d.modules.filter(m=>m.evidence.ui_backend.startsWith('injected')).length,12);
console.log(JSON.stringify({pass:true,modules:20,A_bus:17,B:3,ui_injected:12,cost_measured:3,cost_pending:17}));
