// 意义引擎第一百零九门 Nobel Prize 奖项目录草案核
// (CMD254·liudi-real-s2f7-1225)
// 侦察真抓:Nobel Prize 官方 API v2.1 nobelPrizes(无 key),limit=3;
// meta.count 688 为全部奖项口径,样本为第一页前三条,非全部奖项明细。
// 诺贝尔奖项目录域,与 Crossref/DataCite/DOAJ 学术元数据、
// V&A/Cleveland 馆藏、MLB/Jolpica 体育不同域。
// 样本只收 id/awardYear/category/dateAwarded/prizeAmount/laureateCount,
// 不收 laureate 姓名/motivation/links/prizeAmountAdjusted;
// 许可未核(meta 载 terms/license 链接,本席未核正文)、商用不假设,
// 送判/八维/真读恒 pending,不绕、不取钥匙。
// 候选留痕:Scryfall cards search 探针 HTTP404 未选、
// Dictionary API 探针 HTTP200 未选,均未绕。
export interface NobelPrizeEntry {
  id: string; awardYear: string; category: string; dateAwarded: string;
  prizeAmount: number; laureateCount: number;
}
export interface NobelPrizesCatalogDraft {
  source: 'nobel-prizes'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: NobelPrizeEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const NOBEL_PRIZES_ENDPOINT = 'https://api.nobelprize.org/2.1/nobelPrizes?limit=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`nobel-prizes ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseNobelPrizes(jsonText: string, limit = 3): { total: number; entries: NobelPrizeEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('nobel-prizes json invalid'); }
  const r = rec(root, 'root');
  const meta = rec(r.meta, 'meta');
  if (!Number.isInteger(meta.count) || (meta.count as number) <= 0) throw new Error('nobel-prizes meta.count invalid');
  if (!Array.isArray(r.nobelPrizes) || r.nobelPrizes.length === 0) throw new Error('nobel-prizes nobelPrizes missing');
  const entries: NobelPrizeEntry[] = [];
  for (const raw of r.nobelPrizes) {
    const p = rec(raw, 'prize');
    if (typeof p.awardYear !== 'string' || !/^\d{4}$/.test(p.awardYear)) throw new Error('nobel-prizes awardYear invalid');
    const cat = rec(p.category, 'category');
    if (typeof cat.en !== 'string' || cat.en.length === 0) throw new Error('nobel-prizes category.en invalid');
    if (typeof p.dateAwarded !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(p.dateAwarded)) throw new Error('nobel-prizes dateAwarded invalid');
    if (!Number.isInteger(p.prizeAmount) || (p.prizeAmount as number) <= 0) throw new Error('nobel-prizes prizeAmount invalid');
    if (!Array.isArray(p.laureates) || p.laureates.length === 0) throw new Error('nobel-prizes laureates missing');
    if (!Array.isArray(p.links) || p.links.length === 0) throw new Error('nobel-prizes links missing');
    const href = rec(p.links[0], 'link').href;
    const m = typeof href === 'string' ? /\/nobelPrize\/([a-z]{3})\/(\d{4})$/.exec(href) : null;
    if (!m || m[2] !== p.awardYear) throw new Error('nobel-prizes link href invalid');
    if (entries.length < limit) entries.push({
      id: `${m[1]}-${m[2]}`, awardYear: p.awardYear, category: cat.en,
      dateAwarded: p.dateAwarded, prizeAmount: p.prizeAmount as number,
      laureateCount: p.laureates.length,
    });
  }
  return { total: meta.count as number, entries };
}
export function verifyNobelPrizesCatalogDraft(d: NobelPrizesCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'nobel-prizes') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== NOBEL_PRIZES_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('Nobel Prize API')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!/^[a-z]{3}-\d{4}$/.test(e.id)) errors.push(`id:${e.id}`);
    if (!/^\d{4}$/.test(e.awardYear)) errors.push(`awardYear:${e.id}`);
    if (!e.category) errors.push(`category:${e.id}`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(e.dateAwarded)) errors.push(`dateAwarded:${e.id}`);
    if (!Number.isInteger(e.prizeAmount) || e.prizeAmount <= 0) errors.push(`prizeAmount:${e.id}`);
    if (!Number.isInteger(e.laureateCount) || e.laureateCount <= 0) errors.push(`laureateCount:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
