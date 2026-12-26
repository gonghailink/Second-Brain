// 意义引擎第一百二十三门 PeeringDB 互联网络目录真链总装核（CMD254·liudi-real-s3i3-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 id:name 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,Acceptable Use Policy 明示除经批准的互联网
// 运营用途外数据不得复制/传输、不得批量转交、全量下载不含任何
// 商业应用,无一揽子商用再分发声明),attributionRequired=false,
// 商用停报掌舵人,不冒充已售卖/已验收;totalResults=null(接口未给
// 总数 meta 空,不垫数,net?limit=3 口径样本前三条非全部网络明细);
// 样本只收 id/name/asn/infoType/prefixes4/prefixes6/policyGeneral/
// status,website/social_media/looking_glass 外链不收。真读 done=
// 复抓 sha 与目录卡全等+逐条 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validatePeeringdbNetworksCatalogCard, type PeeringdbNetworksCatalogCard,
} from './peeringdb-networks-catalog-card';
import {
  buildPeeringdbNetworksSendJudgePack, judgePeeringdbNetworksBaweiInitial,
  type PeeringdbNetworksSendJudgePack, type PeeringdbNetworksBaweiDim,
} from './peeringdb-networks-send-judge-pack';
import { judgePeeringdbNetworksBawei } from './peeringdb-networks-bawei-verdict';
import {
  validatePeeringdbNetworksTrueReadback, type PeeringdbNetworksTrueReadback,
} from './peeringdb-networks-true-readback';
import {
  validatePeeringdbNetworksLicenseCheck, type PeeringdbNetworksLicenseCheck,
} from './peeringdb-networks-license-check';

export type PeeringdbNetworksChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface PeeringdbNetworksChainStage {
  stage: string; state: PeeringdbNetworksChainStageState; evidence: string; pending: string | null;
}
export interface PeeringdbNetworksChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: PeeringdbNetworksBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface PeeringdbNetworksTrueChain {
  source: 'peeringdb-networks'; kind: 'peeringdb-networks-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: PeeringdbNetworksChainStage[];
  sendJudgePack: PeeringdbNetworksSendJudgePack;
  bawei: PeeringdbNetworksChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface PeeringdbNetworksTrueChainInput {
  catalog: PeeringdbNetworksCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assemblePeeringdbNetworksTrueChain(
  input: PeeringdbNetworksTrueChainInput,
): PeeringdbNetworksTrueChain {
  const card = validatePeeringdbNetworksCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildPeeringdbNetworksSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: PeeringdbNetworksTrueReadback | null = input.readback === undefined
    ? null : validatePeeringdbNetworksTrueReadback(card, input.readback);
  const lic: PeeringdbNetworksLicenseCheck | null = input.license === undefined
    ? null : validatePeeringdbNetworksLicenseCheck(sha, input.license);
  let bawei: PeeringdbNetworksChainBawei;
  if (rb && lic) {
    const v = judgePeeringdbNetworksBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgePeeringdbNetworksBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false;署名义务未核不假设
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('peeringdb-networks true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: PeeringdbNetworksChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(接口未给总数不垫数,net?limit=3口径样本前三条非全部网络明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => `${e.id}:${e.name}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(AUP 明示除经批准互联网运营用途外不得复制/传输/批量转交,全量下载不含商业应用,无一揽子商用再分发声明),attributionRequired=false,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'peeringdb-networks', kind: 'peeringdb-networks-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
