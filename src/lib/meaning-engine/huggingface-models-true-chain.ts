// 意义引擎第八十八门 Hugging Face 模型检索真链总装核（CMD254·liudi-real-s6e6-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 id 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted:模型许可逐模型,样本 license:apache-2.0/无 license
// 标签/license:apache-2.0,Terms of Service 未给模型注册表数据一揽子
// 商用再分发,复用条件逐模型适用,商用停报掌舵人),
// attributionRequired=false(无一揽子署名义务声明,逐模型许可条件自循),
// 不冒充已售卖/已验收;
// totalResults=null(响应未给 X-Total-Count 总数头不垫数,
// search=climate 按 downloads 降序查询口径,样本第一页三条非全部模型明细);
// 样本只收 id/downloads/likes/pipelineTag,不收 tags/_id/createdAt。
// 真读 done=逐 id 官方 /api/models/{id} 真抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateHuggingFaceCatalogCard, type HuggingFaceCatalogCard,
} from './huggingface-models-catalog-card';
import {
  buildHuggingFaceSendJudgePack, judgeHuggingFaceBaweiInitial,
  type HuggingFaceSendJudgePack, type HuggingFaceBaweiDim,
} from './huggingface-models-send-judge-pack';
import { judgeHuggingFaceBawei } from './huggingface-models-bawei-verdict';
import {
  validateHuggingFaceTrueReadback, type HuggingFaceTrueReadback,
} from './huggingface-models-true-readback';
import {
  validateHuggingFaceLicenseCheck, type HuggingFaceLicenseCheck,
} from './huggingface-models-license-check';

export type HuggingFaceChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface HuggingFaceChainStage {
  stage: string; state: HuggingFaceChainStageState; evidence: string; pending: string | null;
}
export interface HuggingFaceChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: HuggingFaceBaweiDim[];
  commercialAll: false; attributionRequired: false; catalogSha256: string;
}
export interface HuggingFaceTrueChain {
  source: 'huggingface-models'; kind: 'huggingface-models-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: HuggingFaceChainStage[];
  sendJudgePack: HuggingFaceSendJudgePack;
  bawei: HuggingFaceChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: false;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface HuggingFaceTrueChainInput {
  catalog: HuggingFaceCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleHuggingFaceTrueChain(input: HuggingFaceTrueChainInput): HuggingFaceTrueChain {
  const card = validateHuggingFaceCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildHuggingFaceSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: HuggingFaceTrueReadback | null = input.readback === undefined
    ? null : validateHuggingFaceTrueReadback(card, input.readback);
  const lic: HuggingFaceLicenseCheck | null = input.license === undefined
    ? null : validateHuggingFaceLicenseCheck(sha, input.license);
  let bawei: HuggingFaceChainBawei;
  if (rb && lic) {
    const v = judgeHuggingFaceBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeHuggingFaceBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用/署名:commercialAll=false,attributionRequired=false
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('huggingface-models true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: HuggingFaceChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=null(无 X-Total-Count 总数头不垫数,search=climate 按 downloads 降序查询口径,样本第一页三条非全部模型明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-id checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=null(无总数头不垫数) entries=${rb.entries.map((e) => `${e.id}:downloads=${e.downloads}:likes=${e.likes}:${e.pipelineTag}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 id 官方 /api/models/{id} 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,模型许可逐模型(样本 license:apache-2.0/无 license 标签/license:apache-2.0),Terms of Service 未给模型注册表数据一揽子商用再分发,复用条件逐模型适用,commercialAll=false,商用停报掌舵人,attributionRequired=false']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'huggingface-models', kind: 'huggingface-models-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: false,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
