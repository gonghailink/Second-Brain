// 意义引擎第一百五十七门 Smithsonian GVP 全新世火山目录真链总装核（CMD254·liudi-real-s1m15-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与火山序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,官方条文 CC0 except where otherwise indicated
// 含数据库经 APIs,但直抓许可页 HTTP403 未绕、第三方权利保留,
// 未假设 blanket 商用再分发,非无条件商用),
// attributionRequired=true(按请求承认 GVP 来源),商用停报掌舵人,
// 不冒充已售卖/已验收;
// totalResults=1206(接口明示 totalFeatures 全新世火山图层口径,
// 样本前三条非全部明细);
// 样本只收 volcanoNumber/name/primaryType/country/region,
// 不收 geometry/经纬度/高程/喷发史明细。
// 真读 done=复抓 6527B(目录卡 6524B,漂移仅 fid/timeStamp,
// properties 全等)+身份 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateGvpCatalogCard, type GvpCatalogCard,
} from './gvp-volcanoes-catalog-card';
import {
  buildGvpSendJudgePack, judgeGvpBaweiInitial,
  type GvpSendJudgePack, type GvpBaweiDim,
} from './gvp-volcanoes-send-judge-pack';
import { judgeGvpBawei } from './gvp-volcanoes-bawei-verdict';
import {
  validateGvpTrueReadback, type GvpTrueReadback,
} from './gvp-volcanoes-true-readback';
import {
  validateGvpLicenseCheck, type GvpLicenseCheck,
} from './gvp-volcanoes-license-check';

export type GvpChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface GvpChainStage {
  stage: string; state: GvpChainStageState; evidence: string; pending: string | null;
}
export interface GvpChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: GvpBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface GvpTrueChain {
  source: 'gvp-volcanoes'; kind: 'gvp-volcanoes-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: GvpChainStage[];
  sendJudgePack: GvpSendJudgePack;
  bawei: GvpChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface GvpTrueChainInput {
  catalog: GvpCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleGvpTrueChain(
  input: GvpTrueChainInput,
): GvpTrueChain {
  const card = validateGvpCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildGvpSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: GvpTrueReadback | null = input.readback === undefined
    ? null : validateGvpTrueReadback(card, input.readback);
  const lic: GvpLicenseCheck | null = input.license === undefined
    ? null : validateGvpLicenseCheck(sha, input.license);
  let bawei: GvpChainBawei;
  if (rb && lic) {
    const v = judgeGvpBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeGvpBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('gvp-volcanoes true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: GvpChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=1206(全新世火山图层口径,样本前三条非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => `${e.volcanoNumber}:${e.name}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(官方条文CC0 except where otherwise indicated含数据库经APIs,但直抓许可页HTTP403未绕、第三方权利保留,未假设blanket商用再分发,非无条件商用),attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'gvp-volcanoes', kind: 'gvp-volcanoes-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
