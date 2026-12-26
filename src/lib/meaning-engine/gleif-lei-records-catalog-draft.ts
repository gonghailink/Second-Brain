// 意义引擎第五十二门 GLEIF 法人识别码 LEI 记录目录草案核（CMD254·liudi-real-s2be-1225）
// 侦察真抓:GLEIF 官方 API(无 key),/lei-records?page[size]=3&page[number]=1;
// meta.pagination.total=3540294 为 LEI 记录总数口径,样本为第一页三条,非全部 LEI 明细。
// 法人识别码注册域,与 SEC 上市公司申报不同域。样本不收地址与注册号;
// 许可未核、商用不假设,送判/八维/真读恒 pending。
export interface GleifEntry {
  lei: string; legalName: string; legalNameLanguage: string;
  jurisdiction: string; category: string; entityStatus: string;
  registrationStatus: string;
}
export interface GleifCatalogDraft {
  source: 'gleif-lei-records'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: GleifEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const GLEIF_ENDPOINT = 'https://api.gleif.org/api/v1/lei-records?page[size]=3&page[number]=1';
const SHA256_RE = /^[0-9a-f]{64}$/;
const LEI_RE = /^[0-9A-Z]{18}[0-9]{2}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`gleif ${w} not object`);
  return v as Record<string, unknown>;
}
function num(v: unknown, w: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`gleif ${w} invalid`);
  return v;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`gleif ${w} invalid`);
  return v;
}
export function parseGleif(jsonText: string, limit = 3): { total: number; entries: GleifEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('gleif json invalid'); }
  const r = rec(root, 'root');
  if (!Array.isArray(r.data) || r.data.length === 0) throw new Error('gleif entries missing');
  const total = num(rec(rec(r.meta, 'meta').pagination, 'pagination').total, 'pagination.total');
  if (!Number.isInteger(total) || total <= 0) throw new Error('gleif total invalid');
  const entries: GleifEntry[] = [];
  for (const raw of r.data) {
    const a = rec(rec(raw, 'entry').attributes, 'attributes');
    const lei = str(a.lei, 'lei');
    if (!LEI_RE.test(lei)) throw new Error(`gleif lei invalid: ${lei}`);
    const entity = rec(a.entity, 'entity');
    const legalName = rec(entity.legalName, 'legalName');
    const registration = rec(a.registration, 'registration');
    if (entries.length < limit) entries.push({
      lei, legalName: str(legalName.name, 'legalName.name'),
      legalNameLanguage: str(legalName.language, 'legalName.language'),
      jurisdiction: str(entity.jurisdiction, 'jurisdiction'),
      category: str(entity.category, 'category'),
      entityStatus: str(entity.status, 'entity.status'),
      registrationStatus: str(registration.status, 'registration.status'),
    });
  }
  return { total, entries };
}
export function verifyGleifCatalogDraft(d: GleifCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'gleif-lei-records') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== GLEIF_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('LEI records')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const leis = new Set(d.entries.map((e) => e.lei));
  if (leis.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!LEI_RE.test(e.lei)) errors.push(`lei:${e.lei}`);
    if (!e.legalName || !e.legalNameLanguage || !e.category) errors.push(`identity:${e.lei}`);
    if (!/^[A-Z]{2}$/.test(e.jurisdiction)) errors.push(`jurisdiction:${e.lei}`);
    if (!e.entityStatus || !e.registrationStatus) errors.push(`status:${e.lei}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
