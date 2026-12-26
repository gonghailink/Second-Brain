// 意义引擎第三门 EuropePMC 真链总装核（CMD252·liudi-real-s3f-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定(许可/真读补维)→真读回读,逐段对账同一 catalogSha256 与条目 id。
// 诚实口径:送判 ready≠已送达(delivered 恒 false);八维 pass 须真证据逐维过,commercialAll 单列
// (许可已核≠可商用,三篇全 not-open-access 时 commercialAll=false);chainClosed 只在
// delivered+八维pass+真读done 全齐才 true,现阶段 delivered=false 恒不闭环,不垫数、不自销账。
import { buildEuropePmcSendJudgePack, type EuropePmcSendJudgePack } from './europepmc-send-judge-pack';
import { judgeEuropePmcBaweiInitial } from './europepmc-bawei-verdict';
import type { EuropePmcCatalogCard } from './europepmc-catalog-card';

export type EuropePmcChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface EuropePmcChainStage { stage: string; state: EuropePmcChainStageState; evidence: string; pending: string | null }
export interface EuropePmcTrueChain {
  source: 'europepmc'; kind: 'europepmc-true-chain'; cmd: 'CMD20261225252';
  catalogSha256: string; entryIds: string[];
  stages: EuropePmcChainStage[];
  sendJudgePack: EuropePmcSendJudgePack;
  bawei: ReturnType<typeof judgeEuropePmcBaweiInitial>;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
const SHA_RE = /^[0-9a-f]{64}$/;
export function assembleEuropePmcTrueChain(input: {
  catalog: EuropePmcCatalogCard;
  license?: any;
  readback?: any;
}): EuropePmcTrueChain {
  const card = input.catalog;
  if (!card || typeof card !== 'object' || Array.isArray(card)) throw new Error('europepmc true-chain catalog not object');
  if (typeof card.sha256 !== 'string' || !SHA_RE.test(card.sha256)) throw new Error('europepmc true-chain catalog sha256 invalid');
  const sha = card.sha256;
  // 段2 送判包:内部校验 endpoint/query/id/url/pending 钉死,造假直接抛
  const pack = buildEuropePmcSendJudgePack(card, { expectedSha256: sha });
  const entryIds = pack.catalog.entryIds;
  // 补维证据 sha 必须与目录卡同一把钥匙,防拿别批证据拼闭环
  for (const [name, v] of [['license.catalogSha256', input.license?.catalogSha256], ['readback.catalogSha256', input.readback?.catalogSha256]] as Array<[string, unknown]>) {
    if (v !== undefined && v !== sha) throw new Error(`europepmc true-chain evidence sha mismatch: ${name}`);
  }
  // 段3 八维(许可/真读补维;缺证据维 pending)
  const bawei = judgeEuropePmcBaweiInitial(card, input.license, input.readback);
  if (bawei.catalogSha256 !== sha) throw new Error('europepmc true-chain bawei sha mismatch');
  // 段4 真读:done 只认 checked/titleMatch 全对版且 id 与目录一致
  const rb = input.readback;
  const rbIdsOk = !!rb && Array.isArray(rb.entries) && rb.entries.length === entryIds.length
    && rb.entries.every((e: any, i: number) => e.id === entryIds[i] && e.titleMatch === true);
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checkedCount === entryIds.length && rb.titleMatchCount === entryIds.length && rbIdsOk;
  const stages: EuropePmcChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults} sample=${pack.catalog.sampleCount} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `EXT_ID真抓 checked=${String(rb.checkedCount)} titleMatch=${String(rb.titleMatchCount)}/${entryIds.length} trueReadback=${String(rb.trueReadback)}` : '无真读证据',
      pending: readbackDone ? null : '待 EXT_ID 真抓回读标题逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter(d => d.state === 'pending' && d.missing).map(d => `八维·${d.dim}:${d.missing}`),
    ...(bawei.commercialAll ? [] : ['许可商用口径:逐篇已核但 commercialAll=false(非开放获取篇目商用/再分发 false),不冒充可商用']),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'europepmc', kind: 'europepmc-true-chain', cmd: 'CMD20261225252',
    catalogSha256: sha, entryIds, stages,
    sendJudgePack: pack, bawei,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
