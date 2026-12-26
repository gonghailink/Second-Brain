// 意义引擎第一百八十八门 Google DNS 解析真链总装核
// (CMD254·liudi-real-s6k59-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(142.251.116.102 / .139 / .113)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;许可 checked-restricted
// (官方条款明示 Google LLC/欧洲 Google Ireland Limited 为提供方、
// 适用 Google 条款;DoH 文档与隐私声明述免费公共解析与日志口径,
// 但未给 DNS 应答数据 blanket 商用再分发许可;文档 CC BY 4.0/
// 代码 Apache 2.0 不等于解析数据许可,不假设),
// commercialAll=false、attributionRequired=true,商用停报掌舵人;
// 接口未给总数字段 totalResults=null 不垫数,本次实查 Answer 6 条
// 为 name=google.com&type=A 口径、非 Google Public DNS 全集,
// 样本前三非全部明细;样本只收 name/type/TTL/data,
// 不收 Comment/Question 明细。
// 真读 done=复抓 552B、Answer 再实查 6 条、name/type/TTL 与
// 地址后缀 match 3/3,anycast 前缀 live drift(142.251.116.x→
// 142.250.9.x)如实登记,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateGoogleDnsResolveCatalogCard, type GoogleDnsResolveCatalogCard,
} from './google-dns-resolve-catalog-card';
import {
  buildGoogleDnsResolveSendJudgePack, judgeGoogleDnsResolveBaweiInitial,
  type GoogleDnsResolveSendJudgePack, type GoogleDnsResolveBaweiDim,
} from './google-dns-resolve-send-judge-pack';
import { judgeGoogleDnsResolveBawei } from './google-dns-resolve-bawei-verdict';
import {
  validateGoogleDnsResolveTrueReadback, type GoogleDnsResolveTrueReadback,
} from './google-dns-resolve-true-readback';
import {
  validateGoogleDnsResolveLicenseCheck, type GoogleDnsResolveLicenseCheck,
} from './google-dns-resolve-license-check';

export type GoogleDnsResolveChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface GoogleDnsResolveChainStage {
  stage: string; state: GoogleDnsResolveChainStageState; evidence: string; pending: string | null;
}
export interface GoogleDnsResolveChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: GoogleDnsResolveBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface GoogleDnsResolveTrueChain {
  source: 'google-dns-resolve'; kind: 'google-dns-resolve-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: GoogleDnsResolveChainStage[];
  sendJudgePack: GoogleDnsResolveSendJudgePack;
  bawei: GoogleDnsResolveChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface GoogleDnsResolveTrueChainInput {
  catalog: GoogleDnsResolveCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleGoogleDnsResolveTrueChain(
  input: GoogleDnsResolveTrueChainInput,
): GoogleDnsResolveTrueChain {
  const card = validateGoogleDnsResolveCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildGoogleDnsResolveSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: GoogleDnsResolveTrueReadback | null = input.readback === undefined
    ? null : validateGoogleDnsResolveTrueReadback(card, input.readback);
  const lic: GoogleDnsResolveLicenseCheck | null = input.license === undefined
    ? null : validateGoogleDnsResolveLicenseCheck(sha, input.license);
  let bawei: GoogleDnsResolveChainBawei;
  if (rb && lic) {
    const v = judgeGoogleDnsResolveBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeGoogleDnsResolveBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('google-dns-resolve true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: GoogleDnsResolveChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=null(接口未给总数字段不垫数,本次实查 Answer 6 条为 name=google.com&type=A 口径、非 Google Public DNS 全集,样本前三非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=null refetchSha256=${rb.refetchSha256} anycast prefix live drift 142.251.116.x->142.250.9.x entries=${rb.entries.map((e) => `${e.name}|${e.type}|${e.TTL}|${e.catalogData}->${e.refetchData}`).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,Google 条款适用、无 blanket 商用再分发许可,commercialAll=false attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'google-dns-resolve', kind: 'google-dns-resolve-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
