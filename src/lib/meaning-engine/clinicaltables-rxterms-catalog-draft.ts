// 意义引擎第一百六十六门 NLM Clinical Tables RxTerms
// 药名搜索草案核(CMD254·liudi-real-s3k24-1225)
// 侦察真抓:NLM Clinical Tables 官方 API(无 key),
// rxterms/v3/search?terms=aspirin&maxList=3;接口明示
// total=15,明标 terms=aspirin 查询口径、非 RxTerms
// 全集,样本前三非全部明细。临床药名目录域,与既有
// DailyMed SPLs/openFDA/PubChem/ChEMBL 不同源,避重复
// 门 96/138/139/143/145。样本只收 name,不收代码/
// 剂型明细/处方信息;许可未核、商用不假设,送判/
// 八维/真读恒 pending。候选 OpenAlex 503 搜索暂停、
// OpenBreweryDB 403 拦截、FBI Wanted 200 但属通缉
// 个人数据不收,均未绕、如实留痕。
export interface ClinicalTablesRxTermsEntry {
  name: string;
}
export interface ClinicalTablesRxTermsCatalogDraft {
  source: 'clinicaltables-rxterms'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: ClinicalTablesRxTermsEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const CLINICALTABLES_RXTERMS_ENDPOINT = 'https://clinicaltables.nlm.nih.gov/api/rxterms/v3/search?terms=aspirin&maxList=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseClinicalTablesRxTerms(jsonText: string, limit = 3): { total: number | null; entries: ClinicalTablesRxTermsEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('clinicaltables-rxterms json invalid'); }
  if (!Array.isArray(root) || root.length < 2) throw new Error('clinicaltables-rxterms root invalid');
  const total = root[0];
  if (typeof total !== 'number' || !Number.isFinite(total) || total < 0) throw new Error('clinicaltables-rxterms total invalid');
  const names = root[1];
  if (!Array.isArray(names) || names.length === 0) throw new Error('clinicaltables-rxterms names empty');
  const entries: ClinicalTablesRxTermsEntry[] = [];
  for (const item of names) {
    if (typeof item !== 'string' || item.length === 0) throw new Error('clinicaltables-rxterms name invalid');
    if (entries.length < limit) entries.push({ name: item });
  }
  return { total, entries };
}
export function verifyClinicalTablesRxTermsCatalogDraft(d: ClinicalTablesRxTermsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'clinicaltables-rxterms') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== CLINICALTABLES_RXTERMS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== 15) errors.push('totalResults');
  if (!d.totalResultsScope.includes('aspirin')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const names = new Set(d.entries.map((e) => e.name));
  if (names.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.name) errors.push(`field:${e.name}`);
    if ('code' in e || 'strength' in e || 'prescription' in e) errors.push(`extra-detail:${e.name}`);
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
