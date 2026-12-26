// 意义引擎第一百五十门 Hex.pm 包搜索真链总装核（CMD254·liudi-real-s3k11-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 包序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,Terms 内容许可仅授予 Hex/Six Colors、未给
// blanket 元数据再分发许可、逐包自有许可,非无条件商用),attributionRequired=true,商用停报掌舵人,
// 不冒充已售卖/已验收;totalResults=null(接口返回数组未给总数不垫数,
// 本页 100 条分页口径、样本前三条非全部明细);
// 样本只收 name/latestVersion/latestStableVersion/repository/
// licenses/downloadsAll/updatedAt。
// 真读 done=复抓同字节 343150B+身份 match 3/3(后排条目漂移、
// 前三 downloads 未变如实记,sha 因漂移不同),不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateHexCatalogCard, type HexCatalogCard,
} from './hex-packages-catalog-card';
import {
  buildHexSendJudgePack, judgeHexBaweiInitial,
  type HexSendJudgePack, type HexBaweiDim,
} from './hex-packages-send-judge-pack';
import { judgeHexBawei } from './hex-packages-bawei-verdict';
import {
  validateHexTrueReadback, type HexTrueReadback,
} from './hex-packages-true-readback';
import {
  validateHexLicenseCheck, type HexLicenseCheck,
} from './hex-packages-license-check';

export type HexChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface HexChainStage {
  stage: string; state: HexChainStageState; evidence: string; pending: string | null;
}
export interface HexChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: HexBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface HexTrueChain {
  source: 'hex-packages'; kind: 'hex-packages-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: HexChainStage[];
  sendJudgePack: HexSendJudgePack;
  bawei: HexChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface HexTrueChainInput {
  catalog: HexCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleHexTrueChain(
  input: HexTrueChainInput,
): HexTrueChain {
  const card = validateHexCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildHexSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: HexTrueReadback | null = input.readback === undefined
    ? null : validateHexTrueReadback(card, input.readback);
  const lic: HexLicenseCheck | null = input.license === undefined
    ? null : validateHexLicenseCheck(sha, input.license);
  let bawei: HexChainBawei;
  if (rb && lic) {
    const v = judgeHexBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeHexBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('hex-packages true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: HexChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=null(接口未给总数不垫数,样本前三条非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=null refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => `${e.name}:${e.latestVersion}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(Terms内容许可仅授予Hex/Six Colors、未给blanket元数据再分发许可、逐包自有许可,非无条件商用),attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'hex-packages', kind: 'hex-packages-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
