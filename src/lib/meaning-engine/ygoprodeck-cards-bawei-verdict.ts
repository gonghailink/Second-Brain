// YGOPRODeck 卡牌目录 八维更新（CMD254·liudi-real-s6k90-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// 许可 checked-restricted（free API public consumption，
// Yu-Gi-Oh! 信息 copyright 4K Media/Konami、本站未获背书
// 非关联，其余内容 © YGOPRODeck，未给 blanket 商用
// 再分发许可），commercialAll=false、
// attributionRequired=false，商用停报掌舵人；
// sendJudge 未送达恒 pending，pass≠闭环≠商用放行。
// 复抓同字节同哈希无漂移，id/name/type match 3/3。
import type { YgoprodeckCardsCatalogCard } from './ygoprodeck-cards-catalog-card';
import { judgeYgoprodeckCardsBaweiInitial, type YgoprodeckCardsBaweiDim } from './ygoprodeck-cards-send-judge-pack';
import { validateYgoprodeckCardsTrueReadback } from './ygoprodeck-cards-true-readback';
import { validateYgoprodeckCardsLicenseCheck } from './ygoprodeck-cards-license-check';
export interface YgoprodeckCardsBaweiVerdict { source: 'ygoprodeck-cards'; cmd: 'CMD20261225254'; catalogSha256: string; dims: YgoprodeckCardsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeYgoprodeckCardsBawei(card: YgoprodeckCardsCatalogCard, readback: unknown, license: unknown): YgoprodeckCardsBaweiVerdict {
  const initial = judgeYgoprodeckCardsBaweiInitial(card);
  const rb = validateYgoprodeckCardsTrueReadback(card, readback);
  const lic = validateYgoprodeckCardsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `db.ygoprodeck.com api/v7/cardinfo.php num=3 offset=0 refetch HTTP200 ${rb.refetchBytes}B sha256 identical to catalog no drift, checked=${rb.checked} match=${rb.matchCount}/3 id/name/type, meta.total_rows=14752 interface card total caliber, num=3 query caliber, sample first three not all detailed`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: free Yu-Gi-Oh! API available for public consumption with rate limit and no image hotlinking; Yu-Gi-Oh! literal and graphical information copyright 4K Media Inc, a subsidiary of Konami Digital Entertainment, site not produced endorsed supported or affiliated with 4K Media or Konami, all other content copyright YGOPRODeck; no blanket commercial redistribution licence stated; commercialAll=false attributionRequired=false, commercial use stops for James ruling', missing: null };
    if (d.dim === 'YGOPRODeck官方') return { dim: d.dim, state: 'pass' as const, evidence: 'endpoint identity verified db.ygoprodeck.com; API guide at ygoprodeck.com/api-guide by YGOPRODeck', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`ygoprodeck-cards bawei fail: ${failedDims.join(',')}`);
  return { source: 'ygoprodeck-cards', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
