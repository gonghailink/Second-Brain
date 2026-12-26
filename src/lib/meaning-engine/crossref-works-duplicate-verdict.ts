// 意义引擎第一百三十八门去重判定 (liudi-real-s1k6-1225)
// crossref-works 与第二门 crossref 同一官方端点
// (https://api.crossref.org/works),仅查询不同(无检索词 rows=3
// vs query.bibliographic=artificial intelligence agents)。
// 第二门已有 catalog-card/send-judge/true-readback/license/
// bawei/true-chain 全套;再做第138门真链总装即重复建核,
// 违反不重复建核纪律,故停真链总装,交指挥官裁定合并入
// 第二门/改号/换源。侦察避重漏了 Crossref 本体,如实标注。
// 总数 190313637 为 message.total-results 作品列表口径保留明标。
import { CROSSREF_ENDPOINT as DOOR2_ENDPOINT } from './crossref-catalog-card';
import { CROSSREF_ENDPOINT as DOOR138_ENDPOINT } from './crossref-works-catalog-draft';

export interface CrossrefWorksDuplicateVerdict {
  source: 'crossref-works';
  doorNumber: 138;
  duplicateOfDoor: 2;
  duplicateOfSource: 'crossref';
  endpoint: string;
  sameEndpoint: boolean;
  draftQuery: 'rows=3&select=DOI,title,publisher,type,published,container-title';
  totalResults: 190313637;
  totalResultsScope: 'message.total-results works-list scope given by interface';
  trueChain: 'blocked-duplicate';
  delivered: false,
  accepted: false,
  price: null,
  rulingNeeded: 'commander: merge into door2 / renumber / replace source';
}
export const CROSSREF_WORKS_DUPLICATE_VERDICT: CrossrefWorksDuplicateVerdict = {
  source: 'crossref-works',
  doorNumber: 138,
  duplicateOfDoor: 2,
  duplicateOfSource: 'crossref',
  endpoint: DOOR138_ENDPOINT,
  sameEndpoint: DOOR138_ENDPOINT === DOOR2_ENDPOINT,
  draftQuery: 'rows=3&select=DOI,title,publisher,type,published,container-title',
  totalResults: 190313637,
  totalResultsScope: 'message.total-results works-list scope given by interface',
  trueChain: 'blocked-duplicate',
  delivered: false,
  accepted: false,
  price: null,
  rulingNeeded: 'commander: merge into door2 / renumber / replace source',
};
export function verifyCrossrefWorksDuplicateVerdict(
  v: CrossrefWorksDuplicateVerdict,
): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (v.endpoint !== DOOR2_ENDPOINT) errors.push('endpoint-not-door2');
  if (v.sameEndpoint !== true) errors.push('sameEndpoint');
  if (v.duplicateOfDoor !== 2 || v.duplicateOfSource !== 'crossref') errors.push('duplicateOf');
  if (v.totalResults !== 190313637 || !v.totalResultsScope.includes('message.total-results')) errors.push('totalResultsScope');
  if (v.trueChain !== 'blocked-duplicate') errors.push('blocked-state');
  if (v.delivered !== false || v.accepted !== false || v.price !== null) errors.push('delivered/accepted/price');
  return { ok: errors.length === 0, errors };
}
