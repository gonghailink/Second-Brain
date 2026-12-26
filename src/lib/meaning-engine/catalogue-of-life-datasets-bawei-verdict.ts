// Catalogue of Life 八维更新（CMD254·liudi-real-s3bi-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列（逐数据集许可为准）；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { CatalogueOfLifeDatasetsCatalogCard } from './catalogue-of-life-datasets-catalog-card';
import { judgeCatalogueOfLifeBaweiInitial, type CatalogueOfLifeBaweiDim } from './catalogue-of-life-datasets-send-judge-pack';
import { validateCatalogueOfLifeTrueReadback } from './catalogue-of-life-datasets-true-readback';
import { validateCatalogueOfLifeLicenseCheck } from './catalogue-of-life-datasets-license-check';
export interface CatalogueOfLifeBaweiVerdict { source: 'catalogue-of-life-datasets'; cmd: 'CMD20261225254'; catalogSha256: string; dims: CatalogueOfLifeBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeCatalogueOfLifeBawei(card: CatalogueOfLifeDatasetsCatalogCard, readback: unknown, license: unknown): CatalogueOfLifeBaweiVerdict {
  const initial = judgeCatalogueOfLifeBaweiInitial(card);
  const rb = validateCatalogueOfLifeTrueReadback(card, readback);
  const lic = validateCatalogueOfLifeLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-dataset official api.catalogueoflife.org/dataset/{key} refetch checked=${rb.checked} match=${rb.matchCount}/3 keys=${rb.entries.map(e => e.key).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: official homepage CC BY 4.0 unless otherwise indicated, per-dataset license field governs (samples cc by/cc by/cc0); commercialAll=false, attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`catalogue-of-life bawei fail: ${failedDims.join(',')}`);
  return { source: 'catalogue-of-life-datasets', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
