// 意义引擎第一百五十三门 SSB 挪威统计局主题目录真链总装核
// (CMD254·liudi-real-s1m11-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与主题序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=true
// 仅指本源官方 ssb.no/en/api 明示 CC BY 4.0、attributionRequired=true,
// 非已售/已验收;totalResults=null(接口返回主题数组未给总数不垫数,
// 返回 23 行主题清单口径、样本前三条非全部明细);
// 样本只收 id/type/text,不收下级表/变量/数值明细。
// 真读 done=复抓同字节 1314B+sha 全等+身份 match 3/3,
// 不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateSsbCatalogCard, type SsbCatalogCard,
} from './ssb-subjects-catalog-card';
import {
  buildSsbSendJudgePack, judgeSsbBaweiInitial,
  type SsbSendJudgePack, type SsbBaweiDim,
} from './ssb-subjects-send-judge-pack';
import { judgeSsbBawei } from './ssb-subjects-bawei-verdict';
import {
  validateSsbTrueReadback, type SsbTrueReadback,
} from './ssb-subjects-true-readback';
import {
  validateSsbLicenseCheck, type SsbLicenseCheck,
} from './ssb-subjects-license-check';

export type SsbChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface SsbChainStage {
  stage: string; state: SsbChainStageState; evidence: string; pending: string | null;
}
export interface SsbChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: SsbBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface SsbTrueChain {
  source: 'ssb-subjects'; kind: 'ssb-subjects-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: SsbChainStage[];
  sendJudgePack: SsbSendJudgePack;
  bawei: SsbChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface SsbTrueChainInput {
  catalog: SsbCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleSsbTrueChain(
  input: SsbTrueChainInput,
): SsbTrueChain {
  const card = validateSsbCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildSsbSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: SsbTrueReadback | null = input.readback === undefined
    ? null : validateSsbTrueReadback(card, input.readback);
  const lic: SsbLicenseCheck | null = input.license === undefined
    ? null : validateSsbLicenseCheck(sha, input.license);
  let bawei: SsbChainBawei;
  if (rb && lic) {
    const v = judgeSsbBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeSsbBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('ssb-subjects true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: SsbChainStage[] = [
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
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=null refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => `${e.id}:${e.text}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked,commercialAll=true 仅本源 CC BY 4.0(官方 ssb.no/en/api),attributionRequired=true,非已售/已验收']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'ssb-subjects', kind: 'ssb-subjects-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
