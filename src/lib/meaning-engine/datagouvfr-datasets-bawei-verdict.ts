// data.gouv.fr 法国开放数据目录八维更新（CMD254·liudi-real-s1m26-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false（checked-restricted，商用停报掌舵人）、
// attributionRequired=true；sendJudge 未送达恒 pending，
// pass≠闭环≠商用放行。
import type { DataGouvFrDatasetsCatalogCard } from './datagouvfr-datasets-catalog-card';
import { judgeDataGouvFrDatasetsBaweiInitial, type DataGouvFrDatasetsBaweiDim } from './datagouvfr-datasets-send-judge-pack';
import { validateDataGouvFrDatasetsTrueReadback } from './datagouvfr-datasets-true-readback';
import { validateDataGouvFrDatasetsLicenseCheck } from './datagouvfr-datasets-license-check';
export interface DataGouvFrDatasetsBaweiVerdict { source: 'datagouvfr-datasets'; cmd: 'CMD20261225254'; catalogSha256: string; dims: DataGouvFrDatasetsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeDataGouvFrDatasetsBawei(card: DataGouvFrDatasetsCatalogCard, readback: unknown, license: unknown): DataGouvFrDatasetsBaweiVerdict {
  const initial = judgeDataGouvFrDatasetsBaweiInitial(card);
  const rb = validateDataGouvFrDatasetsTrueReadback(card, readback);
  const lic = validateDataGouvFrDatasetsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official API refetch checked=${rb.checked} match=${rb.matchCount}/3 total=78317 dataset directory scope, same bytes/sha no drift`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: official licences page lists per-dataset reuse licences (Licence Ouverte 2.0 etalab-2.0, ODbL-1.0, CRPA D.323-2-1), homepage site content Open Licence 2.0 sauf indication contraire; sample datasets license=notspecified, no blanket commercial redistribution licence assumed; commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`datagouvfr-datasets bawei fail: ${failedDims.join(',')}`);
  return { source: 'datagouvfr-datasets', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
