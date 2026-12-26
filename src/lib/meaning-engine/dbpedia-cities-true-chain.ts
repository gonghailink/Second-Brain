// 意义引擎第一百五十九门 DBpedia 城市实体真链总装核
// (CMD254·liudi-real-s2m19-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,CC BY-SA 3.0+GFDL,ShareAlike copyleft+署名
// 义务,未给无条件 blanket 商用再分发许可,非无条件商用),
// attributionRequired=true,商用停报掌舵人,不冒充已售卖/已验收;
// totalResults=null(SPARQL LIMIT 3 接口未给总数不垫数,样本口径非
// DBpedia 全集,样本前三条非全部城市明细);
// 样本只收 uri/label,不收 abstract/坐标/人口。
// 真读 done=复抓同字节 628B+sha 全等+身份 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateDbpediaCatalogCard, type DbpediaCatalogCard,
} from './dbpedia-cities-catalog-card';
import {
  buildDbpediaSendJudgePack, judgeDbpediaBaweiInitial,
  type DbpediaSendJudgePack, type DbpediaBaweiDim,
} from './dbpedia-cities-send-judge-pack';
import { judgeDbpediaBawei } from './dbpedia-cities-bawei-verdict';
import {
  validateDbpediaTrueReadback, type DbpediaTrueReadback,
} from './dbpedia-cities-true-readback';
import {
  validateDbpediaLicenseCheck, type DbpediaLicenseCheck,
} from './dbpedia-cities-license-check';

export type DbpediaChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface DbpediaChainStage {
  stage: string; state: DbpediaChainStageState; evidence: string; pending: string | null;
}
export interface DbpediaChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: DbpediaBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface DbpediaTrueChain {
  source: 'dbpedia-cities'; kind: 'dbpedia-cities-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: DbpediaChainStage[];
  sendJudgePack: DbpediaSendJudgePack;
  bawei: DbpediaChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface DbpediaTrueChainInput {
  catalog: DbpediaCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleDbpediaTrueChain(
  input: DbpediaTrueChainInput,
): DbpediaTrueChain {
  const card = validateDbpediaCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildDbpediaSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: DbpediaTrueReadback | null = input.readback === undefined
    ? null : validateDbpediaTrueReadback(card, input.readback);
  const lic: DbpediaLicenseCheck | null = input.license === undefined
    ? null : validateDbpediaLicenseCheck(sha, input.license);
  let bawei: DbpediaChainBawei;
  if (rb && lic) {
    const v = judgeDbpediaBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeDbpediaBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('dbpedia-cities true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: DbpediaChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=null(SPARQL LIMIT 3接口未给总数不垫数,样本前三非全部明细) sample=${pack.catalog.sampleCount} entries=${pack.entries.map((e) => e.label).join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=null refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.label).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(CC BY-SA 3.0+GFDL,ShareAlike copyleft+署名义务,未给无条件blanket商用再分发许可,非无条件商用),attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'dbpedia-cities', kind: 'dbpedia-cities-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
