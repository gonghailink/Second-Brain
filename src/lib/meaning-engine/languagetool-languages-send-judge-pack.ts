// 意义引擎第二百零一门 LanguageTool 目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s1m66-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 裸数组未给总数字段 totalResults=null 不垫数，本次实查数组长 62
// (抓取口径)、样本前三非全部明细；机构归属未核诚实 pending 不垫数；
// 许可 unchecked 恒 pending，商用不假设；样本只收 name/code/longCode。
import {
  validateLanguagetoolLanguagesCatalogCard,
  type LanguagetoolLanguagesCatalogCard,
} from './languagetool-languages-catalog-card';
import {
  LANGUAGETOOL_LANGUAGES_ENDPOINT,
  type LanguagetoolLanguageEntry,
} from './languagetool-languages-catalog-draft';
export type LanguagetoolLanguagesSendJudgeState = 'pending' | 'ready';
export type LanguagetoolLanguagesDimState = 'pass' | 'pending' | 'fail';
export interface LanguagetoolLanguagesBaweiDim { dim: string; state: LanguagetoolLanguagesDimState; evidence: string; missing: string | null; }
export interface LanguagetoolLanguagesBaweiInitialVerdict {
  source: 'languagetool-languages'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: LanguagetoolLanguagesBaweiDim[]; verdict: LanguagetoolLanguagesDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface LanguagetoolLanguagesSendJudgePack {
  kind: 'languagetool-languages-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'languagetool-languages'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: LanguagetoolLanguageEntry[]; baweiInitial: LanguagetoolLanguagesBaweiInitialVerdict;
}
export function transitionLanguagetoolLanguagesSendJudge(
  from: LanguagetoolLanguagesSendJudgeState, to: LanguagetoolLanguagesSendJudgeState,
): LanguagetoolLanguagesSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`languagetool-languages sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeLanguagetoolLanguagesBaweiInitial(
  card: LanguagetoolLanguagesCatalogCard,
): LanguagetoolLanguagesBaweiInitialVerdict {
  const c = validateLanguagetoolLanguagesCatalogCard(card);
  const e = c.entries;
  const dims: LanguagetoolLanguagesBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.languagetool.org 开放 API,运营机构归属未核,不拿域名垫数',
      missing: '待补:api.languagetool.org 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === LANGUAGETOOL_LANGUAGES_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(裸数组未给总数字段不垫数,本次实查数组长62抓取口径、样本前三非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙开放 API,api.languagetool.org 数据许可与再分发口径未核,不作商用假设',
      missing: '待补:api.languagetool.org 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'LanguageTool官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.languagetool.org') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.name.length > 0 && x.code.length > 0 && x.longCode.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => x.longCode).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 api.languagetool.org 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'languagetool-languages', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildLanguagetoolLanguagesSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): LanguagetoolLanguagesSendJudgePack {
  const c = validateLanguagetoolLanguagesCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('languagetool-languages catalog sha256 mismatch');
  }
  const baweiInitial = judgeLanguagetoolLanguagesBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`languagetool-languages bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'languagetool-languages-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionLanguagetoolLanguagesSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'languagetool-languages', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: null, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.longCode) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { LanguagetoolLanguagesCatalogCard };
