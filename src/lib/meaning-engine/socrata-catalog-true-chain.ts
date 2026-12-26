// 意义引擎第一百四十七门 Socrata 目录发现真链总装核（CMD254·liudi-real-s2m7-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与数据集序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,dev.socrata.com CC BY-NC-SA 3.0 非商用、
// Tyler Terms 禁未经许可商用 exploit、逐数据集自有许可),
// attributionRequired=true,商用停报掌舵人,不冒充已售卖/已验收;
// totalResults=10000(resultSetSize 目录检索口径,非 Socrata 全集,
// 样本前三条非全部明细);样本只收 id/name/type/domain/updatedAt。
// 真读 done=复抓同字节 42053B+身份 match 3/3(Dallas updatedAt
// 实时漂移如实记,sha 因漂移不同),不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateSocrataCatalogCard, type SocrataCatalogCard,
} from './socrata-catalog-catalog-card';
import {
  buildSocrataSendJudgePack, judgeSocrataBaweiInitial,
  type SocrataSendJudgePack, type SocrataBaweiDim,
} from './socrata-catalog-send-judge-pack';
import { judgeSocrataBawei } from './socrata-catalog-bawei-verdict';
import {
  validateSocrataTrueReadback, type SocrataTrueReadback,
} from './socrata-catalog-true-readback';
import {
  validateSocrataLicenseCheck, type SocrataLicenseCheck,
} from './socrata-catalog-license-check';

export type SocrataChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface SocrataChainStage {
  stage: string; state: SocrataChainStageState; evidence: string; pending: string | null;
}
export interface SocrataChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: SocrataBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface SocrataTrueChain {
  source: 'socrata-catalog'; kind: 'socrata-catalog-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: SocrataChainStage[];
  sendJudgePack: SocrataSendJudgePack;
  bawei: SocrataChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface SocrataTrueChainInput {
  catalog: SocrataCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleSocrataTrueChain(
  input: SocrataTrueChainInput,
): SocrataTrueChain {
  const card = validateSocrataCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildSocrataSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: SocrataTrueReadback | null = input.readback === undefined
    ? null : validateSocrataTrueReadback(card, input.readback);
  const lic: SocrataLicenseCheck | null = input.license === undefined
    ? null : validateSocrataLicenseCheck(sha, input.license);
  let bawei: SocrataChainBawei;
  if (rb && lic) {
    const v = judgeSocrataBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeSocrataBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('socrata-catalog true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: SocrataChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=10000(resultSetSize目录检索口径,非全集,样本前三条非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => `${e.id}:${e.domain}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(dev.socrata.com CC BY-NC-SA 3.0非商用、Tyler Terms禁未经许可商用exploit、逐数据集自有许可),attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'socrata-catalog', kind: 'socrata-catalog-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
