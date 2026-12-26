// 意义引擎第一百五十五门 Reactome 通路搜索真链总装核（CMD254·liudi-real-s2m15-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=true 仅指
// 本源数据 CC0 公共领域奉献(checked,含商用无需许可),非已售/已验收,
// attributionRequired=false(署名鼓励非必需);通路插图 CC BY 4.0、
// 软件 Apache 2.0 本样本未取。
// totalResults=905 为 numberOfMatches 查询全分组命中口径(query=
// apoptosis species=Homo sapiens),非 Reactome 全集,Pathway 分组
// entriesCount=194,样本前三条 Pathway 非全部明细;
// 样本只收 stId/name/type/species,不收 summation/interactors/
// participants 明细。
// 真读 done=复抓同字节 15681B+sha 全等+身份 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateReactomeCatalogCard, type ReactomeCatalogCard,
} from './reactome-search-catalog-card';
import {
  buildReactomeSendJudgePack, judgeReactomeBaweiInitial,
  type ReactomeSendJudgePack, type ReactomeBaweiDim,
} from './reactome-search-send-judge-pack';
import { judgeReactomeBawei } from './reactome-search-bawei-verdict';
import {
  validateReactomeTrueReadback, type ReactomeTrueReadback,
} from './reactome-search-true-readback';
import {
  validateReactomeLicenseCheck, type ReactomeLicenseCheck,
} from './reactome-search-license-check';

export type ReactomeChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface ReactomeChainStage {
  stage: string; state: ReactomeChainStageState; evidence: string; pending: string | null;
}
export interface ReactomeChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: ReactomeBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface ReactomeTrueChain {
  source: 'reactome-search'; kind: 'reactome-search-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: ReactomeChainStage[];
  sendJudgePack: ReactomeSendJudgePack;
  bawei: ReactomeChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface ReactomeTrueChainInput {
  catalog: ReactomeCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleReactomeTrueChain(
  input: ReactomeTrueChainInput,
): ReactomeTrueChain {
  const card = validateReactomeCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildReactomeSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: ReactomeTrueReadback | null = input.readback === undefined
    ? null : validateReactomeTrueReadback(card, input.readback);
  const lic: ReactomeLicenseCheck | null = input.license === undefined
    ? null : validateReactomeLicenseCheck(sha, input.license);
  let bawei: ReactomeChainBawei;
  if (rb && lic) {
    const v = judgeReactomeBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeReactomeBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('reactome-search true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: ReactomeChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=905(numberOfMatches查询全分组命中口径非Reactome全集,Pathway entriesCount=194,样本前三条Pathway非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.stId).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked,commercialAll=true仅指本源数据CC0公共领域奉献(含商用无需许可,非已售/已验收),attributionRequired=false(署名鼓励非必需);插图CC BY 4.0/软件Apache 2.0未取']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'reactome-search', kind: 'reactome-search-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
