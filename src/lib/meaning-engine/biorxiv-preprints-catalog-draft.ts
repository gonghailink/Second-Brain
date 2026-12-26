// 意义引擎第一百二十六门 bioRxiv 预印本目录草案核
// (CMD254·liudi-real-s1i7-1225)
// 侦察真抓:bioRxiv 官方 API(无 key),/details/biorxiv/
// 2026-12-20/2026-12-24/0;totalResults=1016 为 messages.total
// 口径(该区间全部版本计数,count_new_papers=658,样本为
// collection 前三条,非全部预印本明细已明标)。
// 生命科学预印本域,与 arXiv 预印本、EuropePMC/PubMed 文献
// 检索、HAL 仓储不同域。样本只收 doi/title/date/category/
// version/licenseCode,不收 authors/abstract/corresponding
// 作者与机构等个人明细;逐篇许可码不一(cc_by/cc_by_nc/cc_no),
// 整体许可未核、商用不假设,送判/八维/真读恒 pending,
// 不绕、不取钥匙。
// 候选留痕:GDELT HTTP429 限流未选不绕、Openverse HTTP429
// 限流未选不绕、Digitraffic HTTP406 须 gzip 未选、IMF
// DataMapper HTTP403 未选不绕,均未绕。
export interface BiorxivPreprintEntry {
  doi: string; title: string; date: string; category: string;
  version: number; licenseCode: string;
}
export interface BiorxivPreprintsCatalogDraft {
  source: 'biorxiv-preprints'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: BiorxivPreprintEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const BIORXIV_PREPRINTS_ENDPOINT = 'https://api.biorxiv.org/details/biorxiv/2026-12-20/2026-12-24/0';
const SHA256_RE = /^[0-9a-f]{64}$/;
const DOI_RE = /^10\.\d{4,9}\/\S+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`biorxiv-preprints ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`biorxiv-preprints ${w} invalid`);
  return v;
}
export function parseBiorxivPreprints(jsonText: string, limit = 3): { total: number; entries: BiorxivPreprintEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('biorxiv-preprints json invalid'); }
  const r = rec(root, 'root');
  if (!Array.isArray(r.messages) || r.messages.length === 0) throw new Error('biorxiv-preprints messages missing');
  const msg = rec(r.messages[0], 'message');
  const total = Number(msg.total);
  if (!Number.isInteger(total) || total <= 0) throw new Error('biorxiv-preprints total invalid');
  if (!Array.isArray(r.collection) || r.collection.length === 0) throw new Error('biorxiv-preprints collection missing');
  const entries: BiorxivPreprintEntry[] = [];
  for (const raw of r.collection) {
    const e = rec(raw, 'entry');
    const doi = str(e.doi, 'doi');
    if (!DOI_RE.test(doi)) throw new Error('biorxiv-preprints doi invalid');
    const date = str(e.date, 'date');
    if (!DATE_RE.test(date)) throw new Error('biorxiv-preprints date invalid');
    const version = Number(e.version);
    if (!Number.isInteger(version) || version <= 0) throw new Error('biorxiv-preprints version invalid');
    if (entries.length < limit) entries.push({
      doi,
      title: str(e.title, 'title'),
      date,
      category: str(e.category, 'category'),
      version,
      licenseCode: str(e.license, 'license'),
    });
  }
  return { total, entries };
}
export function verifyBiorxivPreprintsCatalogDraft(d: BiorxivPreprintsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'biorxiv-preprints') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== BIORXIV_PREPRINTS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('messages.total')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.doi));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!DOI_RE.test(e.doi)) errors.push(`doi:${e.doi}`);
    if (!e.title) errors.push(`title:${e.doi}`);
    if (!DATE_RE.test(e.date)) errors.push(`date:${e.doi}`);
    if (!e.category) errors.push(`category:${e.doi}`);
    if (!Number.isInteger(e.version) || e.version <= 0) errors.push(`version:${e.doi}`);
    if (!e.licenseCode) errors.push(`licenseCode:${e.doi}`);
    if ('authors' in e || 'abstract' in e || 'corresponding_author' in e || 'author_corresponding_institution' in e) errors.push(`extra-author:${e.doi}`);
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
