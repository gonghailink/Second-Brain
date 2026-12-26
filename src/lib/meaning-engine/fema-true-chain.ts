// 意义引擎第十门 FEMA 真链总装核（CMD254·liudi-real-s1t-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定(data.gov US政府作品标识+真读3/3补维后8/8 pass)→真读回读,
// 逐段对账同一 catalogSha256 与 entry id/声明串/指定区域序。totalResults=null 不冒充总数
// (metadata.count=0 与 3 行不符)。诚实口径:八维 pass≠闭环;送判 ready≠已送达(delivered 恒 false);
// commercialAll=false 单列(FEMA 自身商用明示未核,terms 页 403 留痕);chainClosed 恒 false,不自销账。
import { validateFemaCatalogCard, type FemaCatalogCard } from './fema-catalog-card';
import { buildFemaSendJudgePack, judgeFemaBaweiInitial, type FemaSendJudgePack, type FemaBaweiInitialVerdict } from './fema-send-judge-pack';
import { judgeFemaBawei, type FemaBaweiVerdict } from './fema-bawei-verdict';
import { validateFemaLicenseCheck } from './fema-license-check';
import { validateFemaTrueReadback } from './fema-true-readback';

export type FemaChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface FemaChainStage { stage: string; state: FemaChainStageState; evidence: string; pending: string | null }
export interface FemaTrueChain {
  source: 'fema-disaster-declarations'; kind: 'fema-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryIds: string[];
  stages: FemaChainStage[];
  sendJudgePack: FemaSendJudgePack;
  bawei: FemaBaweiVerdict | FemaBaweiInitialVerdict;
  baweiPass: boolean;
  license: { checked: boolean; commercialAll: false };
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
const SHA_RE = /^[0-9a-f]{64}$/;
export function assembleFemaTrueChain(input: {
  catalog: FemaCatalogCard;
  license?: unknown;
  readback?: unknown;
}): FemaTrueChain {
  const card = validateFemaCatalogCard(input.catalog);
  if (!SHA_RE.test(card.sha256)) throw new Error('fema true-chain catalog sha256 invalid');
  const sha = card.sha256;
  const pack = buildFemaSendJudgePack(card, { expectedSha256: sha });
  const entryIds = pack.catalog.entryIds;
  for (const [name, v] of [['license.catalogSha256', (input.license as any)?.catalogSha256], ['readback.catalogSha256', (input.readback as any)?.catalogSha256]] as Array<[string, unknown]>) {
    if (v !== undefined && v !== sha) throw new Error(`fema true-chain evidence sha mismatch: ${name}`);
  }
  let license: FemaTrueChain['license'] = { checked: false, commercialAll: false };
  if (input.license !== undefined) {
    const lic = validateFemaLicenseCheck(sha, input.license);
    license = { checked: true, commercialAll: lic.commercialAll };
  }
  let readbackDone = false;
  let rbEvidence = '无真读证据';
  if (input.readback !== undefined) {
    const rb = validateFemaTrueReadback(card, input.readback);
    const idsOk = rb.entries.every((e, i) => e.id === entryIds[i] && e.match === true
      && e.femaDeclarationString === card.entries[i].femaDeclarationString
      && e.designatedArea === card.entries[i].designatedArea);
    readbackDone = rb.trueReadback === 'done' && rb.checked === entryIds.length
      && rb.matchCount === entryIds.length && idsOk;
    rbEvidence = `逐id $filter http200 checked=${rb.checked} match=${rb.matchCount}/${entryIds.length} decl=${rb.entries.map(e => e.femaDeclarationString).join(',')} areas=${rb.entries.map(e => e.designatedArea).join(',')}`;
  }
  const bawei = (input.license !== undefined && input.readback !== undefined)
    ? judgeFemaBawei(card, input.readback, input.license)
    : judgeFemaBaweiInitial(card);
  if (bawei.catalogSha256 !== sha) throw new Error('fema true-chain bawei sha mismatch');
  const passCount = bawei.dims.filter(d => d.state === 'pass').length;
  const baweiPass = bawei.verdict === 'pass' && bawei.pendingDims.length === 0 && bawei.failedDims.length === 0;
  const stages: FemaChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=null(metadata.count不可靠) sample=${pack.catalog.sampleCount} decl=${pack.catalog.declarationStrings.join(',')} areas=${card.entries.map(e => e.designatedArea).join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: baweiPass ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} licenseChecked=${license.checked} commercialAll=${license.commercialAll}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rbEvidence,
      pending: readbackDone ? null : '待逐id真抓声明串/区域逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter(d => d.state === 'pending' && d.missing).map(d => `八维·${d.dim}:${d.missing}`),
    ...(license.checked
      ? ['许可核:data.gov DCAT US政府作品标识已核,commercialAll=false(FEMA自身商用明示未核,terms页403留痕,涉商用停报掌舵人)']
      : ['许可核未齐:FEMA OpenFEMA 许可/再分发口径待核,商用不假设']),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'fema-disaster-declarations', kind: 'fema-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryIds, stages,
    sendJudgePack: pack, bawei, baweiPass, license,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
