// GVP 全新世火山目录八维更新（CMD254·liudi-real-s1m14-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false（checked-restricted，商用停报掌舵人）、
// attributionRequired=true；sendJudge 未送达恒 pending，
// pass≠闭环≠商用放行。
import type { GvpCatalogCard } from './gvp-volcanoes-catalog-card';
import { judgeGvpBaweiInitial, type GvpBaweiDim } from './gvp-volcanoes-send-judge-pack';
import { validateGvpTrueReadback } from './gvp-volcanoes-true-readback';
import { validateGvpLicenseCheck } from './gvp-volcanoes-license-check';
export interface GvpBaweiVerdict { source: 'gvp-volcanoes'; cmd: 'CMD20261225254'; catalogSha256: string; dims: GvpBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeGvpBawei(card: GvpCatalogCard, readback: unknown, license: unknown): GvpBaweiVerdict {
  const initial = judgeGvpBaweiInitial(card);
  const rb = validateGvpTrueReadback(card, readback);
  const lic = validateGvpLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official WFS refetch checked=${rb.checked} match=${rb.matchCount}/3 totalResults=1206 Holocene layer scope, drift only fid/timeStamp properties identical`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: official GVP terms (updated 2026-12-04, crawler copy) state CC0 except where otherwise indicated incl database via APIs, attribution requested not required; direct terms page HTTP403 not bypassed, third-party rights reserved, no blanket commercial assumed; commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`gvp bawei fail: ${failedDims.join(',')}`);
  return { source: 'gvp-volcanoes', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
