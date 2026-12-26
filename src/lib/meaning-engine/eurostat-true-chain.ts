// 意义引擎第十一门 Eurostat 真链总装核（CMD254·liudi-real-s6t-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定(许可 CC-BY-4.0 须署名+真读3/3补维后8/8 pass)→真读回读,
// 逐段对账同一 catalogSha256 与 geo/population/status 序。totalResults=null 不冒充总数。
// 诚实口径:八维 pass≠闭环;送判 ready≠已送达(delivered 恒 false);commercialAll=true 仅指本源
// 统计数据复用授权且须署名,不冒充已售卖/已验收;FR 值 status=p(provisional)如实保留;
// FR 单国查询源站 http500 留痕不抹;chainClosed 现恒 false,不自销账。
import { validateEurostatCatalogCard, type EurostatCatalogCard } from './eurostat-catalog-card';
import { buildEurostatSendJudgePack, judgeEurostatBaweiInitial, type EurostatSendJudgePack, type EurostatBaweiInitialVerdict } from './eurostat-send-judge-pack';
import { judgeEurostatBawei, type EurostatBaweiVerdict } from './eurostat-bawei-verdict';
import { validateEurostatLicenseCheck } from './eurostat-license-check';
import { validateEurostatTrueReadback } from './eurostat-true-readback';

export type EurostatChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface EurostatChainStage { stage: string; state: EurostatChainStageState; evidence: string; pending: string | null }
export interface EurostatTrueChain {
  source: 'eurostat-demo-pjan'; kind: 'eurostat-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryGeos: string[];
  stages: EurostatChainStage[];
  sendJudgePack: EurostatSendJudgePack;
  bawei: EurostatBaweiVerdict | EurostatBaweiInitialVerdict;
  baweiPass: boolean;
  license: { checked: boolean; commercialAll: boolean; attributionRequired: boolean };
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
const SHA_RE = /^[0-9a-f]{64}$/;
export function assembleEurostatTrueChain(input: {
  catalog: EurostatCatalogCard;
  license?: unknown;
  readback?: unknown;
}): EurostatTrueChain {
  const card = validateEurostatCatalogCard(input.catalog);
  if (!SHA_RE.test(card.sha256)) throw new Error('eurostat true-chain catalog sha256 invalid');
  const sha = card.sha256;
  const pack = buildEurostatSendJudgePack(card, { expectedSha256: sha });
  const entryGeos = pack.catalog.entryGeos;
  for (const [name, v] of [['license.catalogSha256', (input.license as any)?.catalogSha256], ['readback.catalogSha256', (input.readback as any)?.catalogSha256]] as Array<[string, unknown]>) {
    if (v !== undefined && v !== sha) throw new Error(`eurostat true-chain evidence sha mismatch: ${name}`);
  }
  let license: EurostatTrueChain['license'] = { checked: false, commercialAll: false, attributionRequired: false };
  if (input.license !== undefined) {
    const lic = validateEurostatLicenseCheck(sha, input.license);
    license = { checked: true, commercialAll: lic.commercialAll, attributionRequired: lic.attributionRequired };
  }
  let readbackDone = false;
  let rbEvidence = '无真读证据';
  if (input.readback !== undefined) {
    const rb = validateEurostatTrueReadback(card, input.readback);
    const geosOk = rb.entries.every((e, i) => e.geo === entryGeos[i] && e.match === true
      && e.population === card.entries[i].population && e.status === card.entries[i].status);
    readbackDone = rb.trueReadback === 'done' && rb.checked === entryGeos.length
      && rb.matchCount === entryGeos.length && geosOk
      && rb.combinedRefetch.sha256 === sha && rb.combinedRefetch.identicalToCatalog === true;
    rbEvidence = `组合复抓 sha 相同 checked=${rb.checked} match=${rb.matchCount}/${entryGeos.length} geos=${rb.entries.map(e => e.geo).join(',')} FR per-geo http500 留痕 via combined-refetch`;
  }
  const bawei = (input.license !== undefined && input.readback !== undefined)
    ? judgeEurostatBawei(card, input.readback, input.license)
    : judgeEurostatBaweiInitial(card);
  if (bawei.catalogSha256 !== sha) throw new Error('eurostat true-chain bawei sha mismatch');
  const passCount = bawei.dims.filter(d => d.state === 'pass').length;
  const baweiPass = bawei.verdict === 'pass' && bawei.pendingDims.length === 0 && bawei.failedDims.length === 0;
  const stages: EurostatChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=null(not-returned) sample=${pack.catalog.sampleCount} geos=${entryGeos.join(',')} populations=${card.entries.map(e => e.population).join(',')} FR status=p sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: baweiPass ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} licenseChecked=${license.checked} commercialAll=${license.commercialAll} attributionRequired=${license.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rbEvidence,
      pending: readbackDone ? null : '待组合复抓+逐国真抓 population/status 逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter(d => d.state === 'pending' && d.missing).map(d => `八维·${d.dim}:${d.missing}`),
    ...(license.checked
      ? ['许可核:Eurostat copyright-notice 已核 CC-BY-4.0+统计数据复用授权,commercialAll=true 须署名(仅本源许可,不冒充已售卖/已验收);FR 值 provisional']
      : ['许可核未齐:Eurostat 复用/商用政策待核,商用不假设']),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'eurostat-demo-pjan', kind: 'eurostat-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryGeos, stages,
    sendJudgePack: pack, bawei, baweiPass, license,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
