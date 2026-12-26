// ORCID 八维更新（CMD254·liudi-real-s6bl-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=true 单列仅公开 Record Data 范围；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { OrcidCatalogCard } from './orcid-expanded-search-catalog-card';
import { judgeOrcidBaweiInitial, type OrcidBaweiDim } from './orcid-expanded-search-send-judge-pack';
import { validateOrcidTrueReadback } from './orcid-expanded-search-true-readback';
import { validateOrcidLicenseCheck } from './orcid-expanded-search-license-check';
export interface OrcidBaweiVerdict { source: 'orcid-expanded-search'; cmd: 'CMD20261225254'; catalogSha256: string; dims: OrcidBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeOrcidBawei(card: OrcidCatalogCard, readback: unknown, license: unknown): OrcidBaweiVerdict {
  const initial = judgeOrcidBaweiInitial(card);
  const rb = validateOrcidTrueReadback(card, readback);
  const lic = validateOrcidLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-iD official record refetch checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.orcidId).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: Terms of Use grant commercial use of public Record Data; Public Data File under CC0 1.0 Universal; commercialAll=true public Record Data scope only, linked materials/marks excluded', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`orcid bawei fail: ${failedDims.join(',')}`);
  return { source: 'orcid-expanded-search', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
