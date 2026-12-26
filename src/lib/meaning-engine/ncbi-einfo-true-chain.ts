// 意义引擎第二百零六门 NCBI EInfo 数据库目录真链总装核
// (CMD254·liudi-real-s6k83-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(pubmed | protein | nuccore)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;许可 checked-restricted
// (美国政府信息 public domain、请求 acknowledgment，贡献/授权材料与
// 提交者权利 caveat，未清 blanket 商用许可)，
// commercialAll=false、attributionRequired=true,商用停报掌舵人;
// 接口未给总数字段 totalResults=null 不垫数，dblist 长38抓取口径，
// 样本前三非全部明细，einfo 口径非 NCBI 全集；
// 样本只收 name,不收 dbinfo 明细。
// 真读 done=复抓同字节 462B 同哈希无漂移、name match 3/3,
// 不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateNcbiEinfoCatalogCard, type NcbiEinfoCatalogCard,
} from './ncbi-einfo-catalog-card';
import {
  buildNcbiEinfoSendJudgePack, judgeNcbiEinfoBaweiInitial,
  type NcbiEinfoSendJudgePack, type NcbiEinfoBaweiDim,
} from './ncbi-einfo-send-judge-pack';
import { judgeNcbiEinfoBawei } from './ncbi-einfo-bawei-verdict';
import {
  validateNcbiEinfoTrueReadback, type NcbiEinfoTrueReadback,
} from './ncbi-einfo-true-readback';
import {
  validateNcbiEinfoLicenseCheck, type NcbiEinfoLicenseCheck,
} from './ncbi-einfo-license-check';

export type NcbiEinfoChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface NcbiEinfoChainStage {
  stage: string; state: NcbiEinfoChainStageState; evidence: string; pending: string | null;
}
export interface NcbiEinfoChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: NcbiEinfoBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface NcbiEinfoTrueChain {
  source: 'ncbi-einfo'; kind: 'ncbi-einfo-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: NcbiEinfoChainStage[];
  sendJudgePack: NcbiEinfoSendJudgePack;
  bawei: NcbiEinfoChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface NcbiEinfoTrueChainInput {
  catalog: NcbiEinfoCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleNcbiEinfoTrueChain(
  input: NcbiEinfoTrueChainInput,
): NcbiEinfoTrueChain {
  const card = validateNcbiEinfoCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildNcbiEinfoSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: NcbiEinfoTrueReadback | null = input.readback === undefined
    ? null : validateNcbiEinfoTrueReadback(card, input.readback);
  const lic: NcbiEinfoLicenseCheck | null = input.license === undefined
    ? null : validateNcbiEinfoLicenseCheck(sha, input.license);
  let bawei: NcbiEinfoChainBawei;
  if (rb && lic) {
    const v = judgeNcbiEinfoBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeNcbiEinfoBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('ncbi-einfo true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: NcbiEinfoChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(接口未给总数字段不垫数、dblist长38抓取口径、样本前三非全部明细) sample=${pack.catalog.sampleCount} entries=${pack.entries.map((e) => e.name).join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.name).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,美国政府信息 public domain 请求 acknowledgment,贡献/授权材料与提交者权利 caveat,未清 blanket 商用许可,commercialAll=false attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'ncbi-einfo', kind: 'ncbi-einfo-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
