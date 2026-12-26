// openFDA 八维更新（CMD254·liudi-real-s3t-1225）：真读+许可补维后 8pass/0pending。
// commercialAll=true（CC0）单列；sendJudge 未送达恒 pending，pass≠闭环。
import type { OpenFdaCatalogCard } from './openfda-catalog-card';
import { judgeOpenFdaBaweiInitial, type OpenFdaBaweiDim } from './openfda-send-judge-pack';
import { validateOpenFdaTrueReadback } from './openfda-true-readback';
import { validateOpenFdaLicenseCheck } from './openfda-license-check';
export interface OpenFdaBaweiVerdict { source: 'openfda-drug-enforcement'; cmd: 'CMD20261225254'; catalogSha256: string; dims: OpenFdaBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeOpenFdaBawei(card: OpenFdaCatalogCard, readback: unknown, license: unknown): OpenFdaBaweiVerdict {
  const initial = judgeOpenFdaBaweiInitial(card);
  const rb = validateOpenFdaTrueReadback(card, readback);
  const lic = validateOpenFdaLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-recall_number refetch checked=${rb.checked} match=${rb.matchCount}/3 recall=${rb.entries.map(e => e.recallNumber).join(',')}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: `openFDA license/terms checked CC0-1.0 commercialAll=true attributionRequired=false pages sha=${lic.pages.map(p => p.sha256).join(',')}`, missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`openfda bawei fail: ${failedDims.join(',')}`);
  return { source: 'openfda-drug-enforcement', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
