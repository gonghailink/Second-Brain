// 意义引擎第七十九门 Docker Hub 仓库搜索真链总装核（CMD254·liudi-real-s6d8-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 repoName 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted:Docker Terms of Use 管辖 Docker Hub 含匿名
// Free Hub Access,自动化访问仅许经文档 API 并在公布限额内,Docker
// Images 仅许免费捆绑/并入自有软件产品再分发、不得单独再分发,
// 用户内容/镜像权利逐仓库核,无无条件商用再分发,商用停报掌舵人),
// attributionRequired=false,不冒充已售卖/已验收;
// totalResults=1147 为 count、query=climate 查询口径,样本为第一页
// 三条,非全部仓库明细;样本只收 repoName/starCount/pullCount/
// isAutomated/isOfficial,不收 short_description/repo_owner。
// 真读 done=逐 repoName 官方 repositories 真抓 match 3/3
// (pullCount 活数漂移如实记 pullDrift +3/+2/0),不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateDockerHubRepositoriesCatalogCard,
  type DockerHubRepositoriesCatalogCard,
} from './docker-hub-repositories-catalog-card';
import {
  buildDockerHubRepositoriesSendJudgePack, judgeDockerHubRepositoriesBaweiInitial,
  type DockerHubRepositoriesSendJudgePack, type DockerHubRepositoriesBaweiDim,
} from './docker-hub-repositories-send-judge-pack';
import { judgeDockerHubRepositoriesBawei } from './docker-hub-repositories-bawei-verdict';
import {
  validateDockerHubRepositoriesTrueReadback, type DockerHubRepositoriesTrueReadback,
} from './docker-hub-repositories-true-readback';
import {
  validateDockerHubRepositoriesLicenseCheck, type DockerHubRepositoriesLicenseCheck,
} from './docker-hub-repositories-license-check';

export type DockerHubRepositoriesChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface DockerHubRepositoriesChainStage {
  stage: string; state: DockerHubRepositoriesChainStageState; evidence: string; pending: string | null;
}
export interface DockerHubRepositoriesChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: DockerHubRepositoriesBaweiDim[];
  commercialAll: false; attributionRequired: false; catalogSha256: string;
}
export interface DockerHubRepositoriesTrueChain {
  source: 'docker-hub-repositories'; kind: 'docker-hub-repositories-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: DockerHubRepositoriesChainStage[];
  sendJudgePack: DockerHubRepositoriesSendJudgePack;
  bawei: DockerHubRepositoriesChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: false;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface DockerHubRepositoriesTrueChainInput {
  catalog: DockerHubRepositoriesCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleDockerHubRepositoriesTrueChain(input: DockerHubRepositoriesTrueChainInput): DockerHubRepositoriesTrueChain {
  const card = validateDockerHubRepositoriesCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildDockerHubRepositoriesSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: DockerHubRepositoriesTrueReadback | null = input.readback === undefined
    ? null : validateDockerHubRepositoriesTrueReadback(card, input.readback);
  const lic: DockerHubRepositoriesLicenseCheck | null = input.license === undefined
    ? null : validateDockerHubRepositoriesLicenseCheck(sha, input.license);
  let bawei: DockerHubRepositoriesChainBawei;
  if (rb && lic) {
    const v = judgeDockerHubRepositoriesBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeDockerHubRepositoriesBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,attributionRequired=false(无署名义务声明)
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('docker-hub-repositories true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: DockerHubRepositoriesChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(count query=climate 查询口径,样本第一页三条非全部仓库明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-repository checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults}(未漂移) entries=${rb.entries.map((e) => `${e.repoName}:star${e.starCount}:pull${e.pullCount}(drift+${e.pullDrift})`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 repoName 官方 repositories 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,Docker Terms of Use 管辖 Docker Hub 含匿名 Free Hub Access,自动化访问仅许经文档 API 并在公布限额内,Docker Images 仅许免费捆绑/并入自有软件产品再分发、不得单独再分发,用户内容/镜像权利逐仓库核,无无条件商用再分发,commercialAll=false,商用停报掌舵人,attributionRequired=false']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'docker-hub-repositories', kind: 'docker-hub-repositories-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: false,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
