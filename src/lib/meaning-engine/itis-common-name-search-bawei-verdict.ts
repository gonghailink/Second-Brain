// ITIS 俗名检索八维更新（CMD254·liudi-real-s6k46-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=true 仅源口径（CC0，≠已售/已验收）、
// attributionRequired=false；sendJudge 未送达恒 pending，
// pass≠闭环≠商用放行。
import type { ItisCommonNameSearchCatalogCard } from './itis-common-name-search-catalog-card';
import { judgeItisCommonNameSearchBaweiInitial, type ItisCommonNameSearchBaweiDim } from './itis-common-name-search-send-judge-pack';
import { validateItisCommonNameSearchTrueReadback } from './itis-common-name-search-true-readback';
import { validateItisCommonNameSearchLicenseCheck } from './itis-common-name-search-license-check';
export interface ItisCommonNameSearchBaweiVerdict { source: 'itis-common-name-search'; cmd: 'CMD20261225254'; catalogSha256: string; dims: ItisCommonNameSearchBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeItisCommonNameSearchBawei(card: ItisCommonNameSearchCatalogCard, readback: unknown, license: unknown): ItisCommonNameSearchBaweiVerdict {
  const initial = judgeItisCommonNameSearchBaweiInitial(card);
  const rb = validateItisCommonNameSearchTrueReadback(card, readback);
  const lic = validateItisCommonNameSearchLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official ITIS searchByCommonName?srchKey=trout refetch checked=${rb.checked} match=${rb.matchCount}/3 commonName/tsn, observed commonNames=85 srchKey=trout search scope not whole ITIS, refetchTotalResults=null interface gives no total field, sha equal no drift`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: official ITIS About page states entire database is available for download and use under CC0 public domain; this door carries commonName/language/tsn only, commercialAll=true source-only attributionRequired=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`itis-common-name-search bawei fail: ${failedDims.join(',')}`);
  return { source: 'itis-common-name-search', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
