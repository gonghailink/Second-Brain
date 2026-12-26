// 意义引擎第一百六十门 NASA EONET 自然事件真链总装核
// (CMD254·liudi-real-s6k24-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(EONET_27376/EONET_27375/EONET_27297)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,官方 docs/home 明示 open-source API curated
// metadata 但未给事件元数据 blanket 再分发许可,第三方源
// JTWC/IRWIN 权利未授予,非无条件商用),attributionRequired=true,
// 商用停报掌舵人,不冒充已售卖/已验收;
// totalResults=null(接口未给开放事件总数不垫数,样本前三条非全部明细);
// 样本只收 id/title/categoryId/categoryTitle/sourceId,
// 不收 geometry/坐标/量级/描述/来源网址。
// 真读 done=复抓同字节 3936B+sha 全等+身份 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateEonetCatalogCard, type EonetCatalogCard,
} from './eonet-events-catalog-card';
import {
  buildEonetSendJudgePack, judgeEonetBaweiInitial,
  type EonetSendJudgePack, type EonetBaweiDim,
} from './eonet-events-send-judge-pack';
import { judgeEonetBawei } from './eonet-events-bawei-verdict';
import {
  validateEonetTrueReadback, type EonetTrueReadback,
} from './eonet-events-true-readback';
import {
  validateEonetLicenseCheck, type EonetLicenseCheck,
} from './eonet-events-license-check';

export type EonetChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface EonetChainStage {
  stage: string; state: EonetChainStageState; evidence: string; pending: string | null;
}
export interface EonetChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: EonetBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface EonetTrueChain {
  source: 'eonet-events'; kind: 'eonet-events-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: EonetChainStage[];
  sendJudgePack: EonetSendJudgePack;
  bawei: EonetChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface EonetTrueChainInput {
  catalog: EonetCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleEonetTrueChain(
  input: EonetTrueChainInput,
): EonetTrueChain {
  const card = validateEonetCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildEonetSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: EonetTrueReadback | null = input.readback === undefined
    ? null : validateEonetTrueReadback(card, input.readback);
  const lic: EonetLicenseCheck | null = input.license === undefined
    ? null : validateEonetLicenseCheck(sha, input.license);
  let bawei: EonetChainBawei;
  if (rb && lic) {
    const v = judgeEonetBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeEonetBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('eonet-events true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: EonetChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=null(接口未给开放事件总数不垫数,样本前三条非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=null refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.id).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(未给事件元数据blanket再分发许可,第三方源JTWC/IRWIN权利未授予,非无条件商用),attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'eonet-events', kind: 'eonet-events-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
