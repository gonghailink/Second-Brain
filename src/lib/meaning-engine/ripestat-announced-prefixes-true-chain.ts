// 意义引擎第四十二门 RIPEstat 公告前缀真链总装核（CMD254·liudi-real-s1ba-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 prefix 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false——
// RIPE NCC 条款 Art 3.5 不得再包装/再分发、Art 3.4 广告直销禁,
// 无一揽子商用再分发许可,涉商用停报掌舵人,须署名;
// totalResults=8 为 resource=AS3333 查询口径(低可见度路由源内排除),
// 非全部互联网路由/AS。
// 真读 done=同 endpoint 复抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateRipestatCatalogCard,
  type RipestatCatalogCard,
} from './ripestat-announced-prefixes-catalog-card';
import {
  buildRipestatSendJudgePack, judgeRipestatBaweiInitial,
  type RipestatSendJudgePack, type RipestatBaweiDim,
} from './ripestat-announced-prefixes-send-judge-pack';
import { judgeRipestatBawei } from './ripestat-announced-prefixes-bawei-verdict';
import {
  validateRipestatTrueReadback,
  type RipestatTrueReadback,
} from './ripestat-announced-prefixes-true-readback';
import {
  validateRipestatLicenseCheck,
  type RipestatLicenseCheck,
} from './ripestat-announced-prefixes-license-check';

export type RipestatChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface RipestatChainStage {
  stage: string; state: RipestatChainStageState; evidence: string; pending: string | null;
}
export interface RipestatChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: RipestatBaweiDim[];
  commercialAll: false; attributionRequired: true; catalogSha256: string;
}
export interface RipestatTrueChain {
  source: 'ripestat-announced-prefixes'; kind: 'ripestat-announced-prefixes-true-chain';
  cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: RipestatChainStage[];
  sendJudgePack: RipestatSendJudgePack;
  bawei: RipestatChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: true;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface RipestatTrueChainInput {
  catalog: RipestatCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleRipestatTrueChain(
  input: RipestatTrueChainInput,
): RipestatTrueChain {
  const card = validateRipestatCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildRipestatSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: RipestatTrueReadback | null = input.readback === undefined
    ? null : validateRipestatTrueReadback(card, input.readback);
  const lic: RipestatLicenseCheck | null = input.license === undefined
    ? null : validateRipestatLicenseCheck(sha, input.license);
  let bawei: RipestatChainBawei;
  if (rb && lic) {
    const v = judgeRipestatBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeRipestatBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,署名义务恒 true
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('ripestat true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: RipestatChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(resource=AS3333查询口径非全部互联网路由/AS) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `same-endpoint refetch checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} prefixes=${rb.entries.map((e) => e.prefix).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待同 endpoint 复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:RIPE NCC 条款 Art 3.5 不得再包装/再分发、Art 3.4 广告直销禁,commercialAll=false,涉商用停报掌舵人,须署名']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'ripestat-announced-prefixes', kind: 'ripestat-announced-prefixes-true-chain',
    cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: true,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
