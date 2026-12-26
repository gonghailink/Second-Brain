// 意义引擎第十二门 ClinicalTrials.gov 目录草案核（CMD254·liudi-real-s2q-1225）
// 侦察真抓:ClinicalTrials.gov 官方 API v2(clinicaltrials.gov,美国国立医学图书馆 NLM/NIH,无 key),
// studies 按 LastUpdatePostDate 降序取 3 条,countTotal=true 返回 totalCount=617293(全库登记总数)。
// 临床试验域,与前十一门(论文/书目/生物医学文献/世界银行/USGS/SEC/财政部/GBIF/PubChem/FEMA/Eurostat)不同域。
// 许可未核,商用不假设;本文件只做真样本解析+草案卡校验,不冒充送判/八维/真读;三者恒 pending。
export interface ClinicalTrialEntry {
  nctId: string; briefTitle: string; overallStatus: string;
  studyType: string; phases: string[]; startDate: string;
  lastUpdatePostDate: string; leadSponsor: string;
}
export interface ClinicalTrialsCatalogDraft {
  source: 'clinicaltrials-gov-studies'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number;
  entries: ClinicalTrialEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const CLINICALTRIALS_ENDPOINT = 'https://clinicaltrials.gov/api/v2/studies';
const SHA256_RE = /^[0-9a-f]{64}$/;
const NCT_RE = /^NCT\d{8}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const STATUSES = new Set([
  'ACTIVE_NOT_RECRUITING', 'COMPLETED', 'ENROLLING_BY_INVITATION', 'NOT_YET_RECRUITING',
  'RECRUITING', 'SUSPENDED', 'TERMINATED', 'WITHDRAWN', 'AVAILABLE', 'NO_LONGER_AVAILABLE',
  'TEMPORARILY_NOT_AVAILABLE', 'APPROVED_FOR_MARKETING', 'WITHHELD', 'UNKNOWN',
]);
const STUDY_TYPES = new Set(['EXPANDED_ACCESS', 'INTERVENTIONAL', 'OBSERVATIONAL']);
const PHASES = new Set(['NA', 'EARLY_PHASE1', 'PHASE1', 'PHASE2', 'PHASE3', 'PHASE4']);
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error(`clinicaltrials ${w} not object`);
  }
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`clinicaltrials ${w} missing`);
  return v.trim();
}
function dateStr(v: unknown, w: string): string {
  const s = str(v, w);
  if (!DATE_RE.test(s) || Number.isNaN(Date.parse(s))) {
    throw new Error(`clinicaltrials ${w} invalid`);
  }
  return s;
}
export function parseClinicalTrials(jsonText: string, limit = 3): ClinicalTrialEntry[] {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('clinicaltrials json invalid'); }
  const studies = rec(root, 'root').studies;
  if (!Array.isArray(studies) || studies.length === 0) {
    throw new Error('clinicaltrials studies missing');
  }
  const seen = new Set<string>();
  const entries: ClinicalTrialEntry[] = [];
  for (const raw of studies.slice(0, limit)) {
    const p = rec(rec(raw, 'studies[]').protocolSection, 'protocolSection');
    const ident = rec(p.identificationModule, 'identificationModule');
    const status = rec(p.statusModule, 'statusModule');
    const design = rec(p.designModule, 'designModule');
    const sponsor = rec(
      rec(p.sponsorCollaboratorsModule, 'sponsorCollaboratorsModule').leadSponsor, 'leadSponsor',
    );
    const nctId = str(ident.nctId, 'nctId');
    if (!NCT_RE.test(nctId)) throw new Error('clinicaltrials nctId invalid');
    if (seen.has(nctId)) throw new Error(`clinicaltrials entry duplicate: ${nctId}`);
    seen.add(nctId);
    const overallStatus = str(status.overallStatus, 'overallStatus');
    if (!STATUSES.has(overallStatus)) throw new Error('clinicaltrials overallStatus invalid');
    const studyType = str(design.studyType, 'studyType');
    if (!STUDY_TYPES.has(studyType)) throw new Error('clinicaltrials studyType invalid');
    const rawPhases = design.phases ?? [];
    if (!Array.isArray(rawPhases) || rawPhases.some((x) => typeof x !== 'string' || !PHASES.has(x))) {
      throw new Error('clinicaltrials phases invalid');
    }
    entries.push({
      nctId,
      briefTitle: str(ident.briefTitle, 'briefTitle'),
      overallStatus,
      studyType,
      phases: rawPhases as string[],
      startDate: dateStr(rec(status.startDateStruct, 'startDateStruct').date, 'startDate'),
      lastUpdatePostDate: dateStr(
        rec(status.lastUpdatePostDateStruct, 'lastUpdatePostDateStruct').date, 'lastUpdatePostDate',
      ),
      leadSponsor: str(sponsor.name, 'leadSponsor'),
    });
  }
  return entries;
}
export function verifyClinicalTrialsCatalogDraft(
  d: ClinicalTrialsCatalogDraft,
): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'clinicaltrials-gov-studies') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== CLINICALTRIALS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults < d.sampleCount) {
    errors.push('totalResults');
  }
  if (!d.totalResultsScope.includes('countTotal=true')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.nctId));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!NCT_RE.test(e.nctId)) errors.push(`nctId:${e.nctId}`);
    if (!e.briefTitle || !e.leadSponsor) errors.push(`name:${e.nctId}`);
    if (!STATUSES.has(e.overallStatus)) errors.push(`status:${e.nctId}`);
    if (!STUDY_TYPES.has(e.studyType)) errors.push(`studyType:${e.nctId}`);
    if (e.phases.some((x) => !PHASES.has(x))) errors.push(`phases:${e.nctId}`);
    if (!DATE_RE.test(e.startDate) || !DATE_RE.test(e.lastUpdatePostDate)) {
      errors.push(`date:${e.nctId}`);
    }
  }
  for (let i = 1; i < d.entries.length; i++) {
    if (d.entries[i].lastUpdatePostDate > d.entries[i - 1].lastUpdatePostDate) {
      errors.push('date-order');
    }
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') {
    errors.push('pending-state');
  }
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
