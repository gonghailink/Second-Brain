// 意义引擎第二百零二门 Digimon 数码兽目录真链总装核
// (CMD254·liudi-real-s2m70-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(Koromon / Tsunomon / Yokomon)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;许可 checked-restricted
// (主页明示 Shadow Smith 的 simple API project、图片源 Digimon
// Wiki,但未给数据许可/再分发授权;Digimon 名称/图片权利归
// 权利方,无 blanket 商用再分发许可;机构 Shadow Smith,
// 非 Bandai 官方),commercialAll=false、
// attributionRequired=false,商用停报掌舵人;
// 裸数组未给总数字段 totalResults=null 不垫数,本次实查数组长 209
// (抓取口径)、样本前三非全部明细,/api/digimon 口径非 Digimon 全集;
// 样本只收 name/level,不收 img 明细。
// 真读 done=复抓同字节 20261B+sha 全等无漂移+name/level match 3/3,
// 不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateDigimonCatalogCard, type DigimonCatalogCard,
} from './digimon-catalog-card';
import {
  buildDigimonSendJudgePack, judgeDigimonBaweiInitial,
  type DigimonSendJudgePack, type DigimonBaweiDim,
} from './digimon-send-judge-pack';
import { judgeDigimonBawei } from './digimon-bawei-verdict';
import {
  validateDigimonTrueReadback, type DigimonTrueReadback,
} from './digimon-true-readback';
import {
  validateDigimonLicenseCheck, type DigimonLicenseCheck,
} from './digimon-license-check';

export type DigimonChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface DigimonChainStage {
  stage: string; state: DigimonChainStageState; evidence: string; pending: string | null;
}
export interface DigimonChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: DigimonBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface DigimonTrueChain {
  source: 'digimon'; kind: 'digimon-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: DigimonChainStage[];
  sendJudgePack: DigimonSendJudgePack;
  bawei: DigimonChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface DigimonTrueChainInput {
  catalog: DigimonCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleDigimonTrueChain(
  input: DigimonTrueChainInput,
): DigimonTrueChain {
  const card = validateDigimonCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildDigimonSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: DigimonTrueReadback | null = input.readback === undefined
    ? null : validateDigimonTrueReadback(card, input.readback);
  const lic: DigimonLicenseCheck | null = input.license === undefined
    ? null : validateDigimonLicenseCheck(sha, input.license);
  let bawei: DigimonChainBawei;
  if (rb && lic) {
    const v = judgeDigimonBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeDigimonBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('digimon true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: DigimonChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(裸数组未给总数字段不垫数,本次实查数组长209抓取口径、样本前三非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(' | ')} sha256=${sha}`,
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
      ? ['许可商用口径:checked-restricted,Shadow Smith 项目、图片源 Digimon Wiki、无 blanket 商用再分发许可,commercialAll=false attributionRequired=false,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'digimon', kind: 'digimon-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
