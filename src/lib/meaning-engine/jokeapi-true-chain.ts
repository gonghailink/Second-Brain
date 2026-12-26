// 意义引擎第二百零三门 JokeAPI 笑话目录真链总装核
// (CMD254·liudi-real-s6k79-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(Pun/single/73 / Pun/twopart/170 / Misc/twopart/80)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;许可 checked-restricted
// (Sv443 文档与软件 MIT 须保留声明、托管笑话数据无 blanket 商用
// 再分发许可、社区投稿),commercialAll=false、
// attributionRequired=true,商用停报掌舵人;
// safe-mode amount=3 是查询量非全集总数 totalResults=null 不垫数,
// 样本三条非全部明细,/joke/Any 口径非 JokeAPI 全集;
// 样本只收 category/type/id,不收 joke/setup/delivery/flags 明细。
// 真读 done=复抓 1631B 随机列表漂移 listMatchCount=0 如实标注+
// 按 id 复抓 category/type/id match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateJokeapiCatalogCard, type JokeapiCatalogCard,
} from './jokeapi-catalog-card';
import {
  buildJokeapiSendJudgePack, judgeJokeapiBaweiInitial,
  type JokeapiSendJudgePack, type JokeapiBaweiDim,
} from './jokeapi-send-judge-pack';
import { judgeJokeapiBawei } from './jokeapi-bawei-verdict';
import {
  validateJokeapiTrueReadback, type JokeapiTrueReadback,
} from './jokeapi-true-readback';
import {
  validateJokeapiLicenseCheck, type JokeapiLicenseCheck,
} from './jokeapi-license-check';

export type JokeapiChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface JokeapiChainStage {
  stage: string; state: JokeapiChainStageState; evidence: string; pending: string | null;
}
export interface JokeapiChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: JokeapiBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface JokeapiTrueChain {
  source: 'jokeapi'; kind: 'jokeapi-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: number[];
  stages: JokeapiChainStage[];
  sendJudgePack: JokeapiSendJudgePack;
  bawei: JokeapiChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface JokeapiTrueChainInput {
  catalog: JokeapiCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleJokeapiTrueChain(
  input: JokeapiTrueChainInput,
): JokeapiTrueChain {
  const card = validateJokeapiCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildJokeapiSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: JokeapiTrueReadback | null = input.readback === undefined
    ? null : validateJokeapiTrueReadback(card, input.readback);
  const lic: JokeapiLicenseCheck | null = input.license === undefined
    ? null : validateJokeapiLicenseCheck(sha, input.license);
  let bawei: JokeapiChainBawei;
  if (rb && lic) {
    const v = judgeJokeapiBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeJokeapiBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('jokeapi true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: JokeapiChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(amount=3查询量非全集总数不垫数、样本三条非全部明细) sample=${pack.catalog.sampleCount} entries=${pack.entries.map((e) => `${e.category}/${e.type}/${e.id}`).join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} listMatch=${rb.listMatchCount} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => `${e.category}/${e.type}/${e.id}`).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,Sv443 文档与软件 MIT、托管笑话数据无 blanket 商用再分发许可,commercialAll=false attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'jokeapi', kind: 'jokeapi-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
