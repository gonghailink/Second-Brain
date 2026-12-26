// 意义引擎第一百七十五门 HGNC 人类基因符号检索
// 草案核(CMD254·liudi-real-s3k36-1225)
// 侦察真抓:HGNC(HUGO Gene Nomenclature Committee)
// 官方 REST(无 key),search/symbol/BRCA*;接口明示
// numFound=5,明标 symbol=BRCA* 检索口径、非 HGNC
// 全集,样本前三非全部明细。
// 人类基因命名权威域,与既有 Ensembl 物种/UniProt/
// UCSC 基因组/Reactome 通路不同源,已查实盘 169 件
// 草案避重,避重复门 96/138/139/143/145/172。
// 候选 OpenAlex 429、Semantic Scholar 429、Art
// Institute of Chicago 403、DBLP 202 机器人核、
// data.gov.au 503、OpenReview 403,均未绕。
// 样本只收 symbol/hgncId/score,不收基因全名/位点/
// 别名/外部 ID 明细;许可未核、商用不假设,
// 送判/八维/真读恒 pending。
export interface HgncSymbolEntry {
  symbol: string; hgncId: string; score: number;
}
export interface HgncSymbolSearchCatalogDraft {
  source: 'hgnc-symbol-search'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: HgncSymbolEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const HGNC_SYMBOL_SEARCH_ENDPOINT = 'https://rest.genenames.org/search/symbol/BRCA*';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseHgncSymbolSearch(jsonText: string, limit = 3): { total: number | null; entries: HgncSymbolEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('hgnc-symbol-search json invalid'); }
  if (!root || typeof root !== 'object') throw new Error('hgnc-symbol-search root invalid');
  const response = (root as Record<string, unknown>).response as Record<string, unknown> | undefined;
  if (!response || typeof response !== 'object'
    || typeof response.numFound !== 'number' || !Number.isInteger(response.numFound) || response.numFound < 0
    || !Array.isArray(response.docs)) {
    throw new Error('hgnc-symbol-search response invalid');
  }
  const entries: HgncSymbolEntry[] = [];
  for (const item of response.docs) {
    if (!item || typeof item !== 'object') throw new Error('hgnc-symbol-search entry invalid');
    const e = item as Record<string, unknown>;
    if (typeof e.symbol !== 'string' || !e.symbol
      || typeof e.hgnc_id !== 'string' || !/^HGNC:\d+$/.test(e.hgnc_id)
      || typeof e.score !== 'number' || !Number.isFinite(e.score)) {
      throw new Error('hgnc-symbol-search field invalid');
    }
    if (entries.length < limit) {
      entries.push({ symbol: e.symbol, hgncId: e.hgnc_id, score: e.score });
    }
  }
  return { total: response.numFound, entries };
}
export function verifyHgncSymbolSearchCatalogDraft(d: HgncSymbolSearchCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'hgnc-symbol-search') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== HGNC_SYMBOL_SEARCH_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults === null || !Number.isInteger(d.totalResults) || d.totalResults < d.entries.length) errors.push('totalResults');
  if (!d.totalResultsScope.includes('BRCA*')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.hgncId));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.symbol || !/^HGNC:\d+$/.test(e.hgncId) || typeof e.score !== 'number') errors.push(`field:${e.hgncId}`);
    if ('name' in e || 'location' in e || 'alias_symbol' in e || 'uniprot_ids' in e) errors.push(`extra-detail:${e.hgncId}`);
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
