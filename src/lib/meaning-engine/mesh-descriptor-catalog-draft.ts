// 意义引擎第二百零九门 MeSH 描述符目录
// 草案核(CMD254·liudi-real-s6k84-1225)
// 侦察真抓:NLM MeSH lookup(无 key)
// lookup/descriptor?label=Diabetes&match=contains&limit=3
// limit=3 是查询量非全集总数,
// 接口未给总数字段,totalResults=null 不垫数;
// 样本前三非全部明细。医学主题词目录域,
// 与既有 ncbi-einfo、pubmed-esearch、
// clinicaltables-rxterms、hgnc-symbol-search 等不同源,
// 已查实盘 203 件草案避重,
// 避重复门 96/138/139/143/145/172。
// 样本只收 resource/label,不收树号/范围注明细;
// 许可未核、商用不假设,
// 送判/八维/真读恒 pending。
export interface MeshDescriptorEntry {
  resource: string;
  label: string;
}
export interface MeshDescriptorCatalogDraft {
  source: 'mesh-descriptor'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: MeshDescriptorEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const MESH_DESCRIPTOR_ENDPOINT = 'https://id.nlm.nih.gov/mesh/lookup/descriptor?label=Diabetes&match=contains&limit=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseMeshDescriptor(payload: unknown, limit = 3): { total: number | null; entries: MeshDescriptorEntry[] } {
  if (!Array.isArray(payload) || payload.length === 0) throw new Error('mesh-descriptor entries empty');
  const entries: MeshDescriptorEntry[] = [];
  for (const item of payload) {
    const e = item as Record<string, unknown> | null;
    if (!e || typeof e.resource !== 'string' || !e.resource || typeof e.label !== 'string' || !e.label) {
      throw new Error('mesh-descriptor field invalid');
    }
    if (entries.length < limit) entries.push({ resource: e.resource, label: e.label });
    else break;
  }
  if (entries.length === 0) throw new Error('mesh-descriptor entries empty');
  return { total: null, entries };
}
export function verifyMeshDescriptorCatalogDraft(d: MeshDescriptorCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'mesh-descriptor') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== MESH_DESCRIPTOR_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('limit=3')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => e.resource));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.resource || !e.label) errors.push(`field:${e.resource}`);
    if ('treeNumber' in e || 'scopeNote' in e) errors.push(`extra-detail:${e.resource}`);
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
