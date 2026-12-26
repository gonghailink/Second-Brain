// 意义引擎第二百零六门 NCBI EInfo 数据库目录
// 草案核(CMD254·liudi-real-s6k80-1225)
// 侦察真抓:NCBI E-utilities(无 key)
// einfo.fcgi?retmode=json
// 接口未给总数字段,totalResults=null 不垫数;
// 实查 dblist 数组长 38 为抓取口径,
// 样本前三非全部明细。数据库目录域,
// 与既有 pubmed-esearch、europepmc-search、
// crossref-works 等不同源,
// 已查实盘 200 件草案避重,
// 避重复门 96/138/139/143/145/172。
// 样本只收 name,不收 dbinfo 明细;
// 许可未核、商用不假设,
// 送判/八维/真读恒 pending。
export interface NcbiEinfoEntry {
  name: string;
}
export interface NcbiEinfoCatalogDraft {
  source: 'ncbi-einfo'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: NcbiEinfoEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const NCBI_EINFO_ENDPOINT = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/einfo.fcgi?retmode=json';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseNcbiEinfo(payload: unknown, limit = 3): { total: number | null; entries: NcbiEinfoEntry[] } {
  const root = payload as Record<string, unknown> | null;
  const result = root?.einforesult as Record<string, unknown> | undefined;
  const dblist = result?.dblist;
  if (!Array.isArray(dblist) || dblist.length === 0) throw new Error('ncbi-einfo entries empty');
  const entries: NcbiEinfoEntry[] = [];
  for (const item of dblist) {
    if (typeof item !== 'string' || !item) throw new Error('ncbi-einfo field invalid');
    if (entries.length < limit) entries.push({ name: item });
    else break;
  }
  if (entries.length === 0) throw new Error('ncbi-einfo entries empty');
  return { total: null, entries };
}
export function verifyNcbiEinfoCatalogDraft(d: NcbiEinfoCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'ncbi-einfo') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== NCBI_EINFO_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('dblist')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => e.name));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.name) errors.push(`field:${e.name}`);
    if ('dbinfo' in e) errors.push(`extra-detail:${e.name}`);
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
