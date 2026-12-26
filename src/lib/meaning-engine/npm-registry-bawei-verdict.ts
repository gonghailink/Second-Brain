// npm Registry 八维更新（CMD254·liudi-real-s3as-1225）：真读+机构+
// 许可补维齐，8pass/0pending verdict pass。commercialAll=false
// 单列（无一揽子商用再分发许可，样本 MIT 须署名）；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { NpmCatalogCard } from './npm-registry-catalog-card';
import { judgeNpmBaweiInitial, type NpmBaweiDim } from './npm-registry-send-judge-pack';
import { validateNpmTrueReadback } from './npm-registry-true-readback';
import { validateNpmLicenseCheck } from './npm-registry-license-check';
export interface NpmBaweiVerdict { source: 'npm-registry'; cmd: 'CMD20261225254'; catalogSha256: string; dims: NpmBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeNpmBawei(card: NpmCatalogCard, readback: unknown, license: unknown): NpmBaweiVerdict {
  const initial = judgeNpmBaweiInitial(card);
  const rb = validateNpmTrueReadback(card, readback);
  const lic = validateNpmLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-package /latest checked=${rb.checked} match=${rb.matchCount}/3 packages=${rb.entries.map(e => `${e.name}@${e.version}`).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution} pages sha=${lic.pages.map(p => p.sha256).join(',')}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: npm Open Source Terms, no blanket commercial redistribution, sample packages MIT with notice; commercialAll=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`npm bawei fail: ${failedDims.join(',')}`);
  return { source: 'npm-registry', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
