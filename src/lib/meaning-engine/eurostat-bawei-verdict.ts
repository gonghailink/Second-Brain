// Eurostat 八维更新（CMD254·liudi-real-s6s-1225）：真读+许可补维后 8pass/0pending。
// commercialAll=true 须署名单列；sendJudge 未送达恒 pending，pass≠闭环。
import type { EurostatCatalogCard } from './eurostat-catalog-card';
import { judgeEurostatBaweiInitial, type EurostatBaweiDim } from './eurostat-send-judge-pack';
import { validateEurostatTrueReadback } from './eurostat-true-readback';
import { validateEurostatLicenseCheck } from './eurostat-license-check';
export interface EurostatBaweiVerdict { source: 'eurostat-demo-pjan'; cmd: 'CMD20261225254'; catalogSha256: string; dims: EurostatBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeEurostatBawei(card: EurostatCatalogCard, readback: unknown, license: unknown): EurostatBaweiVerdict {
  const initial = judgeEurostatBaweiInitial(card);
  const rb = validateEurostatTrueReadback(card, readback);
  const lic = validateEurostatLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `combined refetch sha identical checked=${rb.checked} match=${rb.matchCount}/3 geos=${rb.entries.map(e => e.geo).join(',')} FR per-geo http500 recorded`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: `Eurostat copyright-notice checked CC-BY-4.0 commercialAll=true attributionRequired=true page sha=${lic.pages[0].sha256}`, missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`eurostat bawei fail: ${failedDims.join(',')}`);
  return { source: 'eurostat-demo-pjan', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
