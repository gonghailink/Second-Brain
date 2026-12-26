// 意义引擎第二百一十门 FIRST EPSS 目录
// 草案核(CMD254·liudi-real-s1m77-1225)
// 侦察真抓:FIRST 官方 API(无 key)
// data/v1/epss?limit=3
// 接口 total=434025 为 EPSS 评分记录
// 总数口径,limit=3 是查询量,
// 样本前三非全部明细。漏洞利用概率
// 评分域,与既有 nvd-cve、cisa-kev
// 等不同源,已查实盘 204 件草案避重,
// 避重复门 96/138/139/143/145/172。
// 样本只收 cve,不收 epss/percentile
// 评分明细;许可未核、商用不假设,
// 送判/八维/真读恒 pending。
export interface FirstEpssEntry {
  cve: string;
}
export interface FirstEpssCatalogDraft {
  source: 'first-epss'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: FirstEpssEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const FIRST_EPSS_ENDPOINT = 'https://api.first.org/data/v1/epss?limit=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
const CVE_RE = /^CVE-\d{4}-\d{4,}$/;
export function parseFirstEpss(payload: unknown, limit = 3): { total: number | null; entries: FirstEpssEntry[] } {
  const p = payload as Record<string, unknown> | null;
  const data = p?.data;
  if (!Array.isArray(data) || data.length === 0) throw new Error('first-epss entries empty');
  const total = typeof p?.total === 'number' ? p.total : null;
  const entries: FirstEpssEntry[] = [];
  for (const item of data) {
    const e = item as Record<string, unknown> | null;
    if (!e || typeof e.cve !== 'string' || !CVE_RE.test(e.cve)) throw new Error('first-epss field invalid');
    if (entries.length < limit) entries.push({ cve: e.cve });
    else break;
  }
  if (entries.length === 0) throw new Error('first-epss entries empty');
  return { total, entries };
}
export function verifyFirstEpssCatalogDraft(d: FirstEpssCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'first-epss') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== FIRST_EPSS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== 434025) errors.push('totalResults');
  if (!d.totalResultsScope.includes('total')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => e.cve));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!CVE_RE.test(e.cve)) errors.push(`field:${e.cve}`);
    if ('epss' in e || 'percentile' in e) errors.push(`extra-detail:${e.cve}`);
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
