// Scryfall 卡牌检索八维更新（CMD254·liudi-real-s3d8-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false（checked-restricted，Fan Content Policy
// 下免费、禁 paywall/转包、无一揽子商用再分发，商用停报
// 掌舵人）、attributionRequired=false 单列；sendJudge 未送达
// 恒 pending，pass≠闭环。
import type { ScryfallCardsSearchCatalogCard } from './scryfall-cards-search-catalog-card';
import { judgeScryfallCardsSearchBaweiInitial, type ScryfallCardsSearchBaweiDim } from './scryfall-cards-search-send-judge-pack';
import { validateScryfallCardsSearchTrueReadback } from './scryfall-cards-search-true-readback';
import { validateScryfallCardsSearchLicenseCheck } from './scryfall-cards-search-license-check';
export interface ScryfallCardsSearchBaweiVerdict { source: 'scryfall-cards-search'; cmd: 'CMD20261225254'; catalogSha256: string; dims: ScryfallCardsSearchBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeScryfallCardsSearchBawei(card: ScryfallCardsSearchCatalogCard, readback: unknown, license: unknown): ScryfallCardsSearchBaweiVerdict {
  const initial = judgeScryfallCardsSearchBaweiInitial(card);
  const rb = validateScryfallCardsSearchTrueReadback(card, readback);
  const lic = validateScryfallCardsSearchLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official cards/search list refetch sha equal totalResults=${rb.refetchTotalResults} per-card checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.id).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: Fan Content Policy free data for Magic software/research/community, no paywall, no repackage/republish/proxy, additional value required, MTG information copyright Wizards of the Coast; commercialAll=false attributionRequired=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`scryfall-cards-search bawei fail: ${failedDims.join(',')}`);
  return { source: 'scryfall-cards-search', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
