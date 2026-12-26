// 意义引擎第一百二十二门 Fruityvice 水果营养分类目录草案核
// (CMD254·liudi-real-s1i3-1225)
// 侦察真抓:Fruityvice API(无 key),/api/fruit/all 全水果清单;
// totalResults 49 为返回数组长度口径,样本为前三条,非全部明细已明标。
// 水果营养+植物分类域,与 Open Food Facts 产品、TheMealDB 食谱、
// GBIF 物种出现不同域。样本只收 id/name/family/order/genus/
// calories/sugar,不收其余营养明细;许可未核、商用不假设,
// 送判/八维/真读恒 pending,不绕、不取钥匙。
// 候选留痕:Nager.Date 探针超时未选、OpenBreweryDB HTTP403 未选不绕、
// DisneyAPI HTTP200 未选(角色域数据硬度低),均未绕。
export interface FruityviceFruit {
  id: number; name: string; family: string; order: string; genus: string;
  calories: number; sugar: number;
}
export interface FruityviceFruitsCatalogDraft {
  source: 'fruityvice-fruits'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: FruityviceFruit[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const FRUITYVICE_FRUITS_ENDPOINT = 'https://www.fruityvice.com/api/fruit/all';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`fruityvice-fruits ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`fruityvice-fruits ${w} invalid`);
  return v;
}
function num(v: unknown, w: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) throw new Error(`fruityvice-fruits ${w} invalid`);
  return v;
}
export function parseFruityviceFruits(jsonText: string, limit = 3): { total: number; entries: FruityviceFruit[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('fruityvice-fruits json invalid'); }
  if (!Array.isArray(root) || root.length === 0) throw new Error('fruityvice-fruits list missing');
  const entries: FruityviceFruit[] = [];
  for (const raw of root) {
    const e = rec(raw, 'fruit');
    const nutritions = rec(e.nutritions, 'nutritions');
    const id = e.id;
    if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0) throw new Error('fruityvice-fruits id invalid');
    if (entries.length < limit) entries.push({
      id, name: str(e.name, 'name'), family: str(e.family, 'family'),
      order: str(e.order, 'order'), genus: str(e.genus, 'genus'),
      calories: num(nutritions.calories, 'calories'), sugar: num(nutritions.sugar, 'sugar'),
    });
  }
  return { total: root.length, entries };
}
export function verifyFruityviceFruitsCatalogDraft(d: FruityviceFruitsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'fruityvice-fruits') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== FRUITYVICE_FRUITS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('Fruityvice')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!Number.isInteger(e.id) || e.id <= 0) errors.push(`id:${e.id}`);
    if (!e.name || !e.family || !e.order || !e.genus) errors.push(`taxonomy:${e.id}`);
    if (!(e.calories >= 0) || !(e.sugar >= 0)) errors.push(`nutrition:${e.id}`);
    if ('nutritions' in e || 'fat' in e || 'protein' in e) errors.push(`extra-nutrition:${e.id}`);
  }
  if (d.license !== 'unchecked' || d.commercialAssumed !== false) errors.push('license');
  if (d.delivered !== false) errors.push('delivered');
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
