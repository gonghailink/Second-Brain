// 意义引擎第一百六十四门 NSF 科研资助目录草案核
// (CMD254·liudi-real-s6k25-1225)
// 侦察真抓:NSF 官方 Awards API(无 key),keyword=
// quantum rpp=3;接口 metadata totalCount=10000 明标
// keyword=quantum 查询口径(疑似封顶值,不冒充全集),
// 样本前三条非全部明细。科研资助目录域,与既有
// USAspending/临床试验/目录卡不同源,避重复门
// 96/138/139/143/145。样本只收 id/title/awardeeName/
// fundsObligatedAmt/startDate/expDate,不收 abstractText/
// piEmail/电话/地址;许可未核、商用不假设,送判/八维/
// 真读恒 pending。候选 Jikan 超时、REST Countries 301、
// Quotable 空回复、OpenChargeMap 403 须 key、data.gov
// CKAN 404、Semantic Scholar 429、NASA DKAN 404,
// 均未绕、如实留痕。
export interface NsfAwardEntry {
  id: string; title: string; awardeeName: string;
  fundsObligatedAmt: number; startDate: string; expDate: string;
}
export interface NsfAwardsCatalogDraft {
  source: 'nsf-awards'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: NsfAwardEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const NSF_AWARDS_ENDPOINT = 'https://api.nsf.gov/services/v1/awards.json?keyword=quantum&rpp=3&printFields=id,title,fundsObligatedAmt,startDate,expDate,awardeeName';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`nsf-awards ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`nsf-awards ${w} invalid`);
  return v;
}
export function parseNsfAwards(jsonText: string, limit = 3): { total: number | null; entries: NsfAwardEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('nsf-awards json invalid'); }
  const r = rec(rec(root, 'root').response, 'response');
  if (!Array.isArray(r.award) || r.award.length === 0) throw new Error('nsf-awards award empty');
  const meta = rec(r.metadata, 'metadata');
  const total = typeof meta.totalCount === 'number' ? meta.totalCount : null;
  const entries: NsfAwardEntry[] = [];
  for (const item of r.award) {
    const e = rec(item, 'award');
    const amt = Number(str(e.fundsObligatedAmt, 'fundsObligatedAmt'));
    if (!Number.isFinite(amt)) throw new Error('nsf-awards fundsObligatedAmt invalid');
    if (entries.length < limit) entries.push({
      id: str(e.id, 'id'),
      title: str(e.title, 'title'),
      awardeeName: str(e.awardeeName, 'awardeeName'),
      fundsObligatedAmt: amt,
      startDate: str(e.startDate, 'startDate'),
      expDate: str(e.expDate, 'expDate'),
    });
  }
  return { total, entries };
}
export function verifyNsfAwardsCatalogDraft(d: NsfAwardsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'nsf-awards') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== NSF_AWARDS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== 10000) errors.push('totalResults');
  if (!d.totalResultsScope.includes('10000')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.id || !e.title || !e.awardeeName || !Number.isFinite(e.fundsObligatedAmt) || !e.startDate || !e.expDate) errors.push(`field:${e.id}`);
    if ('abstractText' in e || 'piEmail' in e || 'awardeePhone' in e || 'awardeeAddress' in e) errors.push(`extra-detail:${e.id}`);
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
