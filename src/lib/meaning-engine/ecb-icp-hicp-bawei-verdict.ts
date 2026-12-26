// ECB 欧元区 HICP 通胀八维更新（CMD254·liudi-real-s6k42-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false（checked-restricted，商用停报掌舵人）、
// attributionRequired=true；sendJudge 未送达恒 pending，
// pass≠闭环≠商用放行。
import type { EcbIcpHicpCatalogCard } from './ecb-icp-hicp-catalog-card';
import { judgeEcbIcpHicpBaweiInitial, type EcbIcpHicpBaweiDim } from './ecb-icp-hicp-send-judge-pack';
import { validateEcbIcpHicpTrueReadback } from './ecb-icp-hicp-true-readback';
import { validateEcbIcpHicpLicenseCheck } from './ecb-icp-hicp-license-check';
export interface EcbIcpHicpBaweiVerdict { source: 'ecb-icp-hicp'; cmd: 'CMD20261225254'; catalogSha256: string; dims: EcbIcpHicpBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeEcbIcpHicpBawei(card: EcbIcpHicpCatalogCard, readback: unknown, license: unknown): EcbIcpHicpBaweiVerdict {
  const initial = judgeEcbIcpHicpBaweiInitial(card);
  const rb = validateEcbIcpHicpTrueReadback(card, readback);
  const lic = validateEcbIcpHicpLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official ECB Data Portal SDMX API refetch checked=${rb.checked} match=${rb.matchCount}/3 refetchTotalResults=5 (2025-08..2025-12 range scope), same bytes/sha no drift`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: official Disclaimer & Copyright page allows free use of information obtained directly from the ECB website provided it appears accurately and the ECB must be cited as the source; sold documents must inform buyers the information may be obtained free of charge and modifications must be stated, commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`ecb-icp-hicp bawei fail: ${failedDims.join(',')}`);
  return { source: 'ecb-icp-hicp', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
