// 意义引擎第二百一十二门 YGOPRODeck 卡牌目录真链总装核
// (CMD254·liudi-real-s6k91-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(149694341 | 80181649 | 34541863)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;许可 checked-restricted
// (free Yu-Gi-Oh! API public consumption、限速、勿热链图片,
// Yu-Gi-Oh! 信息 copyright 4K Media/Konami、本站非关联未获背书,
// 其余内容 © YGOPRODeck,未给 blanket 商用再分发许可),
// commercialAll=false、attributionRequired=false,商用停报掌舵人;
// meta.total_rows=14752 为接口卡牌总数口径,num=3 查询量,
// 样本前三非全部明细;样本只收 id/name/type,
// 不收 desc/card_images/card_prices 明细。
// 真读 done=复抓同字节 5665B 同哈希无漂移、id/name/type match 3/3,
// 不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateYgoprodeckCardsCatalogCard, type YgoprodeckCardsCatalogCard,
} from './ygoprodeck-cards-catalog-card';
import {
  buildYgoprodeckCardsSendJudgePack, judgeYgoprodeckCardsBaweiInitial,
  type YgoprodeckCardsSendJudgePack, type YgoprodeckCardsBaweiDim,
} from './ygoprodeck-cards-send-judge-pack';
import { judgeYgoprodeckCardsBawei } from './ygoprodeck-cards-bawei-verdict';
import {
  validateYgoprodeckCardsTrueReadback, type YgoprodeckCardsTrueReadback,
} from './ygoprodeck-cards-true-readback';
import {
  validateYgoprodeckCardsLicenseCheck, type YgoprodeckCardsLicenseCheck,
} from './ygoprodeck-cards-license-check';

export type YgoprodeckCardsChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface YgoprodeckCardsChainStage {
  stage: string; state: YgoprodeckCardsChainStageState; evidence: string; pending: string | null;
}
export interface YgoprodeckCardsChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: YgoprodeckCardsBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface YgoprodeckCardsTrueChain {
  source: 'ygoprodeck-cards'; kind: 'ygoprodeck-cards-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: number[];
  stages: YgoprodeckCardsChainStage[];
  sendJudgePack: YgoprodeckCardsSendJudgePack;
  bawei: YgoprodeckCardsChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface YgoprodeckCardsTrueChainInput {
  catalog: YgoprodeckCardsCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleYgoprodeckCardsTrueChain(
  input: YgoprodeckCardsTrueChainInput,
): YgoprodeckCardsTrueChain {
  const card = validateYgoprodeckCardsCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildYgoprodeckCardsSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: YgoprodeckCardsTrueReadback | null = input.readback === undefined
    ? null : validateYgoprodeckCardsTrueReadback(card, input.readback);
  const lic: YgoprodeckCardsLicenseCheck | null = input.license === undefined
    ? null : validateYgoprodeckCardsLicenseCheck(sha, input.license);
  let bawei: YgoprodeckCardsChainBawei;
  if (rb && lic) {
    const v = judgeYgoprodeckCardsBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeYgoprodeckCardsBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('ygoprodeck-cards true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: YgoprodeckCardsChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(meta.total_rows接口卡牌总数口径、num=3查询量、样本前三非全部明细) sample=${pack.catalog.sampleCount} entries=${pack.entries.map((e) => e.name).join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.name).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,free API public consumption,Yu-Gi-Oh! 信息 copyright 4K Media/Konami、本站非关联未获背书、其余内容 © YGOPRODeck,未给 blanket 商用再分发许可,commercialAll=false attributionRequired=false,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'ygoprodeck-cards', kind: 'ygoprodeck-cards-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
