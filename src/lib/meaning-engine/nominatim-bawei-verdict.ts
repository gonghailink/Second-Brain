// Nominatim 八维更新（CMD254·liudi-real-s1ar-1225）：真读+机构+许可
// 补维齐，8pass/0pending verdict pass。commercialAll=false（ODbL
// share-alike+署名+Nominatim 限速/商用访问可撤回）；place_id 2/3
// 漂移明标；sendJudge 未送达恒 pending，pass≠闭环。
import type { NominatimCatalogCard } from './nominatim-catalog-card';
import { judgeNominatimBaweiInitial, type NominatimBaweiDim } from './nominatim-send-judge-pack';
import { validateNominatimTrueReadback } from './nominatim-true-readback';
import { validateNominatimLicenseCheck } from './nominatim-license-check';
export interface NominatimBaweiVerdict { source: 'nominatim'; cmd: 'CMD20261225254'; catalogSha256: string; dims: NominatimBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeNominatimBawei(card: NominatimCatalogCard, readback: unknown, license: unknown): NominatimBaweiVerdict {
  const initial = judgeNominatimBaweiInitial(card);
  const rb = validateNominatimTrueReadback(card, readback);
  const lic = validateNominatimLicenseCheck(card.sha256, license);
  const drift = rb.entries.filter(e => e.placeIdDrift).length;
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-osmId lookup checked=${rb.checked} stable-field match=${rb.matchCount}/3 osm=${rb.entries.map(e => `${e.osmType}/${e.osmId}`).join(',')} placeIdDrift=${drift}/3 recorded`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution} pages sha=${lic.pages.map(p => p.sha256).join(',')}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: ODbL 1.0 credit+share-alike, Nominatim policy max 1 request/second/no heavy use/commercial access may be withdrawn; commercialAll=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`nominatim bawei fail: ${failedDims.join(',')}`);
  return { source: 'nominatim', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
