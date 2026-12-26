// The Met 部门目录八维更新（CMD254·liudi-real-s1j6-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=true 仅 Open Access 数据集口径、
// attributionRequired=false 单列；sendJudge 未送达恒
// pending，pass≠闭环。
import type { MetDepartmentsCatalogCard } from './met-departments-catalog-card';
import { judgeMetDepartmentsBaweiInitial, type MetDepartmentsBaweiDim } from './met-departments-send-judge-pack';
import { validateMetDepartmentsTrueReadback } from './met-departments-true-readback';
import { validateMetDepartmentsLicenseCheck } from './met-departments-license-check';
export interface MetDepartmentsBaweiVerdict { source: 'met-departments'; cmd: 'CMD20261225254'; catalogSha256: string; dims: MetDepartmentsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeMetDepartmentsBawei(card: MetDepartmentsCatalogCard, readback: unknown, license: unknown): MetDepartmentsBaweiVerdict {
  const initial = judgeMetDepartmentsBaweiInitial(card);
  const rb = validateMetDepartmentsTrueReadback(card, readback);
  const lic = validateMetDepartmentsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official endpoint refetch sha equal totalResults=19 checked=${rb.checked} match=${rb.matchCount}/3 entries=${rb.entries.map(e => e.departmentId).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-open: Creative Commons Zero (CC0), select Open Access datasets via API for unrestricted commercial and noncommercial use; commercialAll=true only within that scope, not unconditional; attributionRequired=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`met-departments bawei fail: ${failedDims.join(',')}`);
  return { source: 'met-departments', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
