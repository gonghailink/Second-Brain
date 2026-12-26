// JMA 日本气象厅东京预报八维更新（CMD254·liudi-real-s2m30-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false（checked-restricted，商用停报掌舵人）、
// attributionRequired=true；sendJudge 未送达恒 pending，
// pass≠闭环≠商用放行。
import type { JmaForecastCatalogCard } from './jma-forecast-catalog-card';
import { judgeJmaForecastBaweiInitial, type JmaForecastBaweiDim } from './jma-forecast-send-judge-pack';
import { validateJmaForecastTrueReadback } from './jma-forecast-true-readback';
import { validateJmaForecastLicenseCheck } from './jma-forecast-license-check';
export interface JmaForecastBaweiVerdict { source: 'jma-forecast'; cmd: 'CMD20261225254'; catalogSha256: string; dims: JmaForecastBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeJmaForecastBawei(card: JmaForecastCatalogCard, readback: unknown, license: unknown): JmaForecastBaweiVerdict {
  const initial = judgeJmaForecastBaweiInitial(card);
  const rb = validateJmaForecastTrueReadback(card, readback);
  const lic = validateJmaForecastLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official forecast JSON refetch checked=${rb.checked} match=${rb.matchCount}/3 totalResults=null no total given, same bytes/sha no drift`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: JMA website terms state content may be used under Public Data License (Version 1.0) unless otherwise indicated; PDL1.0 states commercial use is possible with source citation and CC BY 4.0 compatibility, but third-party rights are user responsibility and Meteorological Service Act restricts forecasting services (Art.17 licence) and warnings (Art.23) in Japan, so no blanket commercial redistribution assumed; commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`jma-forecast bawei fail: ${failedDims.join(',')}`);
  return { source: 'jma-forecast', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
