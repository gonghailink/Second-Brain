// 意义引擎第一百二十九门 Kraken 公开行情真链总装核（CMD254·liudi-real-s6j5-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与交易对序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,Kraken Terms 明示 Our Content 不得商业利用/
// 向第三方提供,他用须事先许可,无一揽子商用再分发声明),
// attributionRequired=false(条款未明示署名要求),商用停报掌舵人,
// 不冒充已售卖/已验收;totalResults=null(接口未给总数不垫数,
// Ticker?pair=XBTUSD,ETHUSD,SOLUSD 查询三对口径,样本三对非全部
// 交易对明细);样本只收 pair/askPrice/bidPrice/lastPrice/volume24h/
// trades24h/low24h/high24h/openPrice,a/b/c/v/p/t/l/h/o 明细不收。
// 真读 done=官方端点复抓 pair 身份 match 3/3+lastPriceDrift 逐条
// 如实登记(实时快照必然漂移,非投资建议),不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateKrakenTickerCatalogCard, type KrakenTickerCatalogCard,
} from './kraken-ticker-catalog-card';
import {
  buildKrakenTickerSendJudgePack, judgeKrakenTickerBaweiInitial,
  type KrakenTickerSendJudgePack, type KrakenTickerBaweiDim,
} from './kraken-ticker-send-judge-pack';
import { judgeKrakenTickerBawei } from './kraken-ticker-bawei-verdict';
import {
  validateKrakenTickerTrueReadback, type KrakenTickerTrueReadback,
} from './kraken-ticker-true-readback';
import {
  validateKrakenTickerLicenseCheck, type KrakenTickerLicenseCheck,
} from './kraken-ticker-license-check';

export type KrakenTickerChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface KrakenTickerChainStage {
  stage: string; state: KrakenTickerChainStageState; evidence: string; pending: string | null;
}
export interface KrakenTickerChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: KrakenTickerBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface KrakenTickerTrueChain {
  source: 'kraken-ticker'; kind: 'kraken-ticker-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: KrakenTickerChainStage[];
  sendJudgePack: KrakenTickerSendJudgePack;
  bawei: KrakenTickerChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface KrakenTickerTrueChainInput {
  catalog: KrakenTickerCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleKrakenTickerTrueChain(
  input: KrakenTickerTrueChainInput,
): KrakenTickerTrueChain {
  const card = validateKrakenTickerCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildKrakenTickerSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: KrakenTickerTrueReadback | null = input.readback === undefined
    ? null : validateKrakenTickerTrueReadback(card, input.readback);
  const lic: KrakenTickerLicenseCheck | null = input.license === undefined
    ? null : validateKrakenTickerLicenseCheck(sha, input.license);
  let bawei: KrakenTickerChainBawei;
  if (rb && lic) {
    const v = judgeKrakenTickerBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeKrakenTickerBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false;署名义务未核不假设
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('kraken-ticker true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: KrakenTickerChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(接口未给总数不垫数,Ticker pair查询三对口径,样本三对非全部交易对明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} lastPriceDrift=${rb.entries.map((e) => `${e.pair}:${e.lastPriceDrift}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(Kraken Terms 明示 Our Content 不得商业利用/向第三方提供,他用须事先许可,无一揽子商用再分发声明),attributionRequired=false,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'kraken-ticker', kind: 'kraken-ticker-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
