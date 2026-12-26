// 意义引擎第一百八十二门 KEGG 人类通路
// 草案核(CMD254·liudi-real-s6k48-1225)
// 侦察真抓:KEGG 官方 REST(无 key),
// list/pathway/hsa TSV;接口未给总数字段
// totalResults=null 不垫数,本次实查返回
// 373 行通路,样本前三非全部明细。
// 生物通路域,与既有 reactome/ensembl/
// uniprot/hgnc 等不同源,已查实盘
// 176 件草案避重,避重复门
// 96/138/139/143/145/172。
// 候选 OpenAlex/SemanticScholar 429 节流、
// Jikan 超时,均未绕;OSRM 200 留候选未取。
// 样本只收 id/name,不收通路图/基因/
// 化合物明细;许可未核、商用不假设,
// 送判/八维/真读恒 pending。
export interface KeggPathwayHsaEntry {
  id: string; name: string;
}
export interface KeggPathwayHsaCatalogDraft {
  source: 'kegg-pathway-hsa'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: KeggPathwayHsaEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const KEGG_PATHWAY_HSA_ENDPOINT = 'https://rest.kegg.jp/list/pathway/hsa';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseKeggPathwayHsa(tsvText: string, limit = 3): { total: number | null; entries: KeggPathwayHsaEntry[] } {
  const lines = tsvText.split('\n').filter((l) => l.trim().length > 0);
  if (lines.length === 0) throw new Error('kegg-pathway-hsa entries empty');
  const entries: KeggPathwayHsaEntry[] = [];
  for (const line of lines) {
    const parts = line.split('\t');
    if (parts.length !== 2 || !parts[0].trim() || !parts[1].trim()) {
      throw new Error('kegg-pathway-hsa field invalid');
    }
    if (entries.length < limit) {
      entries.push({ id: parts[0].trim(), name: parts[1].trim() });
    }
  }
  if (entries.length === 0) throw new Error('kegg-pathway-hsa entries empty');
  return { total: null, entries };
}
export function verifyKeggPathwayHsaCatalogDraft(d: KeggPathwayHsaCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'kegg-pathway-hsa') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== KEGG_PATHWAY_HSA_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('373')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => e.id));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.id || !e.name) errors.push(`field:${e.id}`);
    if ('genes' in e || 'compounds' in e) errors.push(`extra-detail:${e.id}`);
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
