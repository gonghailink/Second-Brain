// 意义引擎第一百九十五门 Disney 角色目录真链总装核
// (CMD254·liudi-real-s1m60-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(112 Achilles / 18 Abigail the Cow / 16 Abdullah)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;许可 checked-restricted
// (BSD 代码须保留版权/许可声明,项目不主张数据/图片所有权,Disney 与
// 角色为 Walt Disney Company 商标,信息收集自 Disney Wiki,角色数据/
// 图片无 blanket 商用再分发许可;机构 Manu Castrillon 与 Disney 粉丝
// 贡献者,非官方粉丝项目非 Walt Disney),commercialAll=false、
// attributionRequired=true,商用停报掌舵人;info.count=3 为 page-size
// 口径、totalPages=3274,接口未给角色总数字段 totalResults=null 不垫数,
// 本次实查第一页 3 个角色、样本前三非全部明细;样本只收 id/name,
// 不收 films/tvShows/imageUrl 明细。
// 真读 done=复抓同字节 1058B+sha 全等无漂移+id/name match 3/3,
// 不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateDisneyCharactersCatalogCard, type DisneyCharactersCatalogCard,
} from './disney-characters-catalog-card';
import {
  buildDisneyCharactersSendJudgePack, judgeDisneyCharactersBaweiInitial,
  type DisneyCharactersSendJudgePack, type DisneyCharactersBaweiDim,
} from './disney-characters-send-judge-pack';
import { judgeDisneyCharactersBawei } from './disney-characters-bawei-verdict';
import {
  validateDisneyCharactersTrueReadback, type DisneyCharactersTrueReadback,
} from './disney-characters-true-readback';
import {
  validateDisneyCharactersLicenseCheck, type DisneyCharactersLicenseCheck,
} from './disney-characters-license-check';

export type DisneyCharactersChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface DisneyCharactersChainStage {
  stage: string; state: DisneyCharactersChainStageState; evidence: string; pending: string | null;
}
export interface DisneyCharactersChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: DisneyCharactersBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface DisneyCharactersTrueChain {
  source: 'disney-characters'; kind: 'disney-characters-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: number[];
  stages: DisneyCharactersChainStage[];
  sendJudgePack: DisneyCharactersSendJudgePack;
  bawei: DisneyCharactersChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface DisneyCharactersTrueChainInput {
  catalog: DisneyCharactersCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleDisneyCharactersTrueChain(
  input: DisneyCharactersTrueChainInput,
): DisneyCharactersTrueChain {
  const card = validateDisneyCharactersCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildDisneyCharactersSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: DisneyCharactersTrueReadback | null = input.readback === undefined
    ? null : validateDisneyCharactersTrueReadback(card, input.readback);
  const lic: DisneyCharactersLicenseCheck | null = input.license === undefined
    ? null : validateDisneyCharactersLicenseCheck(sha, input.license);
  let bawei: DisneyCharactersChainBawei;
  if (rb && lic) {
    const v = judgeDisneyCharactersBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeDisneyCharactersBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('disney-characters true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: DisneyCharactersChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(info.count=3为page-size口径、totalPages=3274,接口未给角色总数字段不垫数,本次实查第一页3个角色、样本前三非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.name).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,BSD 代码须保留版权/许可声明,项目不主张数据/图片所有权,Disney 商标归 Walt Disney,角色数据/图片无 blanket 商用再分发许可,commercialAll=false attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'disney-characters', kind: 'disney-characters-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
