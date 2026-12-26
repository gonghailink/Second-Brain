// 意义引擎第五门 USGS 真链总装核（CMD252·liudi-real-s3j-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定(真读补维,许可403仍pending)→真读回读,
// 逐段对账同一 catalogSha256 与事件 id。count=160 为默认时间窗计数,非全目录总数。
// 诚实口径:送判 ready≠已送达(delivered 恒 false);机构归属/许可两维 pending 不垫数(再探证据强待验收不自翻),
// commercialAll=false,商用开启停报掌舵人;chainClosed 现恒 false,不自销账。
import { buildUsgsSendJudgePack, type UsgsSendJudgePack } from './usgs-send-judge-pack';
import { judgeUsgsBaweiUpdated } from './usgs-bawei-verdict';
import { validateUsgsLicenseDoc, type UsgsLicenseDoc } from './usgs-license-check';
import { validateUsgsTrueReadback, type UsgsTrueReadback } from './usgs-true-readback';
import type { UsgsCatalogCard } from './usgs-catalog-card';
import { validateUsgsReprobeDoc, type UsgsReprobeDoc } from './usgs-institution-license-reprobe';

export type UsgsChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface UsgsChainStage { stage: string; state: UsgsChainStageState; evidence: string; pending: string | null }
export interface UsgsTrueChain {
  source: 'usgs-earthquake'; kind: 'usgs-true-chain'; cmd: 'CMD20261225252';
  catalogSha256: string; entryIds: string[];
  stages: UsgsChainStage[];
  sendJudgePack: UsgsSendJudgePack;
  bawei: ReturnType<typeof judgeUsgsBaweiUpdated>;
  license: { checked: boolean; httpStatus: number | null; licenseStatementFound: boolean; commercialAll: false };
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
const SHA_RE = /^[0-9a-f]{64}$/;
export function assembleUsgsTrueChain(input: {
  catalog: UsgsCatalogCard;
  license?: UsgsLicenseDoc;
  readback?: UsgsTrueReadback;
  reprobe?: UsgsReprobeDoc;
}): UsgsTrueChain {
  const card = input.catalog;
  if (!card || typeof card !== 'object' || Array.isArray(card)) throw new Error('usgs true-chain catalog not object');
  if (typeof card.sha256 !== 'string' || !SHA_RE.test(card.sha256)) throw new Error('usgs true-chain catalog sha256 invalid');
  const sha = card.sha256;
  // 段2 送判包:内部校验 endpoint/query/id/url/三 pending 钉死,造假直接抛
  const pack = buildUsgsSendJudgePack(card, { expectedSha256: sha });
  const entryIds = pack.catalog.entryIds;
  // 补维证据 sha 必须与目录卡同一把钥匙,防拿别批证据拼闭环
  for (const [name, v] of [['license.catalogSha256', input.license?.catalogSha256], ['readback.catalogSha256', input.readback?.catalogSha256], ['reprobe.catalogSha256', input.reprobe?.catalogSha256]] as Array<[string, unknown]>) {
    if (v !== undefined && v !== sha) throw new Error(`usgs true-chain evidence sha mismatch: ${name}`);
  }
  // 许可核:官方版权页 403+ComCat 无许可声明=未核实,商用口径单列不并入八维 pass
  let license: UsgsTrueChain['license'] = { checked: false, httpStatus: null, licenseStatementFound: false, commercialAll: false };
  if (input.license !== undefined) {
    validateUsgsLicenseDoc(input.license, sha);
    license = {
      checked: input.license.licenseStatementFound === true,
      httpStatus: input.license.httpStatus,
      licenseStatementFound: input.license.licenseStatementFound,
      commercialAll: false,
    };
  }
  // 段4 真读:done 只认逐条 place/mag/time/status/net/coord 全对版且 id 与目录一致
  const rb = input.readback;
  if (rb !== undefined && !validateUsgsTrueReadback(rb)) throw new Error('usgs true-chain readback doc invalid');
  const rbIdsOk = !!rb && Array.isArray(rb.entries) && rb.entries.length === entryIds.length
    && rb.entries.every((e, i) => e.id === entryIds[i] && e.placeMatch === true && e.magMatch === true
      && e.timeMatch === true && e.statusMatch === true && e.netMatch === true && e.coordMatch === true);
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checkedCount === entryIds.length && rb.placeMatchCount === entryIds.length && rbIdsOk;
  // 再探证据:机构/许可证据强但待验收,许可摘要以再探 200 为准,commercialAll 恒 false
  if (input.reprobe !== undefined) {
    validateUsgsReprobeDoc(input.reprobe, sha);
    license = { checked: true, httpStatus: input.reprobe.license.httpStatus,
      licenseStatementFound: input.reprobe.license.licenseStatementFound, commercialAll: false };
  }
  // 段3 八维(真读补维;机构归属/许可再探入判仍 pending 待验收,不自翻)
  const bawei = judgeUsgsBaweiUpdated(card, input.license, input.readback, input.reprobe);
  if (bawei.catalogSha256 !== sha) throw new Error('usgs true-chain bawei sha mismatch');
  const stages: UsgsChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} countDefaultWindow=${pack.catalog.countDefaultWindow}(默认窗非总数) sample=${pack.catalog.sampleCount} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} licenseHttp=${license.httpStatus} commercialAll=${license.commercialAll}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `eventid detail 真抓 checked=${rb.checkedCount} placeMatch=${rb.placeMatchCount}/${entryIds.length} trueReadback=${rb.trueReadback}` : '无真读证据',
      pending: readbackDone ? null : '待逐 id 真抓回读 place/mag/time/status/net/coord 逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter(d => d.state === 'pending' && d.missing).map(d => `八维·${d.dim}:${d.missing}`),
    ...(input.reprobe !== undefined
      ? [`许可再探待验收:版权页 http=${input.reprobe.license.previousHttpStatus}->${license.httpStatus} 公共领域声明已找到须署名,commercialAll=false,商用开启停报掌舵人`]
      : input.license !== undefined
        ? [`许可核未实:官方版权页 http=${license.httpStatus}、ComCat 无许可声明,licenseStatementFound=false,commercialAll=false,不猜 public domain,涉商用停报掌舵人`]
        : ['许可核未齐:USGS 数据许可/再分发口径待核']),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'usgs-earthquake', kind: 'usgs-true-chain', cmd: 'CMD20261225252',
    catalogSha256: sha, entryIds, stages,
    sendJudgePack: pack, bawei, license,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
