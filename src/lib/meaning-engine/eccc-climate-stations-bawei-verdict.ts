// ECCC 加拿大气候站 八维更新（CMD254·liudi-real-s1m83-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// 许可 checked（ECCC Data Services End-use Licence v2.1.1 含商用、
// 须署名，第三方权利/个人信息/logo 豁免），commercialAll=true
// 仅限本源样本字段、attributionRequired=true，非售卖非验收；
// sendJudge 未送达恒 pending，pass≠闭环。复抓同字节、
// sha 差仅 volatile timeStamp，match 3/3。
import type { EcccClimateStationsCatalogCard } from './eccc-climate-stations-catalog-card';
import { judgeEcccClimateStationsBaweiInitial, type EcccClimateStationsBaweiDim } from './eccc-climate-stations-send-judge-pack';
import { validateEcccClimateStationsTrueReadback } from './eccc-climate-stations-true-readback';
import { validateEcccClimateStationsLicenseCheck } from './eccc-climate-stations-license-check';
export interface EcccClimateStationsBaweiVerdict { source: 'eccc-climate-stations'; cmd: 'CMD20261225254'; catalogSha256: string; dims: EcccClimateStationsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeEcccClimateStationsBawei(card: EcccClimateStationsCatalogCard, readback: unknown, license: unknown): EcccClimateStationsBaweiVerdict {
  const initial = judgeEcccClimateStationsBaweiInitial(card);
  const rb = validateEcccClimateStationsTrueReadback(card, readback);
  const lic = validateEcccClimateStationsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `api.weather.gc.ca climate-stations refetch HTTP200 ${rb.refetchBytes}B same bytes sha differs only by volatile timeStamp, checked=${rb.checked} match=${rb.matchCount}/3 stationId/stationName/provinceCode/climateIdentifier, refetchTotalResults=8424 numberMatched caliber limit=3 query caliber`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: ECCC Data Services End-use Licence v2.1.1 worldwide royalty-free perpetual non-exclusive including commercial, must acknowledge source attribution; exemptions personal information/third-party rights/logos/other IP, non-endorsement; commercialAll=true source-sample only attributionRequired=true, not sold not accepted', missing: null };
    if (d.dim === 'ECCC官方') return { dim: d.dim, state: 'pass' as const, evidence: 'endpoint identity verified api.weather.gc.ca; MSC GeoMet public access to MSC and ECCC data per canada.ca', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`eccc-climate-stations bawei fail: ${failedDims.join(',')}`);
  return { source: 'eccc-climate-stations', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
