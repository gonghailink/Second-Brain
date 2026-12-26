// 意义引擎第一百六十九门 data.gouv.fr 法国开放数据目录真链总装核
// (CMD254·liudi-real-s1m27-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(6b2db5564c31c87fcdd6e3bc /
// 6b2db5554c31c87fcdd6e3bb / 6b2db5554c31c87fcdd6e3ba)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,官方 Licences 页明示复用许可按数据集适用
// Licence Ouverte 2.0 etalab-2.0、ODbL-1.0 等 CRPA D.323-2-1 清单,
// 首页页脚明示站点内容 sauf indication contraire 依 Open Licence 2.0,
// 样本三数据集 license 均为 notspecified,未见数据集目录元数据
// blanket 商用再分发许可),attributionRequired=true,商用停报掌舵人,
// 不冒充已售卖/已验收;接口明示 total=78317 明标数据集目录查询口径,
// 样本前三非全部明细;样本只收 id/title/slug/createdAt/lastModified,
// 不收 description/contact_points/resources/organization。
// 真读 done=复抓同字节 22249B+sha 全等+身份 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateDataGouvFrDatasetsCatalogCard, type DataGouvFrDatasetsCatalogCard,
} from './datagouvfr-datasets-catalog-card';
import {
  buildDataGouvFrDatasetsSendJudgePack, judgeDataGouvFrDatasetsBaweiInitial,
  type DataGouvFrDatasetsSendJudgePack, type DataGouvFrDatasetsBaweiDim,
} from './datagouvfr-datasets-send-judge-pack';
import { judgeDataGouvFrDatasetsBawei } from './datagouvfr-datasets-bawei-verdict';
import {
  validateDataGouvFrDatasetsTrueReadback, type DataGouvFrDatasetsTrueReadback,
} from './datagouvfr-datasets-true-readback';
import {
  validateDataGouvFrDatasetsLicenseCheck, type DataGouvFrDatasetsLicenseCheck,
} from './datagouvfr-datasets-license-check';

export type DataGouvFrDatasetsChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface DataGouvFrDatasetsChainStage {
  stage: string; state: DataGouvFrDatasetsChainStageState; evidence: string; pending: string | null;
}
export interface DataGouvFrDatasetsChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: DataGouvFrDatasetsBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface DataGouvFrDatasetsTrueChain {
  source: 'datagouvfr-datasets'; kind: 'datagouvfr-datasets-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: DataGouvFrDatasetsChainStage[];
  sendJudgePack: DataGouvFrDatasetsSendJudgePack;
  bawei: DataGouvFrDatasetsChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface DataGouvFrDatasetsTrueChainInput {
  catalog: DataGouvFrDatasetsCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleDataGouvFrDatasetsTrueChain(
  input: DataGouvFrDatasetsTrueChainInput,
): DataGouvFrDatasetsTrueChain {
  const card = validateDataGouvFrDatasetsCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildDataGouvFrDatasetsSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: DataGouvFrDatasetsTrueReadback | null = input.readback === undefined
    ? null : validateDataGouvFrDatasetsTrueReadback(card, input.readback);
  const lic: DataGouvFrDatasetsLicenseCheck | null = input.license === undefined
    ? null : validateDataGouvFrDatasetsLicenseCheck(sha, input.license);
  let bawei: DataGouvFrDatasetsChainBawei;
  if (rb && lic) {
    const v = judgeDataGouvFrDatasetsBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeDataGouvFrDatasetsBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('datagouvfr-datasets true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: DataGouvFrDatasetsChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=78317(数据集目录查询口径,样本前三非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.slug).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(复用许可按数据集适用 Licence Ouverte 2.0/ODbL-1.0,样本 license=notspecified,未见数据集目录元数据 blanket 商用再分发许可),attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'datagouvfr-datasets', kind: 'datagouvfr-datasets-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
