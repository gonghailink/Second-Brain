// 意义引擎第一百一一门 Scryfall 卡牌检索真链总装核（CMD254·liudi-real-s3d9-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 id 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,官方 API 文档载卡牌数据依 Wizards of the Coast
// Fan Content Policy 免费提供,用于 Magic 软件/研究/社区内容;不得
// paywall Scryfall 数据、不得简单转包/再发布/代理数据且软件须创造
// 附加价值、不得暗示 Scryfall 背书;Magic: The Gathering 文字与图形
// 信息版权归 Wizards of the Coast, LLC;无一揽子商用再分发声明,
// 商用停报掌舵人),attributionRequired=false(数据署名无强制,画师/
// 版权规则针对图片,样本不收图片);totalResults=287 为 total_cards、
// q=dragon&unique=cards 查询口径,样本为第一页前三条,非全部匹配卡
// 明细;样本只收 id/name/set/rarity/typeLine/manaCost,不收 oracle
// 文本/价格/图片 URI/合法性/画师。真读 done=逐 id 官方 /cards/{id}
// 真抓 match 3/3,清单复抓 sha 与目录卡全等,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真
// 送达前恒 false,不垫数、不自销账。
import {
  validateScryfallCardsSearchCatalogCard, type ScryfallCardsSearchCatalogCard,
} from './scryfall-cards-search-catalog-card';
import {
  buildScryfallCardsSearchSendJudgePack, judgeScryfallCardsSearchBaweiInitial,
  type ScryfallCardsSearchSendJudgePack, type ScryfallCardsSearchBaweiDim,
} from './scryfall-cards-search-send-judge-pack';
import { judgeScryfallCardsSearchBawei } from './scryfall-cards-search-bawei-verdict';
import {
  validateScryfallCardsSearchTrueReadback, type ScryfallCardsSearchTrueReadback,
} from './scryfall-cards-search-true-readback';
import {
  validateScryfallCardsSearchLicenseCheck, type ScryfallCardsSearchLicenseCheck,
} from './scryfall-cards-search-license-check';

export type ScryfallCardsSearchChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface ScryfallCardsSearchChainStage {
  stage: string; state: ScryfallCardsSearchChainStageState; evidence: string; pending: string | null;
}
export interface ScryfallCardsSearchChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: ScryfallCardsSearchBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface ScryfallCardsSearchTrueChain {
  source: 'scryfall-cards-search'; kind: 'scryfall-cards-search-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: ScryfallCardsSearchChainStage[];
  sendJudgePack: ScryfallCardsSearchSendJudgePack;
  bawei: ScryfallCardsSearchChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface ScryfallCardsSearchTrueChainInput {
  catalog: ScryfallCardsSearchCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleScryfallCardsSearchTrueChain(
  input: ScryfallCardsSearchTrueChainInput,
): ScryfallCardsSearchTrueChain {
  const card = validateScryfallCardsSearchCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildScryfallCardsSearchSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: ScryfallCardsSearchTrueReadback | null = input.readback === undefined
    ? null : validateScryfallCardsSearchTrueReadback(card, input.readback);
  const lic: ScryfallCardsSearchLicenseCheck | null = input.license === undefined
    ? null : validateScryfallCardsSearchLicenseCheck(sha, input.license);
  let bawei: ScryfallCardsSearchChainBawei;
  if (rb && lic) {
    const v = judgeScryfallCardsSearchBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeScryfallCardsSearchBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false;署名义务未核不假设
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('scryfall-cards-search true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: ScryfallCardsSearchChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(total_cards q=dragon unique=cards查询口径,样本第一页前三条非全部匹配卡明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-id checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.id).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 id 官方 /cards/{id} 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(卡牌数据依 Wizards of the Coast Fan Content Policy 免费提供,不得 paywall/简单转包再发布代理 Scryfall 数据,无一揽子商用再分发声明,商用停报掌舵人),attributionRequired=false(数据署名无强制)']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'scryfall-cards-search', kind: 'scryfall-cards-search-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
