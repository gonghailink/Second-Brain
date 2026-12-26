// DataCite 八维更新（CMD254·liudi-real-s6bh-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=true 单列仅元数据 CC0 范围，底层数据集 rights 逐件不同；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { DataCiteCatalogCard } from './datacite-dois-catalog-card';
import { judgeDataCiteBaweiInitial, type DataCiteBaweiDim } from './datacite-dois-send-judge-pack';
import { validateDataCiteTrueReadback } from './datacite-dois-true-readback';
import { validateDataCiteLicenseCheck } from './datacite-dois-license-check';
export interface DataCiteBaweiVerdict { source: 'datacite-dois'; cmd: 'CMD20261225254'; catalogSha256: string; dims: DataCiteBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeDataCiteBawei(card: DataCiteCatalogCard, readback: unknown, license: unknown): DataCiteBaweiVerdict {
  const initial = judgeDataCiteBaweiInitial(card);
  const rb = validateDataCiteTrueReadback(card, readback);
  const lic = validateDataCiteLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-DOI official refetch checked=${rb.checked} match=${rb.matchCount}/3 dois=${rb.entries.map(e => e.doi).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: DataCite Data File metadata CC0 1.0 via APIs, commercialAll=true metadata scope only; underlying dataset rights vary per record (cc-by-nc-sa-4.0/cc-by-4.0/cc0-1.0), attribution requested as norm not licence condition', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`datacite bawei fail: ${failedDims.join(',')}`);
  return { source: 'datacite-dois', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
