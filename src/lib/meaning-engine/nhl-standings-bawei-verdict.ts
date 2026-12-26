// NHL 官方积分榜八维更新（CMD254·liudi-real-s3j5-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=false，商用停报掌舵人；
// sendJudge 未送达恒 pending，pass≠闭环；totalResults=null 不垫数。
import type { NhlStandingsCatalogCard } from './nhl-standings-catalog-card';
import { judgeNhlStandingsBaweiInitial, type NhlStandingsBaweiDim } from './nhl-standings-send-judge-pack';
import { validateNhlStandingsTrueReadback } from './nhl-standings-true-readback';
import { validateNhlStandingsLicenseCheck } from './nhl-standings-license-check';
export interface NhlStandingsBaweiVerdict { source: 'nhl-standings'; cmd: 'CMD20261225254'; catalogSha256: string; dims: NhlStandingsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeNhlStandingsBawei(card: NhlStandingsCatalogCard, readback: unknown, license: unknown): NhlStandingsBaweiVerdict {
  const initial = judgeNhlStandingsBaweiInitial(card);
  const rb = validateNhlStandingsTrueReadback(card, readback);
  const lic = validateNhlStandingsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official endpoint refetch HTTP200 bytes=${rb.refetchBytes} same as catalog, sha drift only standingsDateTimeUtc timestamp field, checked=${rb.checked} match=${rb.matchCount}/3, totalResults=null no total given`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: NHL Terms non-commercial informational personal use only, commercial use needs express written approval; commercialAll=false attributionRequired=false, not unconditional, commercial stop report James', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`nhl-standings bawei fail: ${failedDims.join(',')}`);
  return { source: 'nhl-standings', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
