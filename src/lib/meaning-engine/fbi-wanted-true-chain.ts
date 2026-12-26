// 意义引擎第一百九十七门 FBI Wanted 名单真链总装核
// (CMD254·liudi-real-s6k71-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(SALOME FLORES APODACA /
// ROSA MARIE CAMACHO / JOHN DOE - FREDERICK, MARYLAND)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;许可 checked-restricted
// (FBI 隐私政策称 Bureau 提供信息为公共信息、可分发或复制,受
// 18 USC 701/709 徽章名称限制,openapi 无许可字段、政策页 403
// 未绕行,通缉名单个人数据敏感,无 blanket 商用再分发许可;
// 机构 Federal Bureau of Investigation,美国司法部),
// commercialAll=false、attributionRequired=false,商用停报掌舵人;
// total=1293 为名单集合口径 totalResults=1293 明标非全部明细,
// 本次实查第一页 3 条、样本前三非全部明细;样本只收
// uid/title/status,不收 dates_of_birth_used/caution/reward_text
// 个人明细。
// 真读 done=复抓同字节 9810B+sha 全等无漂移+uid/title/status
// match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateFbiWantedCatalogCard, type FbiWantedCatalogCard,
} from './fbi-wanted-catalog-card';
import {
  buildFbiWantedSendJudgePack, judgeFbiWantedBaweiInitial,
  type FbiWantedSendJudgePack, type FbiWantedBaweiDim,
} from './fbi-wanted-send-judge-pack';
import { judgeFbiWantedBawei } from './fbi-wanted-bawei-verdict';
import {
  validateFbiWantedTrueReadback, type FbiWantedTrueReadback,
} from './fbi-wanted-true-readback';
import {
  validateFbiWantedLicenseCheck, type FbiWantedLicenseCheck,
} from './fbi-wanted-license-check';

export type FbiWantedChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface FbiWantedChainStage {
  stage: string; state: FbiWantedChainStageState; evidence: string; pending: string | null;
}
export interface FbiWantedChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: FbiWantedBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface FbiWantedTrueChain {
  source: 'fbi-wanted'; kind: 'fbi-wanted-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: FbiWantedChainStage[];
  sendJudgePack: FbiWantedSendJudgePack;
  bawei: FbiWantedChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface FbiWantedTrueChainInput {
  catalog: FbiWantedCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleFbiWantedTrueChain(
  input: FbiWantedTrueChainInput,
): FbiWantedTrueChain {
  const card = validateFbiWantedCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildFbiWantedSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: FbiWantedTrueReadback | null = input.readback === undefined
    ? null : validateFbiWantedTrueReadback(card, input.readback);
  const lic: FbiWantedLicenseCheck | null = input.license === undefined
    ? null : validateFbiWantedLicenseCheck(sha, input.license);
  let bawei: FbiWantedChainBawei;
  if (rb && lic) {
    const v = judgeFbiWantedBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeFbiWantedBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('fbi-wanted true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: FbiWantedChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(total=1293为名单集合口径明标非全部明细,本次实查第一页3条、样本前三非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.title).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,公共信息可分发/复制受 18 USC 701/709 徽章名称限制,openapi 无许可字段、政策页 403 未绕行,通缉名单个人数据敏感,无 blanket 商用再分发许可,commercialAll=false attributionRequired=false,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'fbi-wanted', kind: 'fbi-wanted-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
