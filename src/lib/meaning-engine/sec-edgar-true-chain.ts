// 意义引擎第六门 SEC EDGAR 真链总装核（CMD254·liudi-real-s1m-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定(真读补维,许可免费/fair-access已核但商用再分发未明示仍pending)→真读回读,
// 逐段对账同一 catalogSha256 与 accession 序。recentCount/archive 非全 EDGAR 总数,不冒充 totalResults。
// 诚实口径:送判 ready≠已送达(delivered 恒 false);许可维 pending 不垫数,commercialAll=false,涉付费停报掌舵人;
// chainClosed 现恒 false,不自销账。
import { buildSecSendJudgePack, type SecSendJudgePack } from './sec-edgar-send-judge-pack';
import { judgeSecBaweiUpdated } from './sec-edgar-bawei-verdict';
import { validateSecLicenseDoc, type SecLicenseDoc } from './sec-edgar-license-check';
import { validateSecTrueReadback, type SecTrueReadback } from './sec-edgar-true-readback';
import type { SecEdgarCatalogCard } from './sec-edgar-catalog-card';

export type SecChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface SecChainStage { stage: string; state: SecChainStageState; evidence: string; pending: string | null }
export interface SecTrueChain {
  source: 'sec-edgar'; kind: 'sec-edgar-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; accessionNumbers: string[];
  stages: SecChainStage[];
  sendJudgePack: SecSendJudgePack;
  bawei: ReturnType<typeof judgeSecBaweiUpdated>;
  license: { checked: boolean; httpStatus: number | null; freeDownload: boolean; commercialAll: false };
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
const SHA_RE = /^[0-9a-f]{64}$/;
export function assembleSecTrueChain(input: {
  catalog: SecEdgarCatalogCard;
  license?: SecLicenseDoc;
  readback?: SecTrueReadback;
}): SecTrueChain {
  const card = input.catalog;
  if (!card || typeof card !== 'object' || Array.isArray(card)) throw new Error('sec true-chain catalog not object');
  if (typeof card.sha256 !== 'string' || !SHA_RE.test(card.sha256)) throw new Error('sec true-chain catalog sha256 invalid');
  const sha = card.sha256;
  const pack = buildSecSendJudgePack(card, { expectedSha256: sha });
  const accessionNumbers = pack.catalog.accessionNumbers;
  for (const [name, v] of [['license.catalogSha256', input.license?.catalogSha256], ['readback.catalogSha256', input.readback?.catalogSha256]] as Array<[string, unknown]>) {
    if (v !== undefined && v !== sha) throw new Error(`sec true-chain evidence sha mismatch: ${name}`);
  }
  let license: SecTrueChain['license'] = { checked: false, httpStatus: null, freeDownload: false, commercialAll: false };
  if (input.license !== undefined) {
    validateSecLicenseDoc(input.license, sha);
    license = { checked: true, httpStatus: input.license.httpStatus, freeDownload: input.license.freeDownload, commercialAll: false };
  }
  const rb = input.readback;
  if (rb !== undefined && !validateSecTrueReadback(rb, sha)) throw new Error('sec true-chain readback doc invalid');
  const rbIdsOk = !!rb && Array.isArray(rb.entries) && rb.entries.length === accessionNumbers.length
    && rb.entries.every((e, i) => e.accessionNumber === accessionNumbers[i] && e.issuerMatch === true
      && e.form === card.entries[i].form && e.filingDate === card.entries[i].filingDate);
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checkedCount === accessionNumbers.length && rb.issuerMatchCount === accessionNumbers.length && rbIdsOk;
  const bawei = judgeSecBaweiUpdated(card, input.license, input.readback);
  if (bawei.catalogSha256 !== sha) throw new Error('sec true-chain bawei sha mismatch');
  const stages: SecChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} cik=${pack.catalog.cik} name=${pack.catalog.name} recentCount=${pack.catalog.recentCount}(该CIK recent段非全EDGAR总数) sample=${pack.catalog.sampleCount} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} licenseHttp=${license.httpStatus} commercialAll=${license.commercialAll}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `Archives primary doc 真抓 checked=${rb.checkedCount} issuerMatch=${rb.issuerMatchCount}/${accessionNumbers.length} trueReadback=${rb.trueReadback}` : '无真读证据',
      pending: readbackDone ? null : '待逐 accession 真抓 primary doc 回读发行人/form/日期逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter(d => d.state === 'pending' && d.missing).map(d => `八维·${d.dim}:${d.missing}`),
    ...(input.license !== undefined
      ? [`许可核:官方页 http=${license.httpStatus} 免费下载+fair-access 10req/s+声明UA 已核,商用再分发未明示,commercialAll=false,涉付费停报掌舵人`]
      : ['许可核未齐:SEC EDGAR 数据许可/再分发口径待核']),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'sec-edgar', kind: 'sec-edgar-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, accessionNumbers, stages,
    sendJudgePack: pack, bawei, license,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
