// 意义引擎第一百四十八门 Arch Linux 软件包搜索真链总装核（CMD254·liudi-real-s6k12-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与软件包序(accerciser/amd-debug-tools/ansible)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维补维齐 8/8 pass,缺补维初判 5pass/3pending 不垫数;
// commercialAll=false(checked-restricted,官方页未给 blanket 元数据
// 再分发许可、逐包自有许可、商标保留),attributionRequired=true,
// 商用停报掌舵人;totalResults=2410 接口明示 count q=python 查询口径
// 非全集,样本前三条非全部明细;只收 pkgname/repo/arch/pkgver/pkgrel/
// licenses/compressedSize。真读 done=复抓同字节 231808B sha 全等+
// 身份 match 3/3,不等于 gw 送判已回。chainClosed 未真送达恒 false。
import {
  validateArchLinuxCatalogCard, type ArchLinuxCatalogCard,
} from './archlinux-packages-catalog-card';
import {
  buildArchLinuxSendJudgePack, judgeArchLinuxBaweiInitial,
  type ArchLinuxSendJudgePack, type ArchLinuxBaweiDim,
} from './archlinux-packages-send-judge-pack';
import { judgeArchLinuxBawei } from './archlinux-packages-bawei-verdict';
import {
  validateArchLinuxTrueReadback, type ArchLinuxTrueReadback,
} from './archlinux-packages-true-readback';
import {
  validateArchLinuxLicenseCheck, type ArchLinuxLicenseCheck,
} from './archlinux-packages-license-check';

export type ArchLinuxChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface ArchLinuxChainStage {
  stage: string; state: ArchLinuxChainStageState; evidence: string; pending: string | null;
}
export interface ArchLinuxChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: ArchLinuxBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface ArchLinuxTrueChain {
  source: 'archlinux-packages'; kind: 'archlinux-packages-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: ArchLinuxChainStage[];
  sendJudgePack: ArchLinuxSendJudgePack;
  bawei: ArchLinuxChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface ArchLinuxTrueChainInput {
  catalog: ArchLinuxCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleArchLinuxTrueChain(
  input: ArchLinuxTrueChainInput,
): ArchLinuxTrueChain {
  const card = validateArchLinuxCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildArchLinuxSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: ArchLinuxTrueReadback | null = input.readback === undefined
    ? null : validateArchLinuxTrueReadback(card, input.readback);
  const lic: ArchLinuxLicenseCheck | null = input.license === undefined
    ? null : validateArchLinuxLicenseCheck(sha, input.license);
  let bawei: ArchLinuxChainBawei;
  if (rb && lic) {
    const v = judgeArchLinuxBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeArchLinuxBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('archlinux-packages true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: ArchLinuxChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=2410(接口明示 count q=python 查询口径非全集,样本前三条非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => `${e.pkgname}:${e.pkgver}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(官方页未给blanket元数据再分发许可、逐包自有许可 BSD-3-Clause/MIT/GPL-3.0-or-later、商标保留,非无条件商用),attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'archlinux-packages', kind: 'archlinux-packages-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
