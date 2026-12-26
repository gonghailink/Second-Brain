// 意义引擎第一百三十七门 纽约市 311 服务请求真链总装核（CMD254·liudi-real-s2k6-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与前三条 uniqueKey 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted:数据集元数据未明示 license、NYC Open Data 条款页
// HTTP403 未绕,未见无条件商用再分发许可,商用停报掌舵人),
// attributionRequired=false 单列;
// 接口未给总数 totalResults=null 诚实不垫数(311 请求列表口径,
// 样本前三条 uniqueKey 非全部请求明细);
// 样本只收 uniqueKey/createdDate/agency/complaintType/status/borough,
// 不收地址/邮编/街道/坐标明细。
// 真读 done=按 unique_key 复抓+逐条 match 3/3,refetchSha 与目录 sha
// 不同如实记,不冒充全等,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateNyc311CatalogCard, type Nyc311CatalogCard,
} from './nyc311-requests-catalog-card';
import {
  buildNyc311SendJudgePack, judgeNyc311BaweiInitial,
  type Nyc311SendJudgePack, type Nyc311BaweiDim,
} from './nyc311-requests-send-judge-pack';
import { judgeNyc311Bawei } from './nyc311-requests-bawei-verdict';
import {
  validateNyc311TrueReadback, type Nyc311TrueReadback,
} from './nyc311-requests-true-readback';
import {
  validateNyc311LicenseCheck, type Nyc311LicenseCheck,
} from './nyc311-requests-license-check';

export type Nyc311ChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface Nyc311ChainStage {
  stage: string; state: Nyc311ChainStageState; evidence: string; pending: string | null;
}
export interface Nyc311ChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: Nyc311BaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface Nyc311TrueChain {
  source: 'nyc311-requests'; kind: 'nyc311-requests-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: Nyc311ChainStage[];
  sendJudgePack: Nyc311SendJudgePack;
  bawei: Nyc311ChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface Nyc311TrueChainInput {
  catalog: Nyc311CatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleNyc311TrueChain(
  input: Nyc311TrueChainInput,
): Nyc311TrueChain {
  const card = validateNyc311CatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildNyc311SendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: Nyc311TrueReadback | null = input.readback === undefined
    ? null : validateNyc311TrueReadback(card, input.readback);
  const lic: Nyc311LicenseCheck | null = input.license === undefined
    ? null : validateNyc311LicenseCheck(sha, input.license);
  let bawei: Nyc311ChainBawei;
  if (rb && lic) {
    const v = judgeNyc311Bawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeNyc311BaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('nyc311-requests true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: Nyc311ChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=null(列表接口未给总数不垫数,311请求列表口径,样本前三条非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=null refetchBytes=${rb.refetchBytes} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.uniqueKey).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false,未见无条件商用再分发许可(NYC Open Data条款页HTTP403未绕),商用停报掌舵人,attributionRequired=false,非无条件']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'nyc311-requests', kind: 'nyc311-requests-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
