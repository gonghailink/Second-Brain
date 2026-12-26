// 意义引擎第二百门 Coinpaprika 币目录真链总装核
// (CMD254·liudi-real-s6k75-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(btc-bitcoin / eth-ethereum / usdt-tether)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;许可 checked-restricted
// (API Terms of Use 授有限非独占不可转让可撤销许可,Free 档免版税,
// 商用仅限非 Free 付费档、本席无订阅/钥匙,禁超许可目的复制/改作/
// 再分发 API/Data/Services,须显著署名 Powered by Coinparika[sic],
// 无 blanket 商用数据再分发许可;机构 CoinPaprika sp. z o.o. 波兰波兹南),
// commercialAll=false、attributionRequired=true,商用停报掌舵人;
// 裸数组未给总数字段 totalResults=null 不垫数,本次实查数组长 63151
// (抓取口径)、样本前三非全部明细,/v1/coins 口径非 Coinpaprika 全集;
// 样本只收 id/name/symbol,不收 rank/is_new/is_active/type 明细。
// 真读 done=复抓 7659915B vs 目录卡 7659879B 活数据漂移(币表尾部变动,
// 数组长两抓均 63151)+id/name/symbol match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateCoinpaprikaCoinsCatalogCard, type CoinpaprikaCoinsCatalogCard,
} from './coinpaprika-coins-catalog-card';
import {
  buildCoinpaprikaCoinsSendJudgePack, judgeCoinpaprikaCoinsBaweiInitial,
  type CoinpaprikaCoinsSendJudgePack, type CoinpaprikaCoinsBaweiDim,
} from './coinpaprika-coins-send-judge-pack';
import { judgeCoinpaprikaCoinsBawei } from './coinpaprika-coins-bawei-verdict';
import {
  validateCoinpaprikaCoinsTrueReadback, type CoinpaprikaCoinsTrueReadback,
} from './coinpaprika-coins-true-readback';
import {
  validateCoinpaprikaCoinsLicenseCheck, type CoinpaprikaCoinsLicenseCheck,
} from './coinpaprika-coins-license-check';

export type CoinpaprikaCoinsChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface CoinpaprikaCoinsChainStage {
  stage: string; state: CoinpaprikaCoinsChainStageState; evidence: string; pending: string | null;
}
export interface CoinpaprikaCoinsChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: CoinpaprikaCoinsBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface CoinpaprikaCoinsTrueChain {
  source: 'coinpaprika-coins'; kind: 'coinpaprika-coins-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: CoinpaprikaCoinsChainStage[];
  sendJudgePack: CoinpaprikaCoinsSendJudgePack;
  bawei: CoinpaprikaCoinsChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface CoinpaprikaCoinsTrueChainInput {
  catalog: CoinpaprikaCoinsCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleCoinpaprikaCoinsTrueChain(
  input: CoinpaprikaCoinsTrueChainInput,
): CoinpaprikaCoinsTrueChain {
  const card = validateCoinpaprikaCoinsCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildCoinpaprikaCoinsSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: CoinpaprikaCoinsTrueReadback | null = input.readback === undefined
    ? null : validateCoinpaprikaCoinsTrueReadback(card, input.readback);
  const lic: CoinpaprikaCoinsLicenseCheck | null = input.license === undefined
    ? null : validateCoinpaprikaCoinsLicenseCheck(sha, input.license);
  let bawei: CoinpaprikaCoinsChainBawei;
  if (rb && lic) {
    const v = judgeCoinpaprikaCoinsBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeCoinpaprikaCoinsBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('coinpaprika-coins true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: CoinpaprikaCoinsChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(裸数组未给总数字段不垫数,本次实查数组长63151抓取口径、样本前三非全部明细,/v1/coins口径非Coinpaprika全集) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.id).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,API Terms有限可撤销许可Free档免版税、商用仅非Free付费档(本席无订阅/钥匙)、禁超目的再分发、须署名Powered by Coinparika[sic]、无blanket商用数据许可,commercialAll=false attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'coinpaprika-coins', kind: 'coinpaprika-coins-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
