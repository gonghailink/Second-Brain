// 意义引擎第十九门 NASA 影像库真链总装核（CMD254·liudi-real-s6ac-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与条目 nasa_id 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 6pass/2pending 不垫数;commercialAll=false 单列
// (NASA 内容一般不受美国版权、教育/信息用途、须署名 NASA、不得暗示
// 背书,第三方版权材料标注除外,NASA 徽标/标识非公有领域;商用未
// 明示,涉商用停报掌舵人),attributionRequired=true,不冒充已售卖/
// 已验收;totalResults=1522 为查询 q=Apollo 11&media_type=image 的
// total_hits 命中口径,非 NASA 全库馆藏。真读 done=逐 nasa_id 官方
// images-api.nasa.gov 真抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,pending 清单逐项列明,不垫数、不自销账。
import { validateNasaImagesCatalogCard, type NasaImagesCatalogCard } from './nasa-images-catalog-card';
import {
  buildNasaSendJudgePack, judgeNasaBaweiInitial,
  type NasaSendJudgePack, type NasaBaweiDim,
} from './nasa-images-send-judge-pack';
import { judgeNasaBawei } from './nasa-images-bawei-verdict';
import { validateNasaTrueReadback, type NasaTrueReadback } from './nasa-images-true-readback';
import { validateNasaLicenseCheck, type NasaLicenseCheck } from './nasa-images-license-check';

export type NasaChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface NasaChainStage {
  stage: string; state: NasaChainStageState; evidence: string; pending: string | null;
}
export interface NasaChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: NasaBaweiDim[];
  commercialAll: false; attributionRequired: boolean; catalogSha256: string;
}
export interface NasaTrueChain {
  source: 'nasa-images'; kind: 'nasa-images-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: NasaChainStage[];
  sendJudgePack: NasaSendJudgePack;
  bawei: NasaChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface NasaTrueChainInput {
  catalog: NasaImagesCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleNasaTrueChain(input: NasaTrueChainInput): NasaTrueChain {
  const card = validateNasaImagesCatalogCard(input.catalog);
  const sha = card.sha256;
  // 段2 送判包:内部校验 source/door/route/http/sha/条目序,造假直接抛,不进总装
  const pack = buildNasaSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  // 补维证据必须与目录卡同一把钥匙、同一批条目同序,对不上不串链
  // (防拿别批证据拼闭环);各 validator 内含 sha/序/字段对账。
  const rb: NasaTrueReadback | null = input.readback === undefined
    ? null : validateNasaTrueReadback(card, input.readback);
  const lic: NasaLicenseCheck | null = input.license === undefined
    ? null : validateNasaLicenseCheck(sha, input.license);
  // 段3 八维判定:许可+真读齐才走更新判定;缺任一仍初判 6pass/2pending,不垫数。
  let bawei: NasaChainBawei;
  if (rb && lic) {
    const v = judgeNasaBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeNasaBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('nasa true-chain bawei sha mismatch');
  // 段4 真读回读:done 只认 checked/match 全对版
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: NasaChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(查询total_hits口径非全库馆藏) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-nasa_id official refetch checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} ids=${rb.entries.map((e) => e.nasaId).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 nasa_id 官方真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(NASA 内容一般不受美国版权、教育/信息用途、须署名 NASA、不得暗示背书,第三方版权材料标注除外,NASA 徽标/标识非公有领域;商用未明示,涉商用停报掌舵人),不冒充已售卖/已验收']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'nasa-images', kind: 'nasa-images-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
