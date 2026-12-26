// 意义引擎第一百五十一门 MetaCPAN 发布搜索真链总装核（CMD254·liudi-real-s2m11-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与发行版序(Moose@0.45/1.9901/2.0102,目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,free open metadata service 但未给 blanket 商用
// 再分发许可、逐发行版自有许可样本 perl_5,非无条件商用),
// attributionRequired=true,商用停报掌舵人,不冒充已售卖/已验收;
// totalResults=293 明标 q=distribution:Moose 查询命中口径非 CPAN 全集,
// 样本前三条非全部发布明细;样本只收 distribution/version/date/author/
// license/status/maturity。
// 真读 done=复抓 52215B(目录卡 52211B 漂移 4B 如实记)+身份 match 3/3,
// 不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateMetacpanCatalogCard, type MetacpanCatalogCard,
} from './metacpan-releases-catalog-card';
import {
  buildMetacpanSendJudgePack, judgeMetacpanBaweiInitial,
  type MetacpanSendJudgePack, type MetacpanBaweiDim,
} from './metacpan-releases-send-judge-pack';
import { judgeMetacpanBawei } from './metacpan-releases-bawei-verdict';
import {
  validateMetacpanTrueReadback, type MetacpanTrueReadback,
} from './metacpan-releases-true-readback';
import {
  validateMetacpanLicenseCheck, type MetacpanLicenseCheck,
} from './metacpan-releases-license-check';

export type MetacpanChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface MetacpanChainStage {
  stage: string; state: MetacpanChainStageState; evidence: string; pending: string | null;
}
export interface MetacpanChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: MetacpanBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface MetacpanTrueChain {
  source: 'metacpan-releases'; kind: 'metacpan-releases-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: MetacpanChainStage[];
  sendJudgePack: MetacpanSendJudgePack;
  bawei: MetacpanChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface MetacpanTrueChainInput {
  catalog: MetacpanCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleMetacpanTrueChain(
  input: MetacpanTrueChainInput,
): MetacpanTrueChain {
  const card = validateMetacpanCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildMetacpanSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: MetacpanTrueReadback | null = input.readback === undefined
    ? null : validateMetacpanTrueReadback(card, input.readback);
  const lic: MetacpanLicenseCheck | null = input.license === undefined
    ? null : validateMetacpanLicenseCheck(sha, input.license);
  let bawei: MetacpanChainBawei;
  if (rb && lic) {
    const v = judgeMetacpanBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeMetacpanBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('metacpan-releases true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: MetacpanChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=293(q=distribution:Moose查询命中口径非CPAN全集,样本前三条非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => `${e.distribution}@${e.version}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(free open metadata service但未给blanket商用再分发许可、逐发行版自有许可样本perl_5,非无条件商用),attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'metacpan-releases', kind: 'metacpan-releases-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
