// 意义引擎第九十九门 Frankfurter 货币清单真链总装核（CMD254·liudi-real-s6f9-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 code 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,官方仓 LICENSE 为 MIT License 软件许可、
// 再分发软件须保留版权与许可声明,汇率数据来自 central banks and
// other official sources,未给数据一揽子商用再分发声明),
// attributionRequired=true,商用停报掌舵人,不冒充已售卖/已验收;
// totalResults=30 为 currencies 清单键数、全量返回映射口径,样本为
// 清单前三条,非全部货币明细/汇率;样本只收 code/name,不收汇率值。
// 真读 done=逐 code 官方 /v1/latest 真抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateFrankfurterCurrenciesCatalogCard, type FrankfurterCurrenciesCatalogCard,
} from './frankfurter-currencies-catalog-card';
import {
  buildFrankfurterCurrenciesSendJudgePack, judgeFrankfurterCurrenciesBaweiInitial,
  type FrankfurterCurrenciesSendJudgePack, type FrankfurterCurrenciesBaweiDim,
} from './frankfurter-currencies-send-judge-pack';
import { judgeFrankfurterCurrenciesBawei } from './frankfurter-currencies-bawei-verdict';
import {
  validateFrankfurterCurrenciesTrueReadback, type FrankfurterCurrenciesTrueReadback,
} from './frankfurter-currencies-true-readback';
import {
  validateFrankfurterCurrenciesLicenseCheck, type FrankfurterCurrenciesLicenseCheck,
} from './frankfurter-currencies-license-check';

export type FrankfurterCurrenciesChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface FrankfurterCurrenciesChainStage {
  stage: string; state: FrankfurterCurrenciesChainStageState; evidence: string; pending: string | null;
}
export interface FrankfurterCurrenciesChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: FrankfurterCurrenciesBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface FrankfurterCurrenciesTrueChain {
  source: 'frankfurter-currencies'; kind: 'frankfurter-currencies-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: FrankfurterCurrenciesChainStage[];
  sendJudgePack: FrankfurterCurrenciesSendJudgePack;
  bawei: FrankfurterCurrenciesChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface FrankfurterCurrenciesTrueChainInput {
  catalog: FrankfurterCurrenciesCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleFrankfurterCurrenciesTrueChain(
  input: FrankfurterCurrenciesTrueChainInput,
): FrankfurterCurrenciesTrueChain {
  const card = validateFrankfurterCurrenciesCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildFrankfurterCurrenciesSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: FrankfurterCurrenciesTrueReadback | null = input.readback === undefined
    ? null : validateFrankfurterCurrenciesTrueReadback(card, input.readback);
  const lic: FrankfurterCurrenciesLicenseCheck | null = input.license === undefined
    ? null : validateFrankfurterCurrenciesLicenseCheck(sha, input.license);
  let bawei: FrankfurterCurrenciesChainBawei;
  if (rb && lic) {
    const v = judgeFrankfurterCurrenciesBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeFrankfurterCurrenciesBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false;署名义务未核不假设
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('frankfurter-currencies true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: FrankfurterCurrenciesChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(currencies 清单键数全量返回映射口径,样本清单前三条非全部货币明细/汇率) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-code checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} entries=${rb.entries.map((e) => `${e.code}:${e.name}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 code 官方 /v1/latest 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(MIT License 仅软件许可,汇率数据未给一揽子商用再分发声明),attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'frankfurter-currencies', kind: 'frankfurter-currencies-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
