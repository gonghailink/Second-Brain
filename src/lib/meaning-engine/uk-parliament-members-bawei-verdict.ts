// UK Parliament Members 八维更新（CMD254·liudi-real-s6av-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=true 单列（仅本源 Open Parliament Licence v3.0
// 范围、须署名、personal data 等豁免不含）；sendJudge 未送达恒
// pending，pass≠闭环。
import type { UkParliamentMembersCatalogCard } from './uk-parliament-members-catalog-card';
import { judgeUkParliamentMembersBaweiInitial, type UkParliamentMembersBaweiDim } from './uk-parliament-members-send-judge-pack';
import { validateUkParliamentMembersTrueReadback } from './uk-parliament-members-true-readback';
import { validateUkParliamentMembersLicenseCheck } from './uk-parliament-members-license-check';
export interface UkParliamentMembersBaweiVerdict { source: 'uk-parliament-members'; cmd: 'CMD20261225254'; catalogSha256: string; dims: UkParliamentMembersBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeUkParliamentMembersBawei(card: UkParliamentMembersCatalogCard, readback: unknown, license: unknown): UkParliamentMembersBaweiVerdict {
  const initial = judgeUkParliamentMembersBaweiInitial(card);
  const rb = validateUkParliamentMembersTrueReadback(card, readback);
  const lic = validateUkParliamentMembersLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-member /api/Members/{id} checked=${rb.checked} match=${rb.matchCount}/3 members=${rb.entries.map(e => `${e.id}:${e.nameDisplayAs}`).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution} pages sha=${lic.pages.map(p => p.sha256).join(',')}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: Open Parliament Licence v3.0, exploit commercially and non-commercially, attribution Contains Parliamentary information licensed under the Open Parliament Licence v3.0.; commercialAll=true source-only', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`uk-parliament bawei fail: ${failedDims.join(',')}`);
  return { source: 'uk-parliament-members', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
