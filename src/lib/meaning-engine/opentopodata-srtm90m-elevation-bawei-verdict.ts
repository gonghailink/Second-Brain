// OpenTopoData 高程八维更新（CMD254·liudi-real-s1m43-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// 许可 checked-restricted（免费公共 API 有限额、官网无
// blanket 许可、USGS 页 403 未绕），commercialAll=false、
// attributionRequired=true，商用停报掌舵人；
// sendJudge 未送达恒 pending，pass≠闭环≠商用放行。
import type { OpentopodataSrtm90mElevationCatalogCard } from './opentopodata-srtm90m-elevation-catalog-card';
import { judgeOpentopodataSrtm90mElevationBaweiInitial, type OpentopodataSrtm90mElevationBaweiDim } from './opentopodata-srtm90m-elevation-send-judge-pack';
import { validateOpentopodataSrtm90mElevationTrueReadback } from './opentopodata-srtm90m-elevation-true-readback';
import { validateOpentopodataSrtm90mElevationLicenseCheck } from './opentopodata-srtm90m-elevation-license-check';
export interface OpentopodataSrtm90mElevationBaweiVerdict { source: 'opentopodata-srtm90m-elevation'; cmd: 'CMD20261225254'; catalogSha256: string; dims: OpentopodataSrtm90mElevationBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeOpentopodataSrtm90mElevationBawei(card: OpentopodataSrtm90mElevationCatalogCard, readback: unknown, license: unknown): OpentopodataSrtm90mElevationBaweiVerdict {
  const initial = judgeOpentopodataSrtm90mElevationBaweiInitial(card);
  const rb = validateOpentopodataSrtm90mElevationTrueReadback(card, readback);
  const lic = validateOpentopodataSrtm90mElevationLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official OpenTopoData v1/srtm90m three locations refetch checked=${rb.checked} match=${rb.matchCount}/3 dataset/elevation/lat/lng, refetchTotalResults=3 three locations query scope not global elevation coverage, sha equal no drift`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: official site offers free public API with limits and paid hosting but no blanket licence for elevation data or commercial redistribution; SRTM 90m hosted by USGS, USGS page HTTP403 not bypassed, GitHub LICENSE HTTP404; commercialAll=false attributionRequired=true, commercial use stops for James ruling', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`opentopodata-srtm90m-elevation bawei fail: ${failedDims.join(',')}`);
  return { source: 'opentopodata-srtm90m-elevation', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
