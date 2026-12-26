// 意义引擎第一百八十一门 openSenseMap 传感站真链总装核
// (CMD254·liudi-real-s2m43-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(682b3a8f7f7c2000081caa66 /
// 5b87f5237c51910019b969f9 / m989tkgxivgrl98aypkco6fu)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;许可 checked-restricted
// (官方条款 Devices 与传感数据自动以 PDDL 许可、公众自由使用,
// 但官方 about 页称 Data published as ODbL,两处口径冲突未清,
// 不假设 blanket 商用再分发),commercialAll=false、
// attributionRequired=true,商用停报掌舵人;
// 接口未给总数字段 totalResults=null 不垫数,实查返回 3 站
// limit=3 口径、非 openSenseMap 全集,样本前三非全部明细;
// 样本只收 id/name/model/exposure,不收经纬度/图片/描述/链接明细。
// 真读 done=复抓 1182B sha 全等无漂移+id/name/model/exposure
// match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateOpensensemapBoxesCatalogCard, type OpensensemapBoxesCatalogCard,
} from './opensensemap-boxes-catalog-card';
import {
  buildOpensensemapBoxesSendJudgePack, judgeOpensensemapBoxesBaweiInitial,
  type OpensensemapBoxesSendJudgePack, type OpensensemapBoxesBaweiDim,
} from './opensensemap-boxes-send-judge-pack';
import { judgeOpensensemapBoxesBawei } from './opensensemap-boxes-bawei-verdict';
import {
  validateOpensensemapBoxesTrueReadback, type OpensensemapBoxesTrueReadback,
} from './opensensemap-boxes-true-readback';
import {
  validateOpensensemapBoxesLicenseCheck, type OpensensemapBoxesLicenseCheck,
} from './opensensemap-boxes-license-check';

export type OpensensemapBoxesChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface OpensensemapBoxesChainStage {
  stage: string; state: OpensensemapBoxesChainStageState; evidence: string; pending: string | null;
}
export interface OpensensemapBoxesChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: OpensensemapBoxesBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface OpensensemapBoxesTrueChain {
  source: 'opensensemap-boxes'; kind: 'opensensemap-boxes-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: OpensensemapBoxesChainStage[];
  sendJudgePack: OpensensemapBoxesSendJudgePack;
  bawei: OpensensemapBoxesChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface OpensensemapBoxesTrueChainInput {
  catalog: OpensensemapBoxesCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleOpensensemapBoxesTrueChain(
  input: OpensensemapBoxesTrueChainInput,
): OpensensemapBoxesTrueChain {
  const card = validateOpensensemapBoxesCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildOpensensemapBoxesSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: OpensensemapBoxesTrueReadback | null = input.readback === undefined
    ? null : validateOpensensemapBoxesTrueReadback(card, input.readback);
  const lic: OpensensemapBoxesLicenseCheck | null = input.license === undefined
    ? null : validateOpensensemapBoxesLicenseCheck(sha, input.license);
  let bawei: OpensensemapBoxesChainBawei;
  if (rb && lic) {
    const v = judgeOpensensemapBoxesBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeOpensensemapBoxesBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('opensensemap-boxes true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: OpensensemapBoxesChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(接口未给总数字段不垫数,实查返回 3 站 limit=3 口径、非 openSenseMap 全集,样本前三非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.id).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,条款 PDDL 与 about 页 ODbL 口径冲突未清,commercialAll=false attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'opensensemap-boxes', kind: 'opensensemap-boxes-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
