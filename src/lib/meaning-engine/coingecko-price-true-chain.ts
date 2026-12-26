// 意义引擎第四十三门 CoinGecko 加密资产价格真链总装核（CMD254·liudi-real-s6ba-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 coinId 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false 恒定——
// 免费无钥匙 API 不含商用权,商用须付费计划(停报掌舵人),再分发/转售
// 不含须 Enterprise 定制许可,attributionRequired=true(公开显示须显著
// 署名 Data powered by Coingecko),不冒充已售卖/已验收;
// totalResults=null 为响应不回总数口径,非全部加密资产;
// 价格为抓取时刻快照非投资建议,真读 usdDrift 如实登记不藏。
// 真读 done=逐 coinId simple/price 真抓身份 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateCoingeckoPriceCatalogCard,
  type CoingeckoPriceCatalogCard,
} from './coingecko-price-catalog-card';
import {
  buildCoingeckoPriceSendJudgePack, judgeCoingeckoPriceBaweiInitial,
  type CoingeckoPriceSendJudgePack, type CoingeckoPriceBaweiDim,
} from './coingecko-price-send-judge-pack';
import { judgeCoingeckoPriceBawei } from './coingecko-price-bawei-verdict';
import {
  validateCoingeckoPriceTrueReadback,
  type CoingeckoPriceTrueReadback,
} from './coingecko-price-true-readback';
import {
  validateCoingeckoPriceLicenseCheck,
  type CoingeckoPriceLicenseCheck,
} from './coingecko-price-license-check';

export type CoingeckoPriceChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface CoingeckoPriceChainStage {
  stage: string; state: CoingeckoPriceChainStageState; evidence: string; pending: string | null;
}
export interface CoingeckoPriceChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: CoingeckoPriceBaweiDim[];
  commercialAll: false; attributionRequired: true; catalogSha256: string;
}
export interface CoingeckoPriceTrueChain {
  source: 'coingecko-price'; kind: 'coingecko-price-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: CoingeckoPriceChainStage[];
  sendJudgePack: CoingeckoPriceSendJudgePack;
  bawei: CoingeckoPriceChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: true;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface CoingeckoPriceTrueChainInput {
  catalog: CoingeckoPriceCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleCoingeckoPriceTrueChain(
  input: CoingeckoPriceTrueChainInput,
): CoingeckoPriceTrueChain {
  const card = validateCoingeckoPriceCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildCoingeckoPriceSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: CoingeckoPriceTrueReadback | null = input.readback === undefined
    ? null : validateCoingeckoPriceTrueReadback(card, input.readback);
  const lic: CoingeckoPriceLicenseCheck | null = input.license === undefined
    ? null : validateCoingeckoPriceLicenseCheck(sha, input.license);
  let bawei: CoingeckoPriceChainBawei;
  if (rb && lic) {
    const v = judgeCoingeckoPriceBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeCoingeckoPriceBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,署名义务恒 true
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('coingecko-price true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: CoingeckoPriceChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=null(响应不回总数非全部加密资产) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-coinId simple/price checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} coins=${rb.entries.map((e) => `${e.coinId}:$${e.catalogUsd}->$${e.usd}(drift${e.usdDrift >= 0 ? '+' : ''}${e.usdDrift})`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 coinId 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:免费无钥匙 API 不含商用权,commercialAll=false,商用须付费计划停报掌舵人,再分发/转售不含须 Enterprise 定制许可,attributionRequired=true']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'coingecko-price', kind: 'coingecko-price-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: true,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
