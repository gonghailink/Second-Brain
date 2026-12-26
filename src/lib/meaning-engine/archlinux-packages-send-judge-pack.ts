// 意义引擎第一百四十八门 Arch Linux 目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s6k10-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=2410 为接口明示 count q=python 查询口径非全集，样本前三条
// 非全部软件包明细；机构归属未核诚实 pending 不垫数；许可 unchecked
// 恒 pending，商用不假设；样本不收 maintainers/packager/depends/pkgdesc 明细。
import {
  validateArchLinuxCatalogCard,
  type ArchLinuxCatalogCard,
} from './archlinux-packages-catalog-card';
import {
  ARCHLINUX_ENDPOINT,
  type ArchLinuxEntry,
} from './archlinux-packages-catalog-draft';
export type ArchLinuxSendJudgeState = 'pending' | 'ready';
export type ArchLinuxDimState = 'pass' | 'pending' | 'fail';
export interface ArchLinuxBaweiDim { dim: string; state: ArchLinuxDimState; evidence: string; missing: string | null; }
export interface ArchLinuxBaweiInitialVerdict {
  source: 'archlinux-packages'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: ArchLinuxBaweiDim[]; verdict: ArchLinuxDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface ArchLinuxSendJudgePack {
  kind: 'archlinux-packages-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'archlinux-packages'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: ArchLinuxEntry[]; baweiInitial: ArchLinuxBaweiInitialVerdict;
}
export function transitionArchLinuxSendJudge(
  from: ArchLinuxSendJudgeState, to: ArchLinuxSendJudgeState,
): ArchLinuxSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`archlinux-packages sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeArchLinuxBaweiInitial(
  card: ArchLinuxCatalogCard,
): ArchLinuxBaweiInitialVerdict {
  const c = validateArchLinuxCatalogCard(card);
  const e = c.entries;
  const dims: ArchLinuxBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 archlinux.org 官方 packages search API,运营机构归属未核,不拿域名垫数',
      missing: '待补:Arch Linux 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === ARCHLINUX_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(接口明示 count q=python 查询口径非全集,样本前三条非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,软件包元数据许可/再分发口径未核,不作商用假设',
      missing: '待补:Arch Linux 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'ArchLinux官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://archlinux.org/packages/search/json/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.repo.length > 0
        && x.arch.length > 0 && x.pkgver.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.pkgname}:${x.pkgver}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 Arch Linux 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'archlinux-packages', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildArchLinuxSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): ArchLinuxSendJudgePack {
  const c = validateArchLinuxCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('archlinux-packages catalog sha256 mismatch');
  }
  const baweiInitial = judgeArchLinuxBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`archlinux-packages bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'archlinux-packages-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionArchLinuxSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'archlinux-packages', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults as number, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.pkgname}:${x.pkgver}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { ArchLinuxCatalogCard };
