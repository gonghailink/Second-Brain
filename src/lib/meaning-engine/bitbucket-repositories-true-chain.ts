// 意义引擎第一百六十七门 Bitbucket 公开仓库目录真链总装核
// (CMD254·liudi-real-s2m27-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(atlassian/atlassian-event /
// atlassian/atlassian-plugins / atlassian/atlassian-refapp)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,Atlassian Customer Agreement 第13节 Ownership
// 明示除协议明示外双方互不授予知识产权权利/许可,Customer 拥有
// Customer Data 与 Customer Materials 的全部知识产权;仓库内容与
// 元数据权利归工作区/仓库所有者、按各自许可,未见 Bitbucket API
// 仓库元数据 blanket 再分发许可),attributionRequired=true,商用停报
// 掌舵人,不冒充已售卖/已验收;接口明示 size=406 明标 atlassian
// 工作区公开仓库口径、非 Bitbucket 全集,样本前三非全部明细;样本
// 只收 fullName/slug/language,不收 description/links/owner/website。
// 真读 done=复抓同字节 9664B+sha 全等+fullName/slug/language
// match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateBitbucketRepositoriesCatalogCard, type BitbucketRepositoriesCatalogCard,
} from './bitbucket-repositories-catalog-card';
import {
  buildBitbucketRepositoriesSendJudgePack, judgeBitbucketRepositoriesBaweiInitial,
  type BitbucketRepositoriesSendJudgePack, type BitbucketRepositoriesBaweiDim,
} from './bitbucket-repositories-send-judge-pack';
import { judgeBitbucketRepositoriesBawei } from './bitbucket-repositories-bawei-verdict';
import {
  validateBitbucketRepositoriesTrueReadback, type BitbucketRepositoriesTrueReadback,
} from './bitbucket-repositories-true-readback';
import {
  validateBitbucketRepositoriesLicenseCheck, type BitbucketRepositoriesLicenseCheck,
} from './bitbucket-repositories-license-check';

export type BitbucketRepositoriesChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface BitbucketRepositoriesChainStage {
  stage: string; state: BitbucketRepositoriesChainStageState; evidence: string; pending: string | null;
}
export interface BitbucketRepositoriesChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: BitbucketRepositoriesBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface BitbucketRepositoriesTrueChain {
  source: 'bitbucket-repositories'; kind: 'bitbucket-repositories-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: BitbucketRepositoriesChainStage[];
  sendJudgePack: BitbucketRepositoriesSendJudgePack;
  bawei: BitbucketRepositoriesChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface BitbucketRepositoriesTrueChainInput {
  catalog: BitbucketRepositoriesCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleBitbucketRepositoriesTrueChain(
  input: BitbucketRepositoriesTrueChainInput,
): BitbucketRepositoriesTrueChain {
  const card = validateBitbucketRepositoriesCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildBitbucketRepositoriesSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: BitbucketRepositoriesTrueReadback | null = input.readback === undefined
    ? null : validateBitbucketRepositoriesTrueReadback(card, input.readback);
  const lic: BitbucketRepositoriesLicenseCheck | null = input.license === undefined
    ? null : validateBitbucketRepositoriesLicenseCheck(sha, input.license);
  let bawei: BitbucketRepositoriesChainBawei;
  if (rb && lic) {
    const v = judgeBitbucketRepositoriesBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeBitbucketRepositoriesBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('bitbucket-repositories true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: BitbucketRepositoriesChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=406(size=406 atlassian 工作区公开仓库口径、非 Bitbucket 全集,样本前三非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.fullName).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(未见 Bitbucket API 仓库元数据 blanket 再分发许可),attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'bitbucket-repositories', kind: 'bitbucket-repositories-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
