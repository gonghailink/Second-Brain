// 意义引擎第二百零五门 Lorem Picsum 照片目录真链总装核
// (CMD254·liudi-real-s1m72-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(0/Alejandro Escamilla/5000x3333 |
// 1/Alejandro Escamilla/5000x3333 | 2/Alejandro Escamilla/5000x3333)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;许可 checked-restricted
// (picsum-photos 软件 MIT 须保留声明、图片来自 Unsplash、托管
// 照片/目录数据无 blanket 商用再分发许可、Unsplash 条款未清),
// commercialAll=false、attributionRequired=true,商用停报掌舵人;
// limit=3 是查询量非全集总数 totalResults=null 不垫数,
// 样本三条非全部明细,/v2/list 口径非 Picsum 全集;
// 样本只收 id/author/width/height,不收 url/download_url 明细。
// 真读 done=复抓同字节 515B 同哈希无漂移、
// id/author/width/height match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validatePicsumCatalogCard, type PicsumCatalogCard,
} from './picsum-catalog-card';
import {
  buildPicsumSendJudgePack, judgePicsumBaweiInitial,
  type PicsumSendJudgePack, type PicsumBaweiDim,
} from './picsum-send-judge-pack';
import { judgePicsumBawei } from './picsum-bawei-verdict';
import {
  validatePicsumTrueReadback, type PicsumTrueReadback,
} from './picsum-true-readback';
import {
  validatePicsumLicenseCheck, type PicsumLicenseCheck,
} from './picsum-license-check';

export type PicsumChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface PicsumChainStage {
  stage: string; state: PicsumChainStageState; evidence: string; pending: string | null;
}
export interface PicsumChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: PicsumBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface PicsumTrueChain {
  source: 'picsum'; kind: 'picsum-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: PicsumChainStage[];
  sendJudgePack: PicsumSendJudgePack;
  bawei: PicsumChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface PicsumTrueChainInput {
  catalog: PicsumCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assemblePicsumTrueChain(
  input: PicsumTrueChainInput,
): PicsumTrueChain {
  const card = validatePicsumCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildPicsumSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: PicsumTrueReadback | null = input.readback === undefined
    ? null : validatePicsumTrueReadback(card, input.readback);
  const lic: PicsumLicenseCheck | null = input.license === undefined
    ? null : validatePicsumLicenseCheck(sha, input.license);
  let bawei: PicsumChainBawei;
  if (rb && lic) {
    const v = judgePicsumBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgePicsumBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('picsum true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: PicsumChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(limit=3查询量非全集总数不垫数、样本三条非全部明细) sample=${pack.catalog.sampleCount} entries=${pack.entries.map((e) => `${e.id}/${e.author}/${e.width}x${e.height}`).join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => `${e.id}/${e.author}/${e.width}x${e.height}`).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,picsum-photos 软件 MIT、图片来自 Unsplash、托管照片/目录数据无 blanket 商用再分发许可,commercialAll=false attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'picsum', kind: 'picsum-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
