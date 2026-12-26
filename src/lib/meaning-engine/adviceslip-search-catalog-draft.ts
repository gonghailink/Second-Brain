// 意义引擎第一百一十二门 AdviceSlip 建议检索目录草案核
// (CMD254·liudi-real-s6h4-1225)
// 侦察真抓:AdviceSlip advice search API(无 key),query=life;
// total_results 11 为该查询口径,样本为返回清单前三条,非全部建议明细。
// 生活建议短句目录域,与 Nobel Prize 奖项、Rick and Morty 角色、
// Scryfall 卡牌、OpenDota 英雄不同域。
// 样本只收 id/advice/date,不收其它字段;
// 许可未核、商用不假设,送判/八维/真读恒 pending,不绕、不取钥匙。
// 候选留痕:Scryfall cards search 探针 HTTP200 未选(并行第一百一十一门
// 已选 Scryfall,本席避重改选)、Datamuse words 探针 HTTP200 未选、
// CatFact breeds 探针 HTTP200 未选、TheCocktailDB 探针 HTTP200 未选,均未绕。
export interface AdviceSlipEntry {
  id: number; advice: string; date: string;
}
export interface AdviceSlipSearchCatalogDraft {
  source: 'adviceslip-search'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: AdviceSlipEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const ADVICESLIP_SEARCH_ENDPOINT = 'https://api.adviceslip.com/advice/search/life';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`adviceslip-search ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseAdviceSlipSearch(jsonText: string, limit = 3): { total: number; entries: AdviceSlipEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('adviceslip-search json invalid'); }
  const r = rec(root, 'root');
  const total = typeof r.total_results === 'string' ? Number(r.total_results) : r.total_results;
  if (!Number.isInteger(total) || (total as number) <= 0) throw new Error('adviceslip-search total_results invalid');
  if (!Array.isArray(r.slips) || r.slips.length === 0) throw new Error('adviceslip-search slips missing');
  const entries: AdviceSlipEntry[] = [];
  for (const raw of r.slips) {
    const c = rec(raw, 'slip');
    if (!Number.isInteger(c.id) || (c.id as number) <= 0) throw new Error('adviceslip-search id invalid');
    for (const k of ['advice', 'date'] as const) {
      if (typeof c[k] !== 'string' || (c[k] as string).length === 0) throw new Error(`adviceslip-search ${k} invalid`);
    }
    if (entries.length < limit) entries.push({
      id: c.id as number, advice: c.advice as string, date: c.date as string,
    });
  }
  return { total: total as number, entries };
}
export function verifyAdviceSlipSearchCatalogDraft(d: AdviceSlipSearchCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'adviceslip-search') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== ADVICESLIP_SEARCH_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('AdviceSlip')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!Number.isInteger(e.id) || e.id <= 0) errors.push(`id:${e.id}`);
    if (!e.advice) errors.push(`advice:${e.id}`);
    if (!e.date) errors.push(`date:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
