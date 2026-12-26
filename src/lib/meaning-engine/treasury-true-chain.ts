// 意义引擎第七门 US Treasury Fiscal Data 真链总装核（CMD254·liudi-real-s6p-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定(许可官方明示商用可+真读3/3补维后8/8 pass)→真读回读,
// 逐段对账同一 catalogSha256 与 entry id/汇率序。totalResults=19154 为 rates_of_exchange 全表 total-count。
// 诚实口径:八维 pass≠闭环;送判 ready≠已送达(delivered 恒 false);commercialAll=true 仅指本源数据许可
// 官方明示 free without restriction 可商用再分发,不冒充已售卖/已验收;chainClosed 现恒 false,不自销账。
import { buildTreasurySendJudgePack, type TreasurySendJudgePack } from './treasury-send-judge-pack';
import { judgeTreasuryBaweiUpdated } from './treasury-bawei-verdict';
import { validateTreasuryLicenseDoc, type TreasuryLicenseDoc } from './treasury-license-check';
import { validateTreasuryTrueReadback, type TreasuryTrueReadback } from './treasury-true-readback';
import type { TreasuryCatalogCard } from './treasury-catalog-card';

export type TreasuryChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface TreasuryChainStage { stage: string; state: TreasuryChainStageState; evidence: string; pending: string | null }
export interface TreasuryTrueChain {
  source: 'us-treasury-fiscaldata'; kind: 'treasury-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryIds: string[];
  stages: TreasuryChainStage[];
  sendJudgePack: TreasurySendJudgePack;
  bawei: ReturnType<typeof judgeTreasuryBaweiUpdated>;
  baweiPass: boolean;
  license: { checked: boolean; httpStatus: number | null; freeWithoutRestriction: boolean; commercialUse: boolean; commercialAll: boolean };
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
const SHA_RE = /^[0-9a-f]{64}$/;
export function assembleTreasuryTrueChain(input: {
  catalog: TreasuryCatalogCard;
  license?: TreasuryLicenseDoc;
  readback?: TreasuryTrueReadback;
}): TreasuryTrueChain {
  const card = input.catalog;
  if (!card || typeof card !== 'object' || Array.isArray(card)) throw new Error('treasury true-chain catalog not object');
  if (typeof card.sha256 !== 'string' || !SHA_RE.test(card.sha256)) throw new Error('treasury true-chain catalog sha256 invalid');
  const sha = card.sha256;
  const pack = buildTreasurySendJudgePack(card, { expectedSha256: sha });
  const entryIds = pack.catalog.entryIds;
  for (const [name, v] of [['license.catalogSha256', input.license?.catalogSha256], ['readback.catalogSha256', input.readback?.catalogSha256]] as Array<[string, unknown]>) {
    if (v !== undefined && v !== sha) throw new Error(`treasury true-chain evidence sha mismatch: ${name}`);
  }
  let license: TreasuryTrueChain['license'] = { checked: false, httpStatus: null, freeWithoutRestriction: false, commercialUse: false, commercialAll: false };
  if (input.license !== undefined) {
    validateTreasuryLicenseDoc(input.license, sha);
    license = { checked: true, httpStatus: input.license.httpStatus, freeWithoutRestriction: input.license.freeWithoutRestriction, commercialUse: input.license.commercialUse, commercialAll: input.license.commercialAll };
  }
  const rb = input.readback;
  if (rb !== undefined && !validateTreasuryTrueReadback(rb, sha)) throw new Error('treasury true-chain readback doc invalid');
  const rbIdsOk = !!rb && Array.isArray(rb.entries) && rb.entries.length === entryIds.length
    && rb.entries.every((e, i) => e.id === entryIds[i] && e.match === true
      && e.exchangeRate === card.entries[i].exchangeRate
      && e.recordDate === card.entries[i].recordDate
      && e.effectiveDate === card.entries[i].effectiveDate);
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checkedCount === entryIds.length && rb.matchCount === entryIds.length && rbIdsOk;
  const bawei = judgeTreasuryBaweiUpdated(card, input.license, input.readback);
  if (bawei.catalogSha256 !== sha) throw new Error('treasury true-chain bawei sha mismatch');
  const baweiPass = bawei.verdict === 'pass' && bawei.pendingDims.length === 0 && bawei.failedDims.length === 0;
  const stages: TreasuryChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults} sample=${pack.catalog.sampleCount} ids=${entryIds.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: baweiPass ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} licenseHttp=${license.httpStatus} commercialAll=${license.commercialAll}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-entry filter 真抓 checked=${rb.checkedCount} match=${rb.matchCount}/${entryIds.length} trueReadback=${rb.trueReadback}` : '无真读证据',
      pending: readbackDone ? null : '待逐条 filter 真抓汇率原文回读 id/汇率/日期逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter(d => d.state === 'pending' && d.missing).map(d => `八维·${d.dim}:${d.missing}`),
    ...(input.license !== undefined
      ? [`许可核:官方页 http=${license.httpStatus} free without restriction+copy/adapt/redistribute+commercial 已核,commercialAll=${license.commercialAll}(仅本源许可,不冒充已售卖/已验收)`]
      : ['许可核未齐:US Treasury Fiscal Data 数据许可/再分发口径待核']),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'us-treasury-fiscaldata', kind: 'treasury-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryIds, stages,
    sendJudgePack: pack, bawei, baweiPass, license,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
