// 意义引擎第一百六十三门 UCSC 基因组装配目录草案核
// (CMD254·liudi-real-s2m20-1225)
// 侦察真抓:UCSC Genome Browser 官方 API(无 key),
// list/ucscGenomes;响应 ucscGenomes 映射共 239 件装配,
// totalResults=239 明标响应映射计数口径,样本前三条
// 非全部明细。基因组装配目录域,与既有 Ensembl 物种/
// UniProt/Catalogue of Life/WoRMS/GBIF 不同源,避重复门
// 96/138/139/143/145。样本只收 assembly/organism/
// scientificName/taxId/active,不收 nibPath/defaultPos/
// htmlPath/sourceName/orderKey/description;许可未核、
// 商用不假设,送判/八维/真读恒 pending。候选 Google
// Books 429 配额耗尽未绕,如实留痕。
export interface UcscGenomeEntry {
  assembly: string; organism: string; scientificName: string;
  taxId: number; active: number;
}
export interface UcscGenomesCatalogDraft {
  source: 'ucsc-genomes'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: UcscGenomeEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const UCSC_GENOMES_ENDPOINT = 'https://api.genome.ucsc.edu/list/ucscGenomes';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`ucsc-genomes ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`ucsc-genomes ${w} invalid`);
  return v;
}
function num(v: unknown, w: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`ucsc-genomes ${w} invalid`);
  return v;
}
export function parseUcscGenomes(jsonText: string, limit = 3): { total: number | null; entries: UcscGenomeEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('ucsc-genomes json invalid'); }
  const r = rec(root, 'root');
  const genomes = rec(r.ucscGenomes, 'ucscGenomes');
  const keys = Object.keys(genomes);
  if (keys.length === 0) throw new Error('ucsc-genomes ucscGenomes empty');
  const entries: UcscGenomeEntry[] = [];
  for (const assembly of keys) {
    const g = rec(genomes[assembly], 'genome');
    if (entries.length < limit) entries.push({
      assembly,
      organism: str(g.organism, 'organism'),
      scientificName: str(g.scientificName, 'scientificName'),
      taxId: num(g.taxId, 'taxId'),
      active: num(g.active, 'active'),
    });
  }
  return { total: keys.length, entries };
}
export function verifyUcscGenomesCatalogDraft(d: UcscGenomesCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'ucsc-genomes') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== UCSC_GENOMES_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== 239) errors.push('totalResults');
  if (!d.totalResultsScope.includes('239')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.assembly));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.assembly || !e.organism || !e.scientificName || !(e.taxId > 0)) errors.push(`field:${e.assembly}`);
    if ('nibPath' in e || 'defaultPos' in e || 'htmlPath' in e || 'sourceName' in e || 'description' in e) errors.push(`extra-detail:${e.assembly}`);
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
