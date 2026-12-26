// 意义引擎第一百二十二门 Fruityvice 水果营养目录真链总装核（CMD254·liudi-real-s1i6-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与水果序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,官网明示 webservice completely free to use
// and contribute to,但无一揽子商用再分发声明),attributionRequired=false,
// 商用停报掌舵人,不冒充已售卖/已验收;totalResults=49(返回数组
// 长度 fruit/all 口径,样本为前三条,非全部明细);样本只收
// id/name/family/order/genus/calories/sugar,其余营养明细不收。
// 真读 done=复抓 sha 与目录卡全等+逐条 match 3/3,不等于 gw 送判
// 已回。chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateFruityviceFruitsCatalogCard, type FruityviceFruitsCatalogCard,
} from './fruityvice-fruits-catalog-card';
import {
  buildFruityviceFruitsSendJudgePack, judgeFruityviceFruitsBaweiInitial,
  type FruityviceFruitsSendJudgePack, type FruityviceFruitsBaweiDim,
} from './fruityvice-fruits-send-judge-pack';
import { judgeFruityviceFruitsBawei } from './fruityvice-fruits-bawei-verdict';
import {
  validateFruityviceFruitsTrueReadback, type FruityviceFruitsTrueReadback,
} from './fruityvice-fruits-true-readback';
import {
  validateFruityviceFruitsLicenseCheck, type FruityviceFruitsLicenseCheck,
} from './fruityvice-fruits-license-check';

export type FruityviceFruitsChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface FruityviceFruitsChainStage {
  stage: string; state: FruityviceFruitsChainStageState; evidence: string; pending: string | null;
}
export interface FruityviceFruitsChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: FruityviceFruitsBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface FruityviceFruitsTrueChain {
  source: 'fruityvice-fruits'; kind: 'fruityvice-fruits-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: FruityviceFruitsChainStage[];
  sendJudgePack: FruityviceFruitsSendJudgePack;
  bawei: FruityviceFruitsChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface FruityviceFruitsTrueChainInput {
  catalog: FruityviceFruitsCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleFruityviceFruitsTrueChain(
  input: FruityviceFruitsTrueChainInput,
): FruityviceFruitsTrueChain {
  const card = validateFruityviceFruitsCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildFruityviceFruitsSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: FruityviceFruitsTrueReadback | null = input.readback === undefined
    ? null : validateFruityviceFruitsTrueReadback(card, input.readback);
  const lic: FruityviceFruitsLicenseCheck | null = input.license === undefined
    ? null : validateFruityviceFruitsLicenseCheck(sha, input.license);
  let bawei: FruityviceFruitsChainBawei;
  if (rb && lic) {
    const v = judgeFruityviceFruitsBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeFruityviceFruitsBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false;署名义务未核不假设
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('fruityvice-fruits true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: FruityviceFruitsChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(返回数组长度fruit/all口径,样本前三条非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => `${e.id}:${e.name}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(官网明示 webservice completely free to use and contribute to,但无一揽子商用再分发声明),attributionRequired=false,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'fruityvice-fruits', kind: 'fruityvice-fruits-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
