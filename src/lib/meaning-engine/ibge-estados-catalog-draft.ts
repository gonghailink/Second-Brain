// 意义引擎第七十六门 IBGE 巴西州目录草案核（CMD254·liudi-real-s2by-1225）
// 侦察真抓:IBGE 官方 localidades API(无 key),api/v1/localidades/estados;
// 数组长度为巴西联邦州清单口径,样本为前三条,非全部州条文明细。
// 巴西行政区划域,与 WorldBank 国家、Eurostat 指标、data.gov.uk 数据集
// 目录不同域。样本只收 id/sigla/name/regionId/regionSigla/regionName;
// 许可未核、商用不假设,送判/八维/真读恒 pending。
// 候选留痕:Canada Open Government CKAN 探针 HTTP 200 未选(CKAN 数据集
// 目录近 data.gov.uk/HDX),data.europa.eu 探针 HTTP 400 如实登记,
// 留痕不绕、不取钥匙。
export interface IbgeEstadoEntry {
  id: number; sigla: string; name: string;
  regionId: number; regionSigla: string; regionName: string;
}
export interface IbgeEstadosCatalogDraft {
  source: 'ibge-estados'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: IbgeEstadoEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const IBGE_ESTADOS_ENDPOINT = 'https://servicodados.ibge.gov.br/api/v1/localidades/estados';
const SHA256_RE = /^[0-9a-f]{64}$/;
const SIGLA_RE = /^[A-Z]{2}$/;
const REGION_SIGLA_RE = /^[A-Z]{1,2}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`ibge-estados ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`ibge-estados ${w} invalid`);
  return v;
}
function posInt(v: unknown, w: string): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v <= 0) throw new Error(`ibge-estados ${w} invalid`);
  return v;
}
export function parseIbgeEstados(jsonText: string, limit = 3): { total: number; entries: IbgeEstadoEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('ibge-estados json invalid'); }
  if (!Array.isArray(root) || root.length === 0) throw new Error('ibge-estados entries missing');
  const entries: IbgeEstadoEntry[] = [];
  for (const raw of root) {
    const e = rec(raw, 'entry');
    const id = posInt(e.id, 'id');
    const sigla = str(e.sigla, 'sigla');
    if (!SIGLA_RE.test(sigla)) throw new Error(`ibge-estados sigla invalid: ${sigla}`);
    const name = str(e.nome, 'nome');
    const regiao = rec(e.regiao, 'regiao');
    const regionId = posInt(regiao.id, 'regiao.id');
    const regionSigla = str(regiao.sigla, 'regiao.sigla');
    if (!REGION_SIGLA_RE.test(regionSigla)) throw new Error(`ibge-estados regiao.sigla invalid: ${regionSigla}`);
    const regionName = str(regiao.nome, 'regiao.nome');
    if (entries.length < limit) entries.push({ id, sigla, name, regionId, regionSigla, regionName });
  }
  return { total: root.length, entries };
}
export function verifyIbgeEstadosCatalogDraft(d: IbgeEstadosCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'ibge-estados') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== IBGE_ESTADOS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('localidades/estados')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  const siglas = new Set(d.entries.map((e) => e.sigla));
  if (siglas.size !== d.entries.length) errors.push('sigla-duplicate');
  for (const e of d.entries) {
    if (!Number.isInteger(e.id) || e.id <= 0) errors.push(`id:${e.id}`);
    if (!SIGLA_RE.test(e.sigla)) errors.push(`sigla:${e.sigla}`);
    if (!e.name) errors.push(`name:${e.id}`);
    if (!Number.isInteger(e.regionId) || e.regionId <= 0) errors.push(`regionId:${e.id}`);
    if (!REGION_SIGLA_RE.test(e.regionSigla)) errors.push(`regionSigla:${e.id}`);
    if (!e.regionName) errors.push(`regionName:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
