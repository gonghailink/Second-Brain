// 意义引擎第一百七十门香港天文台实时雨量真链总装核
// (CMD254·liudi-real-s3k31-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(Central & Western District / Eastern District /
// Kwai Tsing)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,DATA.GOV.HK 条款许商用/非商用免费使用、条件是
// 清楚标明来源并承认政府知识产权;但 HKO 网站通知明示商用严格禁止、
// 除非符合商用条件并取得 HKO 事先书面授权;何者管辖本 API 数据集
// 不明确,故不假设 blanket 商用),attributionRequired=true,
// 商用停报掌舵人,不冒充已售卖/已验收;接口未给总数 totalResults=null
// 不垫数,本次 rainfall.data 实查 18 区,样本前三非全部明细;
// 样本只收 place/unit/max/main,不收 temperature/humidity/uvindex/
// warningMessage。
// 真读 done=复抓同字节 3109B+sha 全等+place/unit/max/main match 3/3,
// 不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateHkoRainfallCatalogCard, type HkoRainfallCatalogCard,
} from './hko-rainfall-catalog-card';
import {
  buildHkoRainfallSendJudgePack, judgeHkoRainfallBaweiInitial,
  type HkoRainfallSendJudgePack, type HkoRainfallBaweiDim,
} from './hko-rainfall-send-judge-pack';
import { judgeHkoRainfallBawei } from './hko-rainfall-bawei-verdict';
import {
  validateHkoRainfallTrueReadback, type HkoRainfallTrueReadback,
} from './hko-rainfall-true-readback';
import {
  validateHkoRainfallLicenseCheck, type HkoRainfallLicenseCheck,
} from './hko-rainfall-license-check';

export type HkoRainfallChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface HkoRainfallChainStage {
  stage: string; state: HkoRainfallChainStageState; evidence: string; pending: string | null;
}
export interface HkoRainfallChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: HkoRainfallBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface HkoRainfallTrueChain {
  source: 'hko-rainfall'; kind: 'hko-rainfall-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: HkoRainfallChainStage[];
  sendJudgePack: HkoRainfallSendJudgePack;
  bawei: HkoRainfallChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface HkoRainfallTrueChainInput {
  catalog: HkoRainfallCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleHkoRainfallTrueChain(
  input: HkoRainfallTrueChainInput,
): HkoRainfallTrueChain {
  const card = validateHkoRainfallCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildHkoRainfallSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: HkoRainfallTrueReadback | null = input.readback === undefined
    ? null : validateHkoRainfallTrueReadback(card, input.readback);
  const lic: HkoRainfallLicenseCheck | null = input.license === undefined
    ? null : validateHkoRainfallLicenseCheck(sha, input.license);
  let bawei: HkoRainfallChainBawei;
  if (rb && lic) {
    const v = judgeHkoRainfallBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeHkoRainfallBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('hko-rainfall true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: HkoRainfallChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=null(接口未给总数不垫数,本次实查18区,样本前三非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.place).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(DATA.GOV.HK 条款与 HKO 网站商用禁止通知管辖不明确,不假设 blanket 商用),attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'hko-rainfall', kind: 'hko-rainfall-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
