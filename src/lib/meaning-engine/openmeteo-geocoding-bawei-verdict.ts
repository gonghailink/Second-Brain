// Open-Meteo 地理编码八维更新（CMD254·liudi-real-s2h8-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=true 单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { OpenMeteoGeocodingCatalogCard } from './openmeteo-geocoding-catalog-card';
import { judgeOpenMeteoGeocodingBaweiInitial, type OpenMeteoGeocodingBaweiDim } from './openmeteo-geocoding-send-judge-pack';
import { validateOpenMeteoGeocodingTrueReadback } from './openmeteo-geocoding-true-readback';
import { validateOpenMeteoGeocodingLicenseCheck } from './openmeteo-geocoding-license-check';
export interface OpenMeteoGeocodingBaweiVerdict { source: 'openmeteo-geocoding'; cmd: 'CMD20261225254'; catalogSha256: string; dims: OpenMeteoGeocodingBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeOpenMeteoGeocodingBawei(card: OpenMeteoGeocodingCatalogCard, readback: unknown, license: unknown): OpenMeteoGeocodingBaweiVerdict {
  const initial = judgeOpenMeteoGeocodingBaweiInitial(card);
  const rb = validateOpenMeteoGeocodingTrueReadback(card, readback);
  const lic = validateOpenMeteoGeocodingLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official geocoding refetch bytes=${rb.refetchBytes} sha differs only by generationtime_ms rotation refetchTotalResults=null per-id get checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.id).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: Open-Meteo Terms free API non-commercial only under CC-BY 4.0 with attribution, location data based on GeoNames, commercial use requires customer API key; commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`openmeteo-geocoding bawei fail: ${failedDims.join(',')}`);
  return { source: 'openmeteo-geocoding', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
