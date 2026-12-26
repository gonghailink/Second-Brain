// 意义引擎第四门 WorldBank 真链总装核（CMD252·liudi-real-s1i-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定(真读+许可补维)→真读回读,逐段对账同一 catalogSha256 与国家 id。
// 许可核单列:官方默认 CC-BY-4.0 已核≠无条件可商用(datasetSpecificLabel pending,commercialAll=false)。
// 诚实口径:送判 ready≠已送达(delivered 恒 false);八维机构归属维 pending 不垫数;
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,现 delivered=false 恒不闭环,不自销账。
import { buildWorldBankSendJudgePack, type WorldBankSendJudgePack } from './worldbank-send-judge-pack';
import { judgeWorldBankBaweiUpdated } from './worldbank-bawei-verdict';
import { validateWorldBankLicenseDoc, type WorldBankLicenseDoc } from './worldbank-license-check';
import { validateWorldBankTrueReadback, type WorldBankTrueReadback } from './worldbank-true-readback';
import type { WorldBankCatalogCard } from './worldbank-catalog-card';

export type WorldBankChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface WorldBankChainStage { stage: string; state: WorldBankChainStageState; evidence: string; pending: string | null }
export interface WorldBankTrueChain {
  source: 'worldbank'; kind: 'worldbank-true-chain'; cmd: 'CMD20261225252';
  catalogSha256: string; entryIds: string[];
  stages: WorldBankChainStage[];
  sendJudgePack: WorldBankSendJudgePack;
  bawei: ReturnType<typeof judgeWorldBankBaweiUpdated>;
  license: { checked: boolean; defaultLicense: string | null; commercialAll: false; datasetSpecificLabel: string | null };
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
const SHA_RE = /^[0-9a-f]{64}$/;
export function assembleWorldBankTrueChain(input: {
  catalog: WorldBankCatalogCard;
  license?: WorldBankLicenseDoc;
  readback?: WorldBankTrueReadback;
}): WorldBankTrueChain {
  const card = input.catalog;
  if (!card || typeof card !== 'object' || Array.isArray(card)) throw new Error('worldbank true-chain catalog not object');
  if (typeof card.sha256 !== 'string' || !SHA_RE.test(card.sha256)) throw new Error('worldbank true-chain catalog sha256 invalid');
  const sha = card.sha256;
  // 段2 送判包:内部校验 endpoint/query/id/url/三 pending 钉死,造假直接抛
  const pack = buildWorldBankSendJudgePack(card, { expectedSha256: sha });
  const entryIds = pack.catalog.entryIds;
  // 补维证据 sha 必须与目录卡同一把钥匙,防拿别批证据拼闭环
  for (const [name, v] of [['license.catalogSha256', input.license?.catalogSha256], ['readback.catalogSha256', input.readback?.catalogSha256]] as Array<[string, unknown]>) {
    if (v !== undefined && v !== sha) throw new Error(`worldbank true-chain evidence sha mismatch: ${name}`);
  }
  // 许可核:有证据先过校验,商用口径单列不并入八维 pass
  let license: WorldBankTrueChain['license'] = { checked: false, defaultLicense: null, commercialAll: false, datasetSpecificLabel: null };
  if (input.license !== undefined) {
    validateWorldBankLicenseDoc(input.license, sha);
    license = {
      checked: input.license.verdict === 'checked-default-dataset-label-pending',
      defaultLicense: input.license.defaultLicense,
      commercialAll: false,
      datasetSpecificLabel: input.license.datasetSpecificLabel,
    };
  }
  // 段4 真读:done 只认逐条 name/iso2/region/income/capital 全对版且 id 与目录一致
  const rb = input.readback;
  if (rb !== undefined && !validateWorldBankTrueReadback(rb)) throw new Error('worldbank true-chain readback doc invalid');
  const rbIdsOk = !!rb && Array.isArray(rb.entries) && rb.entries.length === entryIds.length
    && rb.entries.every((e, i) => e.id === entryIds[i] && e.nameMatch === true && e.iso2Match === true
      && e.regionMatch === true && e.incomeLevelMatch === true && e.capitalCityMatch === true);
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checkedCount === entryIds.length && rb.nameMatchCount === entryIds.length && rbIdsOk;
  // 段3 八维(真读+许可补维;机构归属维无补维证据恒 pending)
  const bawei = judgeWorldBankBaweiUpdated(card, input.license, input.readback);
  if (bawei.catalogSha256 !== sha) throw new Error('worldbank true-chain bawei sha mismatch');
  const stages: WorldBankChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults} sample=${pack.catalog.sampleCount} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} licenseChecked=${license.checked} commercialAll=${license.commercialAll}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `逐id真抓 checked=${rb.checkedCount} nameMatch=${rb.nameMatchCount}/${entryIds.length} trueReadback=${rb.trueReadback}` : '无真读证据',
      pending: readbackDone ? null : '待逐 id 真抓回读名称+iso2+region+income+capital 逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter(d => d.state === 'pending' && d.missing).map(d => `八维·${d.dim}:${d.missing}`),
    ...(license.checked
      ? [`许可商用口径:官方默认 ${license.defaultLicense} 已核(署名+标改动),datasetSpecificLabel=${license.datasetSpecificLabel},commercialAll=false,不冒充无条件可商用`]
      : ['许可核未齐:World Bank 数据许可/再分发口径待核']),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'worldbank', kind: 'worldbank-true-chain', cmd: 'CMD20261225252',
    catalogSha256: sha, entryIds, stages,
    sendJudgePack: pack, bawei, license,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
