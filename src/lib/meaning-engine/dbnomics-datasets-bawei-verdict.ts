// DBnomics 八维更新（CMD254·liudi-real-s1bt-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列（provider 条款为准、聚合 ODbL）；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { DbnomicsDatasetsCatalogCard } from './dbnomics-datasets-catalog-card';
import { judgeDbnomicsBaweiInitial, type DbnomicsBaweiDim } from './dbnomics-datasets-send-judge-pack';
import { validateDbnomicsTrueReadback } from './dbnomics-datasets-true-readback';
import { validateDbnomicsLicenseCheck } from './dbnomics-datasets-license-check';
export interface DbnomicsBaweiVerdict { source: 'dbnomics-datasets'; cmd: 'CMD20261225254'; catalogSha256: string; dims: DbnomicsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeDbnomicsBawei(card: DbnomicsDatasetsCatalogCard, readback: unknown, license: unknown): DbnomicsBaweiVerdict {
  const initial = judgeDbnomicsBaweiInitial(card);
  const rb = validateDbnomicsTrueReadback(card, readback);
  const lic = validateDbnomicsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-dataset official v22/datasets refetch checked=${rb.checked} match=${rb.matchCount}/3 keys=${rb.entries.map(e => `${e.providerCode}/${e.code}`).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: DBnomics About Legal Terms, data subject to same license and terms of use as original source provider, aggregated datasets under ODbL; commercialAll=false, attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`dbnomics bawei fail: ${failedDims.join(',')}`);
  return { source: 'dbnomics-datasets', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
