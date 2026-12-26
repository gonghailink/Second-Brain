// 意义引擎第一百四十九门 Launch Library 2 即将发射真链总装核（CMD254·liudi-real-s1m7-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与发射序(Long March 2C/Long March 4B/Falcon 9 Starlink)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维:机构+许可+真读补维齐时 8/8 pass,缺任一补维仍初判 5pass/3pending 不垫数;
// 许可 checked-restricted:官方称整库免费开放但未给正式商用再分发许可,
// commercialAll=false、attributionRequired=true,商用停报掌舵人;
// totalResults=470 为接口 count upcoming 发射目录口径,样本前三条非全部明细;
// 样本只收 id/name/net/lspName/location/status,不收 image/url/mission 明细。
// 真读 done=复抓 sha 与目录卡全等+三样本 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateLaunchLibraryCatalogCard, type LaunchLibraryCatalogCard,
} from './launchlibrary-upcoming-catalog-card';
import {
  buildLaunchLibrarySendJudgePack, judgeLaunchLibraryBaweiInitial,
  type LaunchLibrarySendJudgePack, type LaunchLibraryBaweiDim,
} from './launchlibrary-upcoming-send-judge-pack';
import { judgeLaunchLibraryBawei } from './launchlibrary-upcoming-bawei-verdict';
import {
  validateLaunchLibraryTrueReadback, type LaunchLibraryTrueReadback,
} from './launchlibrary-upcoming-true-readback';
import {
  validateLaunchLibraryLicenseCheck, type LaunchLibraryLicenseCheck,
} from './launchlibrary-upcoming-license-check';

export type LaunchLibraryChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface LaunchLibraryChainStage {
  stage: string; state: LaunchLibraryChainStageState; evidence: string; pending: string | null;
}
export interface LaunchLibraryChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: LaunchLibraryBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface LaunchLibraryTrueChain {
  source: 'launchlibrary-upcoming'; kind: 'launchlibrary-upcoming-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: LaunchLibraryChainStage[];
  sendJudgePack: LaunchLibrarySendJudgePack;
  bawei: LaunchLibraryChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface LaunchLibraryTrueChainInput {
  catalog: LaunchLibraryCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleLaunchLibraryTrueChain(
  input: LaunchLibraryTrueChainInput,
): LaunchLibraryTrueChain {
  const card = validateLaunchLibraryCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildLaunchLibrarySendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: LaunchLibraryTrueReadback | null = input.readback === undefined
    ? null : validateLaunchLibraryTrueReadback(card, input.readback);
  const lic: LaunchLibraryLicenseCheck | null = input.license === undefined
    ? null : validateLaunchLibraryLicenseCheck(sha, input.license);
  let bawei: LaunchLibraryChainBawei;
  if (rb && lic) {
    const v = judgeLaunchLibraryBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeLaunchLibraryBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('launchlibrary-upcoming true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: LaunchLibraryChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=470(count upcoming 发射目录口径,样本前三条非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.name).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可口径:checked-restricted,整库免费开放但未给正式商用再分发许可,commercialAll=false,attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'launchlibrary-upcoming', kind: 'launchlibrary-upcoming-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
