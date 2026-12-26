// 意义引擎第三十二门 GitHub 公开仓库真链总装核（CMD254·liudi-real-s3ap-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 fullName 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false 单列
// (各仓库 MIT/BSD-3-Clause 保留声明 + GitHub Terms/API 限制,
// attributionRequired=true,涉商用停报掌舵人,不冒充已售卖/已验收);
// totalResults=92 为 language:typescript stars:>50000 查询口径,
// 非全部 GitHub 仓库。真读 done=逐 fullName 官方 GET match 3/3
// (stargazersCount 活数漂移 morluto/rea +1 诚实记录),不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,pending 清单逐项列明,不垫数、不自销账。
import { validateGithubReposCatalogCard, type GithubReposCatalogCard } from './github-repos-catalog-card';
import {
  buildGithubReposSendJudgePack, judgeGithubReposBaweiInitial,
  type GithubReposSendJudgePack, type GithubReposBaweiDim,
} from './github-repos-send-judge-pack';
import { judgeGithubReposBawei } from './github-repos-bawei-verdict';
import { validateGithubReposTrueReadback, type GithubReposTrueReadback } from './github-repos-true-readback';
import { validateGithubReposLicenseCheck, type GithubReposLicenseCheck } from './github-repos-license-check';

export type GithubReposChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface GithubReposChainStage {
  stage: string; state: GithubReposChainStageState; evidence: string; pending: string | null;
}
export interface GithubReposChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: GithubReposBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface GithubReposTrueChain {
  source: 'github-repos'; kind: 'github-repos-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: GithubReposChainStage[];
  sendJudgePack: GithubReposSendJudgePack;
  bawei: GithubReposChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface GithubReposTrueChainInput {
  catalog: GithubReposCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleGithubReposTrueChain(input: GithubReposTrueChainInput): GithubReposTrueChain {
  const card = validateGithubReposCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildGithubReposSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: GithubReposTrueReadback | null = input.readback === undefined
    ? null : validateGithubReposTrueReadback(card, input.readback);
  const lic: GithubReposLicenseCheck | null = input.license === undefined
    ? null : validateGithubReposLicenseCheck(sha, input.license);
  let bawei: GithubReposChainBawei;
  if (rb && lic) {
    const v = judgeGithubReposBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeGithubReposBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:初判 commercialAll=false,许可核后仍 false(checked-restricted),须署名/保留声明
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('github-repos true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: GithubReposChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(language:typescript stars:>50000查询口径非全部GitHub仓库) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-repo GET checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} repos=${rb.entries.map((e) => e.fullName).join(',')} starsDrift=${rb.entries.map((e) => e.starsDrift).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 fullName 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:各仓库 MIT/BSD-3-Clause 保留声明 + GitHub Terms/API 限制,commercialAll=false 非无条件,attributionRequired=true,涉商用停报掌舵人,不冒充已售卖/已验收']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'github-repos', kind: 'github-repos-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
