// 意义引擎第十三门 openFDA 真链总装核（CMD254·liudi-real-s3u-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与条目 recallNumber 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:真读 3/3+许可 checked(CC0)齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍 pending 不垫数;commercialAll=true 仅指 openFDA CC0 1.0
// 公有领域奉献下本药品召回数据(第三方/GMDN 标记数据除外,署名请求非强制),
// 不冒充已售卖/已验收;totalResults=18237 为 meta.results.total 召回
// 记录总数,非样本数。真读 done=per-recall_number 真抓对版,不等于 gw
// 送判已回。chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,pending 清单逐项列明,不垫数、不自销账。
import { validateOpenFdaCatalogCard, type OpenFdaCatalogCard } from './openfda-catalog-card';
import {
  buildOpenFdaSendJudgePack, judgeOpenFdaBaweiInitial,
  type OpenFdaSendJudgePack, type OpenFdaBaweiDim,
} from './openfda-send-judge-pack';
import { judgeOpenFdaBawei } from './openfda-bawei-verdict';
import { validateOpenFdaTrueReadback, type OpenFdaTrueReadback } from './openfda-true-readback';
import { validateOpenFdaLicenseCheck, type OpenFdaLicenseCheck } from './openfda-license-check';

export type OpenFdaChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface OpenFdaChainStage {
  stage: string; state: OpenFdaChainStageState; evidence: string; pending: string | null;
}
export interface OpenFdaChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: OpenFdaBaweiDim[];
  commercialAll: boolean; catalogSha256: string;
}
export interface OpenFdaTrueChain {
  source: 'openfda-drug-enforcement'; kind: 'openfda-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; recallNumbers: string[];
  stages: OpenFdaChainStage[];
  sendJudgePack: OpenFdaSendJudgePack;
  bawei: OpenFdaChainBawei;
  baweiPass: boolean;
  commercialAll: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface OpenFdaTrueChainInput {
  catalog: OpenFdaCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleOpenFdaTrueChain(input: OpenFdaTrueChainInput): OpenFdaTrueChain {
  const card = validateOpenFdaCatalogCard(input.catalog);
  const sha = card.sha256;
  // 段2 送判包:内部校验 source/door/route/http/sha/recall序,造假直接抛,不进总装
  const pack = buildOpenFdaSendJudgePack(card, { expectedSha256: sha });
  const recallNumbers = pack.catalog.recallNumbers;
  // 补维证据必须与目录卡同一把钥匙、同一批 recallNumber 同序,对不上不串链
  // (防拿别批证据拼闭环);各 validator 内含 sha/序/字段对账。
  const rb: OpenFdaTrueReadback | null = input.readback === undefined
    ? null : validateOpenFdaTrueReadback(card, input.readback);
  const lic: OpenFdaLicenseCheck | null = input.license === undefined
    ? null : validateOpenFdaLicenseCheck(sha, input.license);
  // 段3 八维判定:真读+许可齐才走更新判定;缺任一仍初判 pending,不垫数。
  let bawei: OpenFdaChainBawei;
  if (rb && lic) {
    const v = judgeOpenFdaBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeOpenFdaBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('openfda true-chain bawei sha mismatch');
  // 段4 真读回读:done 只认 checked/match 全对版
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === recallNumbers.length && rb.matchCount === recallNumbers.length;
  const stages: OpenFdaChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(meta.results.total召回记录总数) sample=${pack.catalog.sampleCount} recall=${recallNumbers.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-recall_number真抓 checked=${rb.checked} match=${rb.matchCount}/${recallNumbers.length} trueReadback=${rb.trueReadback}` : '无真读证据',
      pending: readbackDone ? null : '待 per-recall_number 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:openFDA CC0-1.0 checked,commercialAll=true 仅指本药品召回数据公有领域奉献(第三方/GMDN 标记数据除外,署名请求非强制),不冒充已售卖/已验收']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'openfda-drug-enforcement', kind: 'openfda-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, recallNumbers, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
