// 意义引擎第一百五十六门 PyPI 包元数据真链总装核（CMD254·liudi-real-s6k20-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,逐包 Included License,未给包元数据 blanket
// 商用再分发许可,非无条件商用),attributionRequired=true,
// 商用停报掌舵人,不冒充已售卖/已验收;
// totalResults=null(单包接口未给注册表总数不垫数,单包口径非
// PyPI 全集,样本一条非全部包明细);
// 样本只收 name/version/license/requiresPython/summary,
// 不收 description/releases/urls 明细与作者邮箱。
// 真读 done=复抓同字节 192973B+sha 全等+身份 match 1/1,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validatePypiCatalogCard, type PypiCatalogCard,
} from './pypi-package-catalog-card';
import {
  buildPypiSendJudgePack, judgePypiBaweiInitial,
  type PypiSendJudgePack, type PypiBaweiDim,
} from './pypi-package-send-judge-pack';
import { judgePypiBawei } from './pypi-package-bawei-verdict';
import {
  validatePypiTrueReadback, type PypiTrueReadback,
} from './pypi-package-true-readback';
import {
  validatePypiLicenseCheck, type PypiLicenseCheck,
} from './pypi-package-license-check';

export type PypiChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface PypiChainStage {
  stage: string; state: PypiChainStageState; evidence: string; pending: string | null;
}
export interface PypiChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: PypiBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface PypiTrueChain {
  source: 'pypi-package'; kind: 'pypi-package-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: PypiChainStage[];
  sendJudgePack: PypiSendJudgePack;
  bawei: PypiChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface PypiTrueChainInput {
  catalog: PypiCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assemblePypiTrueChain(
  input: PypiTrueChainInput,
): PypiTrueChain {
  const card = validatePypiCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildPypiSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: PypiTrueReadback | null = input.readback === undefined
    ? null : validatePypiTrueReadback(card, input.readback);
  const lic: PypiLicenseCheck | null = input.license === undefined
    ? null : validatePypiLicenseCheck(sha, input.license);
  let bawei: PypiChainBawei;
  if (rb && lic) {
    const v = judgePypiBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgePypiBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('pypi-package true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: PypiChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=null(单包接口未给注册表总数不垫数,样本一条非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=null refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => `${e.name}@${e.version}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(逐包Included License,未给包元数据blanket商用再分发许可,非无条件商用),attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'pypi-package', kind: 'pypi-package-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
