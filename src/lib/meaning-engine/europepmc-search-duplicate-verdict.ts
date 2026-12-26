// 意义引擎第一百三十九门去重判定 (liudi-real-s3j8-1225)
// 侦察草案 europepmc-search 与第三门 europepmc 同一官方端点
// (EBI Europe PMC REST search),仅查询词不同(CRISPR vs
// artificial intelligence agents)。正式化+送判会成重复核,
// 违反不重复建核纪律,故停正式化,交指挥官裁定合并/改号/
// 换源。总数 247297 为 hitCount 查询口径保留明标,非全集。
import { EUROPEPMC_ENDPOINT } from './europepmc-catalog-card';
import { EUROPEPMC_SEARCH_ENDPOINT } from './europepmc-search-catalog-draft';

export interface EuropepmcSearchDuplicateVerdict {
  source: 'europepmc-search';
  doorNumber: 139;
  duplicateOfDoor: 3;
  duplicateOfSource: 'europepmc';
  endpoint: string;
  sameEndpoint: boolean;
  draftQuery: 'CRISPR';
  totalResults: 247297;
  totalResultsScope: 'hitCount query scope, not Europe PMC universe';
  formalization: 'blocked-duplicate';
  sendJudge: 'blocked-duplicate';
  delivered: false;
  accepted: false;
  price: null;
  rulingNeeded: 'commander: merge into door3 / renumber / replace source';
}
export const EUROPEPMC_SEARCH_DUPLICATE_VERDICT: EuropepmcSearchDuplicateVerdict = {
  source: 'europepmc-search',
  doorNumber: 139,
  duplicateOfDoor: 3,
  duplicateOfSource: 'europepmc',
  endpoint: EUROPEPMC_SEARCH_ENDPOINT,
  sameEndpoint: EUROPEPMC_SEARCH_ENDPOINT === EUROPEPMC_ENDPOINT,
  draftQuery: 'CRISPR',
  totalResults: 247297,
  totalResultsScope: 'hitCount query scope, not Europe PMC universe',
  formalization: 'blocked-duplicate',
  sendJudge: 'blocked-duplicate',
  delivered: false,
  accepted: false,
  price: null,
  rulingNeeded: 'commander: merge into door3 / renumber / replace source',
};
export function verifyEuropepmcSearchDuplicateVerdict(
  v: EuropepmcSearchDuplicateVerdict,
): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (v.endpoint !== EUROPEPMC_ENDPOINT) errors.push('endpoint-not-door3');
  if (v.sameEndpoint !== true) errors.push('sameEndpoint');
  if (v.duplicateOfDoor !== 3 || v.duplicateOfSource !== 'europepmc') errors.push('duplicateOf');
  if (v.totalResults !== 247297 || !v.totalResultsScope.includes('hitCount')) errors.push('totalResultsScope');
  if (v.formalization !== 'blocked-duplicate' || v.sendJudge !== 'blocked-duplicate') errors.push('blocked-state');
  if (v.delivered !== false || v.accepted !== false || v.price !== null) errors.push('delivered/accepted/price');
  return { ok: errors.length === 0, errors };
}
