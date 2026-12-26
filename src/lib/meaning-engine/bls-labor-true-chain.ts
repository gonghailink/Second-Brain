// 意义引擎第十七门 BLS 劳工统计真链总装核（CMD254·liudi-real-s3z-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与条目 seriesId:year-period 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=true 仅指
// BLS 出版物 public domain 无需特定许可自由使用(此前已版权照片/插图
// 除外,BLS 徽标商标不使用,署名请求非强制),不冒充已售卖/已验收;
// totalResults=23 为序列 LNS14000000 startyear=2025&endyear=2026 窗口
// 月度数据点数,非 BLS 全部序列。真读 done=官方同序列同窗口复抓
// match 3/3+data.bls.gov 序列页机构/标题逐字,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,pending 清单逐项列明,不垫数、不自销账。
import { validateBlsLaborCatalogCard, type BlsLaborCatalogCard } from './bls-labor-catalog-card';
import {
  buildBlsSendJudgePack, judgeBlsBaweiInitial,
  type BlsSendJudgePack, type BlsBaweiDim,
} from './bls-labor-send-judge-pack';
import { judgeBlsBawei } from './bls-labor-bawei-verdict';
import { validateBlsTrueReadback, type BlsTrueReadback } from './bls-labor-true-readback';
import { validateBlsLicenseCheck, type BlsLicenseCheck } from './bls-labor-license-check';

export type BlsChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface BlsChainStage {
  stage: string; state: BlsChainStageState; evidence: string; pending: string | null;
}
export interface BlsChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: BlsBaweiDim[];
  commercialAll: boolean; catalogSha256: string;
}
export interface BlsTrueChain {
  source: 'bls-labor'; kind: 'bls-labor-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: BlsChainStage[];
  sendJudgePack: BlsSendJudgePack;
  bawei: BlsChainBawei;
  baweiPass: boolean;
  commercialAll: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface BlsTrueChainInput {
  catalog: BlsLaborCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleBlsTrueChain(input: BlsTrueChainInput): BlsTrueChain {
  const card = validateBlsLaborCatalogCard(input.catalog);
  const sha = card.sha256;
  // 段2 送判包:内部校验 source/door/route/http/sha/条目序,造假直接抛,不进总装
  const pack = buildBlsSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  // 补维证据必须与目录卡同一把钥匙、同一批条目同序,对不上不串链
  // (防拿别批证据拼闭环);各 validator 内含 sha/序/字段对账。
  const rb: BlsTrueReadback | null = input.readback === undefined
    ? null : validateBlsTrueReadback(card, input.readback);
  const lic: BlsLicenseCheck | null = input.license === undefined
    ? null : validateBlsLicenseCheck(sha, input.license);
  // 段3 八维判定:真读+许可齐才走更新判定(机构维随真读序列页补齐);
  // 缺任一仍初判 5pass/3pending,不垫数。
  let bawei: BlsChainBawei;
  if (rb && lic) {
    const v = judgeBlsBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeBlsBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('bls true-chain bawei sha mismatch');
  // 段4 真读回读:done 只认 checked/match 全对版
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: BlsChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(序列窗口月度数据点口径非全部序列) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `official同序列同窗口复抓 checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} seriesTitle=${rb.seriesTitle} institution=${rb.institution}` : '无真读证据',
      pending: readbackDone ? null : '待官方同序列同窗口复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:public domain checked,commercialAll=true 仅指 BLS 出版物无需特定许可自由使用(此前已版权照片/插图除外,BLS 徽标商标不使用,署名请求非强制),不冒充已售卖/已验收']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'bls-labor', kind: 'bls-labor-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
