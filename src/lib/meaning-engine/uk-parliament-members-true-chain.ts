// 意义引擎第三十七门 UK Parliament Members 真链总装核（CMD254·liudi-real-s6aw-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与成员 id 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=true 仅本源
// Open Parliament Licence v3.0 范围,须署名 "Contains Parliamentary
// information licensed under the Open Parliament Licence v3.0.",
// 豁免含 personal data、Royal Arms/Crowned Portcullis、第三方权利,
// 不得暗示官方地位/背书,不冒充已售卖/已验收;
// totalResults=53 为 Name=Smith 查询口径,非全部议会成员/全部历史成员。
// 真读 done=逐成员 Members/{id} 真抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateUkParliamentMembersCatalogCard,
  type UkParliamentMembersCatalogCard,
} from './uk-parliament-members-catalog-card';
import {
  buildUkParliamentMembersSendJudgePack, judgeUkParliamentMembersBaweiInitial,
  type UkParliamentMembersSendJudgePack, type UkParliamentMembersBaweiDim,
} from './uk-parliament-members-send-judge-pack';
import { judgeUkParliamentMembersBawei } from './uk-parliament-members-bawei-verdict';
import {
  validateUkParliamentMembersTrueReadback,
  type UkParliamentMembersTrueReadback,
} from './uk-parliament-members-true-readback';
import {
  validateUkParliamentMembersLicenseCheck,
  type UkParliamentMembersLicenseCheck,
} from './uk-parliament-members-license-check';

export type UkParliamentMembersChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface UkParliamentMembersChainStage {
  stage: string; state: UkParliamentMembersChainStageState; evidence: string; pending: string | null;
}
export interface UkParliamentMembersChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: UkParliamentMembersBaweiDim[];
  commercialAll: boolean; attributionRequired: true; catalogSha256: string;
}
export interface UkParliamentMembersTrueChain {
  source: 'uk-parliament-members'; kind: 'uk-parliament-members-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: number[];
  stages: UkParliamentMembersChainStage[];
  sendJudgePack: UkParliamentMembersSendJudgePack;
  bawei: UkParliamentMembersChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: true;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface UkParliamentMembersTrueChainInput {
  catalog: UkParliamentMembersCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleUkParliamentMembersTrueChain(
  input: UkParliamentMembersTrueChainInput,
): UkParliamentMembersTrueChain {
  const card = validateUkParliamentMembersCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildUkParliamentMembersSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: UkParliamentMembersTrueReadback | null = input.readback === undefined
    ? null : validateUkParliamentMembersTrueReadback(card, input.readback);
  const lic: UkParliamentMembersLicenseCheck | null = input.license === undefined
    ? null : validateUkParliamentMembersLicenseCheck(sha, input.license);
  let bawei: UkParliamentMembersChainBawei;
  if (rb && lic) {
    const v = judgeUkParliamentMembersBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeUkParliamentMembersBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,署名义务恒 true
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('uk-parliament-members true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: UkParliamentMembersChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(Name=Smith查询口径非全部议会成员/全部历史成员) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-member Members/{id} checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} members=${rb.entries.map((e) => `${e.id}:${e.nameDisplayAs}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐成员真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:Open Parliament Licence v3.0,commercialAll=true 仅本源范围,须署名 Contains Parliamentary information licensed under the Open Parliament Licence v3.0.,豁免含 personal data/Royal Arms/Crowned Portcullis/第三方权利,不得暗示官方地位/背书']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'uk-parliament-members', kind: 'uk-parliament-members-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: true,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
