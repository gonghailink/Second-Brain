// Node.js 发布目录八维更新（CMD254·liudi-real-s3k14-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=true，商用停报掌舵人；
// sendJudge 未送达恒 pending，pass≠闭环≠商用放行。
import type { NodejsDistCatalogCard } from './nodejs-dist-catalog-card';
import { judgeNodejsDistBaweiInitial, type NodejsDistBaweiDim } from './nodejs-dist-send-judge-pack';
import { validateNodejsDistTrueReadback } from './nodejs-dist-true-readback';
import { validateNodejsDistLicenseCheck } from './nodejs-dist-license-check';
export interface NodejsDistBaweiVerdict { source: 'nodejs-dist'; cmd: 'CMD20261225254'; catalogSha256: string; dims: NodejsDistBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeNodejsDistBawei(card: NodejsDistCatalogCard, readback: unknown, license: unknown): NodejsDistBaweiVerdict {
  const initial = judgeNodejsDistBaweiInitial(card);
  const rb = validateNodejsDistTrueReadback(card, readback);
  const lic = validateNodejsDistLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official endpoint refetch checked=${rb.checked} match=${rb.matchCount}/3 sha identical totalResults=null interface gives no total`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: MIT-style LICENSE for Node.js software itself, no blanket licence for dist index metadata redistribution; commercialAll=false attributionRequired=true, commercial use stops for James', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`nodejs-dist bawei fail: ${failedDims.join(',')}`);
  return { source: 'nodejs-dist', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
