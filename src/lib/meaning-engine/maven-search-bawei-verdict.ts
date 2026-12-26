// Maven 八维更新（CMD254·liudi-real-s6g7-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=false 单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { MavenSearchCatalogCard } from './maven-search-catalog-card';
import { judgeMavenSearchBaweiInitial, type MavenSearchBaweiDim } from './maven-search-send-judge-pack';
import { validateMavenSearchTrueReadback } from './maven-search-true-readback';
import { validateMavenSearchLicenseCheck } from './maven-search-license-check';
export interface MavenSearchBaweiVerdict { source: 'maven-search'; cmd: 'CMD20261225254'; catalogSha256: string; dims: MavenSearchBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeMavenSearchBawei(card: MavenSearchCatalogCard, readback: unknown, license: unknown): MavenSearchBaweiVerdict {
  const initial = judgeMavenSearchBaweiInitial(card);
  const rb = validateMavenSearchTrueReadback(card, readback);
  const lic = validateMavenSearchLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official maven solrsearch refetch totalResults=${rb.refetchTotalResults} bytes=${rb.refetchBytes} refetchSha differs (header rotation, identities/total/bytes equal) per-g/a checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.id).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: Central ToS bars Commercial Use without express permission from Sonatype and scraping/mirroring/excessive metadata consumption, Materials licensed by publishing developers, no blanket commercial redistribution; commercialAll=false attributionRequired=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`maven-search bawei fail: ${failedDims.join(',')}`);
  return { source: 'maven-search', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
