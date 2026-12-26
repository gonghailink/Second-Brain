// 意义引擎第六十六门 FDIC BankFind 银行机构注册表目录草案核（CMD254·liudi-real-s3bk-1225）
// 侦察真抓:FDIC 官方 BankFind API(无 key),Institutions filters=ACTIVE:1;
// meta.total 4191 为 ACTIVE:1 查询口径,样本为 CERT 升序前三条,非全部机构明细。
// 银行机构注册表域,与 SEC EDGAR 申报、USAspending 支出、Treasury 财政、
// BLS 劳动不同域。样本只收 cert/name/stateName/active/asset/deposit,
// 不收地址与联系方式;asset/deposit 为接口原值、单位未核不冒充;
// 许可未核、商用不假设,送判/八维/真读恒 pending。
// 候选留痕:banks.data.fdic.gov 探针 HTTP 301 跳官方新域 api.fdic.gov,
// 本门直用官方新域端点;UNHCR 探针 HTTP 404、NSF 无参数探针报错,
// 留痕不绕、不取钥匙。
export interface FdicInstitutionEntry {
  cert: number; name: string; stateName: string;
  active: number; asset: number; deposit: number;
}
export interface FdicInstitutionsCatalogDraft {
  source: 'fdic-institutions'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: FdicInstitutionEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const FDIC_INSTITUTIONS_ENDPOINT = 'https://api.fdic.gov/banks/Institutions?filters=ACTIVE%3A1&limit=3&format=json&fields=NAME,CERT,ACTIVE,STNAME,ASSET,DEP&sort_by=CERT&sort_order=ASC';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`fdic-institutions ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`fdic-institutions ${w} invalid`);
  return v;
}
function num(v: unknown, w: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) throw new Error(`fdic-institutions ${w} invalid`);
  return v;
}
export function parseFdicInstitutions(jsonText: string, limit = 3): { total: number; entries: FdicInstitutionEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('fdic-institutions json invalid'); }
  const r = rec(root, 'root');
  const total = rec(r.meta, 'meta').total;
  if (typeof total !== 'number' || !Number.isInteger(total) || total <= 0) throw new Error('fdic-institutions total invalid');
  const data = r.data;
  if (!Array.isArray(data) || data.length === 0) throw new Error('fdic-institutions entries missing');
  const entries: FdicInstitutionEntry[] = [];
  for (const raw of data) {
    const d = rec(rec(raw, 'row').data, 'data');
    const cert = d.CERT;
    if (typeof cert !== 'number' || !Number.isInteger(cert) || cert <= 0) throw new Error('fdic-institutions cert invalid');
    if (d.ACTIVE !== 0 && d.ACTIVE !== 1) throw new Error(`fdic-institutions active invalid: ${cert}`);
    if (entries.length < limit) {
      entries.push({
        cert, name: str(d.NAME, 'NAME'), stateName: str(d.STNAME, 'STNAME'),
        active: d.ACTIVE, asset: num(d.ASSET, 'ASSET'), deposit: num(d.DEP, 'DEP'),
      });
    }
  }
  return { total, entries };
}
export function verifyFdicInstitutionsCatalogDraft(d: FdicInstitutionsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'fdic-institutions') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== FDIC_INSTITUTIONS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('ACTIVE:1')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.cert));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!Number.isInteger(e.cert) || e.cert <= 0) errors.push(`cert:${e.cert}`);
    if (!e.name) errors.push(`name:${e.cert}`);
    if (!e.stateName) errors.push(`stateName:${e.cert}`);
    if (e.active !== 1) errors.push(`active:${e.cert}`);
    if (!(e.asset >= 0)) errors.push(`asset:${e.cert}`);
    if (!(e.deposit >= 0)) errors.push(`deposit:${e.cert}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
