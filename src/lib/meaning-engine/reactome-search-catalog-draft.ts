// 意义引擎第一百五十五门 Reactome 通路搜索草案核
// (CMD254·liudi-real-s2m12-1225)
// 侦察真抓:Reactome 官方 ContentService 搜索 API(无 key),
// query=apoptosis&species=Homo sapiens;接口 numberOfMatches=905
// 为该查询全分组命中口径、非 Reactome 全集,Pathway 分组
// entriesCount=194,样本前三条 Pathway 非全部明细。生物通路/
// 反应知识库域,与既有 UniProt/Ensembl/ChEMBL/RCSB PDB/
// EBI OLS 不同源。样本只收 stId/name/type/species(高亮标记
// 已剥离),不收 summation/interactors/participants 明细;
// 许可未核、商用不假设,送判/八维/真读恒 pending。候选
// ECB SDMX EXR 与 AlphaFold prediction 均探活 200,因汇率/
// 蛋白结构域重叠未选,如实留痕。
export interface ReactomeEntry {
  stId: string; name: string; type: string; species: string;
}
export interface ReactomeCatalogDraft {
  source: 'reactome-search'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: ReactomeEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const REACTOME_ENDPOINT =
  'https://reactome.org/ContentService/search/query?query=apoptosis&species=Homo%20sapiens&page=1&rows=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`reactome ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`reactome ${w} invalid`);
  return v;
}
export function parseReactome(jsonText: string, limit = 3): { total: number | null; entries: ReactomeEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('reactome json invalid'); }
  const r = rec(root, 'root');
  if (!Array.isArray(r.results) || r.results.length === 0) throw new Error('reactome results empty');
  const total = typeof r.numberOfMatches === 'number' ? r.numberOfMatches : null;
  const group = r.results.map((g) => rec(g, 'group')).find((g) => g.typeName === 'Pathway');
  if (!group || !Array.isArray(group.entries) || group.entries.length === 0) {
    throw new Error('reactome pathway group empty');
  }
  const entries: ReactomeEntry[] = [];
  for (const item of group.entries) {
    const e = rec(item, 'entry');
    if (!Array.isArray(e.species) || e.species.length === 0) throw new Error('reactome species invalid');
    if (entries.length < limit) entries.push({
      stId: str(e.stId, 'stId'),
      name: str(e.name, 'name').replace(/<[^>]+>/g, '').trim(),
      type: str(e.type, 'type'),
      species: str(e.species[0], 'species'),
    });
  }
  return { total, entries };
}
export function verifyReactomeCatalogDraft(d: ReactomeCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'reactome-search') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== REACTOME_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== 905) errors.push('totalResults');
  if (!d.totalResultsScope.includes('905')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.stId));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.stId || !e.name || !e.type || !e.species) errors.push(`field:${e.stId}`);
    if (e.name.includes('<')) errors.push(`markup:${e.stId}`);
    if ('summation' in e || 'interactors' in e || 'participants' in e) errors.push(`extra-detail:${e.stId}`);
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
