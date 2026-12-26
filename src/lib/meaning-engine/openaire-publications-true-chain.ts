// 意义引擎第八十七门 OpenAIRE 出版物检索真链总装核（CMD254·liudi-real-s3d1-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 objIdentifier 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted:OpenAIRE 服务条款 v1.3 载除另有明确规定外全部
// 服务内容以 CC BY-SA 4.0 或后续版本授权,逐记录权利/第三方内容可
// 另有规定,无无条件商用再分发,商用停报掌舵人),
// attributionRequired=true,不冒充已售卖/已验收;
// totalResults=634271 为 response.header.total title=climate 查询口径,
// 样本为第一页三条,非全部 OpenAIRE 出版物明细;
// 样本只收 objIdentifier/title/dateOfAcceptance/bestAccessRight,
// 不收作者/摘要/全文链接。
// 真读 done=逐 title 官方 search 真抓首条 match 3/3
// (objIdentifier 查询参数官方不支持,如实登记,不冒充逐 id 端点),
// 不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateOpenaireCatalogCard, type OpenaireCatalogCard,
} from './openaire-publications-catalog-card';
import {
  buildOpenaireSendJudgePack, judgeOpenaireBaweiInitial,
  type OpenaireSendJudgePack, type OpenaireBaweiDim,
} from './openaire-publications-send-judge-pack';
import { judgeOpenaireBawei } from './openaire-publications-bawei-verdict';
import {
  validateOpenaireTrueReadback, type OpenaireTrueReadback,
} from './openaire-publications-true-readback';
import {
  validateOpenaireLicenseCheck, type OpenaireLicenseCheck,
} from './openaire-publications-license-check';

export type OpenaireChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface OpenaireChainStage {
  stage: string; state: OpenaireChainStageState; evidence: string; pending: string | null;
}
export interface OpenaireChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: OpenaireBaweiDim[];
  commercialAll: false; attributionRequired: true; catalogSha256: string;
}
export interface OpenaireTrueChain {
  source: 'openaire-publications'; kind: 'openaire-publications-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: OpenaireChainStage[];
  sendJudgePack: OpenaireSendJudgePack;
  bawei: OpenaireChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: true;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface OpenaireTrueChainInput {
  catalog: OpenaireCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleOpenaireTrueChain(input: OpenaireTrueChainInput): OpenaireTrueChain {
  const card = validateOpenaireCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildOpenaireSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: OpenaireTrueReadback | null = input.readback === undefined
    ? null : validateOpenaireTrueReadback(card, input.readback);
  const lic: OpenaireLicenseCheck | null = input.license === undefined
    ? null : validateOpenaireLicenseCheck(sha, input.license);
  let bawei: OpenaireChainBawei;
  if (rb && lic) {
    const v = judgeOpenaireBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeOpenaireBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,attributionRequired=true(CC BY-SA 署名)
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('openaire-publications true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: OpenaireChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(response.header.total title=climate 查询口径,样本第一页三条非全部 OpenAIRE 出版物明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-title checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults}(未漂移) entries=${rb.entries.map((e) => `${e.objIdentifier}:${e.dateOfAcceptance}:${e.bestAccessRight}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 title 官方 search 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,OpenAIRE 服务条款 v1.3 载除另有明确规定外全部服务内容以 CC BY-SA 4.0 或后续版本授权,逐记录权利/第三方内容可另有规定,无无条件商用再分发,commercialAll=false,商用停报掌舵人,attributionRequired=true']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'openaire-publications', kind: 'openaire-publications-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: true,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
