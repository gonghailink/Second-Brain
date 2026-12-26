// 意义引擎第一百九十六门 SampleAPIs 咖啡目录
// 草案核(CMD254·liudi-real-s2m59-1225)
// 侦察真抓:SampleAPIs 官方 API(无 key),
// coffee/hot 裸数组 JSON;接口未给总数字段,
// totalResults=null 不垫数,本次实查返回
// 20 条,样本前三非全部明细。咖啡目录域,
// 与既有 fruityvice-fruits、themealdb-search、
// thecocktaildb-search 等不同源,已查实盘
// 190 件草案避重,避重复门
// 96/138/139/143/145/172。候选 OpenAlex
// 429、Semantic Scholar 429、Quotable 空回复、
// Official Joke 503 均未绕行;Disney 已被
// 并行第一百九十五门取用故避开。样本只收
// id/title,不收 description/ingredients/image
// 明细;许可未核、商用不假设,送判/八维/真读
// 恒 pending。
export interface SampleapisCoffeeEntry {
  id: number; title: string;
}
export interface SampleapisCoffeeCatalogDraft {
  source: 'sampleapis-coffee'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: SampleapisCoffeeEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const SAMPLEAPIS_COFFEE_ENDPOINT = 'https://api.sampleapis.com/coffee/hot';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseSampleapisCoffee(payload: unknown, limit = 3): { total: number | null; entries: SampleapisCoffeeEntry[] } {
  if (!Array.isArray(payload) || payload.length === 0) throw new Error('sampleapis-coffee entries empty');
  const entries: SampleapisCoffeeEntry[] = [];
  for (const item of payload) {
    const e = item as Record<string, unknown>;
    if (typeof e.id !== 'number' || !Number.isInteger(e.id) || e.id <= 0 || typeof e.title !== 'string' || !e.title) {
      throw new Error('sampleapis-coffee field invalid');
    }
    if (entries.length < limit) entries.push({ id: e.id, title: e.title });
  }
  if (entries.length === 0) throw new Error('sampleapis-coffee entries empty');
  return { total: null, entries };
}
export function verifySampleapisCoffeeCatalogDraft(d: SampleapisCoffeeCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'sampleapis-coffee') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== SAMPLEAPIS_COFFEE_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('bare-array')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => e.id));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!Number.isInteger(e.id) || e.id <= 0 || !e.title) errors.push(`field:${e.id}`);
    if ('description' in e || 'ingredients' in e || 'image' in e) errors.push(`extra-detail:${e.id}`);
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
