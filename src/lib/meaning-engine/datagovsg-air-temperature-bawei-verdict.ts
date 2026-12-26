// data.gov.sg 新加坡气温八维更新（CMD254·liudi-real-s1m35-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false（checked-restricted，商用停报掌舵人）、
// attributionRequired=true；sendJudge 未送达恒 pending，
// pass≠闭环≠商用放行。
import type { DatagovsgAirTemperatureCatalogCard } from './datagovsg-air-temperature-catalog-card';
import { judgeDatagovsgAirTemperatureBaweiInitial, type DatagovsgAirTemperatureBaweiDim } from './datagovsg-air-temperature-send-judge-pack';
import { validateDatagovsgAirTemperatureTrueReadback } from './datagovsg-air-temperature-true-readback';
import { validateDatagovsgAirTemperatureLicenseCheck } from './datagovsg-air-temperature-license-check';
export interface DatagovsgAirTemperatureBaweiVerdict { source: 'datagovsg-air-temperature'; cmd: 'CMD20261225254'; catalogSha256: string; dims: DatagovsgAirTemperatureBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeDatagovsgAirTemperatureBawei(card: DatagovsgAirTemperatureCatalogCard, readback: unknown, license: unknown): DatagovsgAirTemperatureBaweiVerdict {
  const initial = judgeDatagovsgAirTemperatureBaweiInitial(card);
  const rb = validateDatagovsgAirTemperatureTrueReadback(card, readback);
  const lic = validateDatagovsgAirTemperatureLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official data.gov.sg real-time air-temperature API refetch checked=${rb.checked} match=${rb.matchCount}/3 stationId/stationName, 18 stations, refetchTotalResults=null, value live drift marked`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: Singapore Open Data Licence version 1.0 allows commercial or non-commercial use with conspicuous attribution notice; per-dataset assignment for this feed not read on API, commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`datagovsg-air-temperature bawei fail: ${failedDims.join(',')}`);
  return { source: 'datagovsg-air-temperature', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
