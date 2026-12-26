// 意义引擎第一百门 Dog API 犬种目录草案核（CMD254·liudi-real-s2e4-1225）
// 侦察真抓:dogapi.dog 官方 v2 breeds API(无 key),page[size]=3 清单;
// meta.pagination.records 283 为犬种清单口径,样本为清单前三条,非全部
// 犬种明细。犬种目录域,与 PokéAPI 游戏物种、TVmaze 电视剧检索、
// Canada 开放数据集不同域。样本只收 id/name/lifeMin/lifeMax/
// hypoallergenic,不收 description/weight/relationships/links;许可
// 未核、商用不假设,送判/八维/真读恒 pending,不绕、不取钥匙。
// 候选留痕:REST Countries v3.1 已弃用(301 后 success=false)、
// Open Brewery DB 探针 HTTP403,均未绕。
export interface DogapiBreedEntry {
  id: string; name: string; lifeMin: number; lifeMax: number; hypoallergenic: boolean;
}
export interface DogapiBreedsCatalogDraft {
  source: 'dogapi-breeds'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: DogapiBreedEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const DOGAPI_BREEDS_ENDPOINT = 'https://dogapi.dog/api/v2/breeds?page%5Bsize%5D=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`dogapi-breeds ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseDogapiBreeds(jsonText: string, limit = 3): { total: number; entries: DogapiBreedEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('dogapi-breeds json invalid'); }
  const r = rec(root, 'root');
  const meta = rec(r.meta, 'meta');
  const pagination = rec(meta.pagination, 'pagination');
  if (!Number.isInteger(pagination.records) || (pagination.records as number) <= 0) throw new Error('dogapi-breeds records invalid');
  if (!Array.isArray(r.data) || r.data.length === 0) throw new Error('dogapi-breeds data missing');
  const entries: DogapiBreedEntry[] = [];
  for (const raw of r.data) {
    const s = rec(raw, 'breed');
    if (typeof s.id !== 'string' || !UUID_RE.test(s.id)) throw new Error('dogapi-breeds id invalid');
    const a = rec(s.attributes, 'attributes');
    if (typeof a.name !== 'string' || a.name.length === 0) throw new Error('dogapi-breeds name invalid');
    const life = rec(a.life, 'life');
    if (!Number.isInteger(life.min) || !Number.isInteger(life.max) || (life.min as number) <= 0 || (life.max as number) < (life.min as number)) throw new Error('dogapi-breeds life invalid');
    if (typeof a.hypoallergenic !== 'boolean') throw new Error('dogapi-breeds hypoallergenic invalid');
    if (entries.length < limit) entries.push({ id: s.id, name: a.name, lifeMin: life.min as number, lifeMax: life.max as number, hypoallergenic: a.hypoallergenic });
  }
  return { total: pagination.records as number, entries };
}
export function verifyDogapiBreedsCatalogDraft(d: DogapiBreedsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'dogapi-breeds') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== DOGAPI_BREEDS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('breed list')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!UUID_RE.test(e.id)) errors.push(`id:${e.id}`);
    if (!e.name) errors.push(`name:${e.id}`);
    if (!Number.isInteger(e.lifeMin) || !Number.isInteger(e.lifeMax) || e.lifeMin <= 0 || e.lifeMax < e.lifeMin) errors.push(`life:${e.id}`);
    if (typeof e.hypoallergenic !== 'boolean') errors.push(`hypoallergenic:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
