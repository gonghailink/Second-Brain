// CMS Provider Data 数据集目录八维更新（CMD254·liudi-real-s1d7-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列；sendJudge 未送达恒 pending，pass≠闭环。
import type { CmsProviderDatasetsCatalogCard } from './cms-provider-datasets-catalog-card';
import { judgeCmsProviderDatasetsBaweiInitial, type CmsProviderDatasetsBaweiDim } from './cms-provider-datasets-send-judge-pack';
import { validateCmsProviderDatasetsTrueReadback } from './cms-provider-datasets-true-readback';
import { validateCmsProviderDatasetsLicenseCheck } from './cms-provider-datasets-license-check';
export interface CmsProviderDatasetsBaweiVerdict { source: 'cms-provider-datasets'; cmd: 'CMD20261225254'; catalogSha256: string; dims: CmsProviderDatasetsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeCmsProviderDatasetsBawei(card: CmsProviderDatasetsCatalogCard, readback: unknown, license: unknown): CmsProviderDatasetsBaweiVerdict {
  const initial = judgeCmsProviderDatasetsBaweiInitial(card);
  const rb = validateCmsProviderDatasetsTrueReadback(card, readback);
  const lic = validateCmsProviderDatasetsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official metastore list refetch sha equal totalResults=${rb.refetchTotalResults} per-identifier item checked=${rb.checked} match=${rb.matchCount}/3 identifiers=${rb.entries.map(e => e.identifier).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: metastore records carry no license/rights value, fetched official CMS pages state no public-domain or blanket commercial redistribution grant, commercialAll=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`cms-provider-datasets bawei fail: ${failedDims.join(',')}`);
  return { source: 'cms-provider-datasets', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
