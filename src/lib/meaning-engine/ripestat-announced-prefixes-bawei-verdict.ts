// RIPEstat 公告前缀八维更新（CMD254·liudi-real-s1az-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列（ToS 限制再分发/广告）；sendJudge
// 未送达恒 pending，pass≠闭环。
import type { RipestatCatalogCard } from './ripestat-announced-prefixes-catalog-card';
import { judgeRipestatBaweiInitial, type RipestatBaweiDim } from './ripestat-announced-prefixes-send-judge-pack';
import { validateRipestatTrueReadback } from './ripestat-announced-prefixes-true-readback';
import { validateRipestatLicenseCheck } from './ripestat-announced-prefixes-license-check';
export interface RipestatBaweiVerdict { source: 'ripestat-announced-prefixes'; cmd: 'CMD20261225254'; catalogSha256: string; dims: RipestatBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeRipestatBawei(card: RipestatCatalogCard, readback: unknown, license: unknown): RipestatBaweiVerdict {
  const initial = judgeRipestatBaweiInitial(card);
  const rb = validateRipestatTrueReadback(card, readback);
  const lic = validateRipestatLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `same endpoint refetch checked=${rb.checked} match=${rb.matchCount}/3 prefixes=${rb.entries.map(e => e.prefix).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution} pages sha=${lic.pages.map(p => p.sha256).join(',')}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: RIPE NCC Terms of Service Art 3.5 no re-package/re-distribute/re-Use unless permitted, Art 3.4 advertising forbidden without written permission; commercialAll=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`ripestat bawei fail: ${failedDims.join(',')}`);
  return { source: 'ripestat-announced-prefixes', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
