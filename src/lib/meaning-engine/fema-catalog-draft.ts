// 意义引擎第十门 FEMA 目录草案核（CMD254·liudi-real-s1p-1225）
// 侦察真抓:FEMA 官方 OpenFEMA API v2(www.fema.gov,美国联邦应急管理署,无 key),
// DisasterDeclarationsSummaries 按 declarationDate 降序取 3 条指定区域行。
// metadata.count 返回 0 与 3 行不符,不可靠,totalResults=null 不冒充;许可未核,商用不假设。
// 本文件只做真样本解析+草案卡校验,不冒充送判/八维/真读;三者恒 pending。
export interface FemaDeclarationEntry {
  id: string; disasterNumber: number; femaDeclarationString: string;
  declarationDate: string; declarationTitle: string; state: string;
  designatedArea: string; declarationType: string; incidentType: string;
}
export interface FemaCatalogDraft {
  source: 'fema-disaster-declarations'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: null;
  totalResultsScope: string; sampleCount: number;
  entries: FemaDeclarationEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const FEMA_ENDPOINT =
  'https://www.fema.gov/api/open/v2/DisasterDeclarationsSummaries?$top=3&$orderby=declarationDate%20desc&$select=id,disasterNumber,femaDeclarationString,declarationDate,declarationTitle,state,designatedArea,declarationType,incidentType';
const SHA256_RE = /^[0-9a-f]{64}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const DECL_RE = /^[A-Z]{2}-\d+-[A-Z]{2}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`fema ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`fema ${w} missing`);
  return v.trim();
}
export function parseFemaDeclarations(jsonText: string, limit = 3): FemaDeclarationEntry[] {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('fema json invalid'); }
  const rows = rec(root, 'root').DisasterDeclarationsSummaries;
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error('fema DisasterDeclarationsSummaries missing');
  }
  const seen = new Set<string>();
  const entries: FemaDeclarationEntry[] = [];
  for (const raw of rows.slice(0, limit)) {
    const x = rec(raw, 'DisasterDeclarationsSummaries[]');
    const id = str(x.id, 'id');
    if (!UUID_RE.test(id)) throw new Error('fema id invalid');
    if (seen.has(id)) throw new Error(`fema entry duplicate: ${id}`);
    seen.add(id);
    if (typeof x.disasterNumber !== 'number' || !Number.isInteger(x.disasterNumber) || x.disasterNumber <= 0) {
      throw new Error('fema disasterNumber invalid');
    }
    const femaDeclarationString = str(x.femaDeclarationString, 'femaDeclarationString');
    if (!DECL_RE.test(femaDeclarationString)) throw new Error('fema declarationString invalid');
    const declarationDate = str(x.declarationDate, 'declarationDate');
    if (Number.isNaN(Date.parse(declarationDate))) throw new Error('fema declarationDate invalid');
    const state = str(x.state, 'state');
    if (!/^[A-Z]{2}$/.test(state)) throw new Error('fema state invalid');
    if (!femaDeclarationString.endsWith(`-${state}`)) throw new Error('fema declarationString/state mismatch');
    if (!femaDeclarationString.includes(`-${x.disasterNumber}-`)) {
      throw new Error('fema declarationString/number mismatch');
    }
    entries.push({
      id,
      disasterNumber: x.disasterNumber,
      femaDeclarationString,
      declarationDate,
      declarationTitle: str(x.declarationTitle, 'declarationTitle'),
      state,
      designatedArea: str(x.designatedArea, 'designatedArea'),
      declarationType: str(x.declarationType, 'declarationType'),
      incidentType: str(x.incidentType, 'incidentType'),
    });
  }
  return entries;
}
export function verifyFemaCatalogDraft(d: FemaCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'fema-disaster-declarations') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== FEMA_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('not-returned')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!UUID_RE.test(e.id)) errors.push(`id:${e.id}`);
    if (!Number.isInteger(e.disasterNumber) || e.disasterNumber <= 0) errors.push(`number:${e.id}`);
    if (!DECL_RE.test(e.femaDeclarationString)) errors.push(`decl:${e.id}`);
    if (Number.isNaN(Date.parse(e.declarationDate))) errors.push(`date:${e.id}`);
    if (!e.declarationTitle || !e.designatedArea || !e.incidentType) errors.push(`name:${e.id}`);
  }
  for (let i = 1; i < d.entries.length; i++) {
    if (Date.parse(d.entries[i].declarationDate) > Date.parse(d.entries[i - 1].declarationDate)) {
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
