// NASA 八维更新（CMD254·liudi-real-s6ab-1225）：真读+许可补维后 8pass/0pending。
// commercialAll=false（商用未明示）单列；sendJudge 未送达恒 pending，pass≠闭环。
import type { NasaImagesCatalogCard } from './nasa-images-catalog-card';
import { judgeNasaBaweiInitial, type NasaBaweiDim } from './nasa-images-send-judge-pack';
import { validateNasaTrueReadback } from './nasa-images-true-readback';
import { validateNasaLicenseCheck } from './nasa-images-license-check';
export interface NasaBaweiVerdict { source: 'nasa-images'; cmd: 'CMD20261225254'; catalogSha256: string; dims: NasaBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeNasaBawei(card: NasaImagesCatalogCard, readback: unknown, license: unknown): NasaBaweiVerdict {
  const initial = judgeNasaBaweiInitial(card);
  const rb = validateNasaTrueReadback(card, readback);
  const lic = validateNasaLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-nasa_id refetch checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.nasaId).join(',')}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: `NASA media guidelines generally not subject to US copyright, educational/informational, attributionRequired=true, commercialAll=false pages sha=${lic.pages.map(p => p.sha256).join(',')}`, missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`nasa bawei fail: ${failedDims.join(',')}`);
  return { source: 'nasa-images', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
