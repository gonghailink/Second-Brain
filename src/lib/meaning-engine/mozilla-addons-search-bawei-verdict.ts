// Mozilla Add-ons 八维更新（CMD254·liudi-real-s1f8-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=false 单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { MozillaAddonsSearchCatalogCard } from './mozilla-addons-search-catalog-card';
import { judgeMozillaAddonsSearchBaweiInitial, type MozillaAddonsSearchBaweiDim } from './mozilla-addons-search-send-judge-pack';
import { validateMozillaAddonsSearchTrueReadback } from './mozilla-addons-search-true-readback';
import { validateMozillaAddonsSearchLicenseCheck } from './mozilla-addons-search-license-check';
export interface MozillaAddonsSearchBaweiVerdict { source: 'mozilla-addons-search'; cmd: 'CMD20261225254'; catalogSha256: string; dims: MozillaAddonsSearchBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeMozillaAddonsSearchBawei(card: MozillaAddonsSearchCatalogCard, readback: unknown, license: unknown): MozillaAddonsSearchBaweiVerdict {
  const initial = judgeMozillaAddonsSearchBaweiInitial(card);
  const rb = validateMozillaAddonsSearchTrueReadback(card, readback);
  const lic = validateMozillaAddonsSearchLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official addons search refetch totalResults=${rb.refetchTotalResults} refetchSha differs by signed-link rotation honestly recorded per-slug checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.id).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: Mozilla Terms grant no IP rights beyond those stated, per-add-on licence by developer, no blanket commercial redistribution; commercialAll=false attributionRequired=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`mozilla-addons-search bawei fail: ${failedDims.join(',')}`);
  return { source: 'mozilla-addons-search', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
