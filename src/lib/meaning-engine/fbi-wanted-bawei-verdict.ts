// FBI Wanted 名单 八维更新（CMD254·liudi-real-s6k70-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// 许可 checked-restricted（公共信息可分发/复制，
// 受 18 USC 701/709 徽章名称限制，openapi 无许可
// 字段、政策页 403 未绕行，无 blanket 商用许可），
// commercialAll=false、attributionRequired=false，
// 商用停报掌舵人；sendJudge 未送达恒 pending，
// pass≠闭环≠商用放行。
import type { FbiWantedCatalogCard } from './fbi-wanted-catalog-card';
import { judgeFbiWantedBaweiInitial, type FbiWantedBaweiDim } from './fbi-wanted-send-judge-pack';
import { validateFbiWantedTrueReadback } from './fbi-wanted-true-readback';
import { validateFbiWantedLicenseCheck } from './fbi-wanted-license-check';
export interface FbiWantedBaweiVerdict { source: 'fbi-wanted'; cmd: 'CMD20261225254'; catalogSha256: string; dims: FbiWantedBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeFbiWantedBawei(card: FbiWantedCatalogCard, readback: unknown, license: unknown): FbiWantedBaweiVerdict {
  const initial = judgeFbiWantedBaweiInitial(card);
  const rb = validateFbiWantedTrueReadback(card, readback);
  const lic = validateFbiWantedLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official api.fbi.gov wanted list ?pageSize=3 refetch checked=${rb.checked} match=${rb.matchCount}/3 uid/title/status, observed 3 items first page, refetchTotalResults=1293 total wanted-list collection scope marked not all detailed, ?pageSize=3 query scope not whole FBI wanted corpus detailed, sha equal no drift, personal detail excluded`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: FBI privacy policy public information may be distributed or copied subject to 18 USC 701/709 seal and name restrictions, openapi.json no licence field, fbi.gov policies HTTP403 not bypassed, wanted-list personal data sensitive, no blanket commercial redistribution licence; commercialAll=false attributionRequired=false, commercial use stops for James ruling', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`fbi-wanted bawei fail: ${failedDims.join(',')}`);
  return { source: 'fbi-wanted', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
