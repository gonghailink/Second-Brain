// 意义引擎第六门 SEC EDGAR 目录卡→gw/阿拉丁送判包 + 八维初判（CMD252·liudi-real-s1k-1225）
// 只打包待送载荷:route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// recentCount/archive 均非全 EDGAR 总数,不冒充 totalResults;许可未核恒 pending。
import {
  validateSecEdgarCatalogCard,
  type SecEdgarCatalogCard,
} from './sec-edgar-catalog-card';
import type { SecFilingEntry } from './sec-edgar-catalog-draft';
export type SecSendJudgeState = 'pending' | 'ready';
export type SecDimState = 'pass' | 'pending' | 'fail';
export interface SecBaweiDim { dim: string; state: SecDimState; evidence: string; missing: string | null; }
export interface SecBaweiInitialVerdict {
  source: 'sec-edgar'; cmd: 'CMD20261225252'; catalogSha256: string;
  dims: SecBaweiDim[]; verdict: SecDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface SecSendJudgePack {
  kind: 'sec-edgar-send-judge-pack'; cmd: 'CMD20261225252'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'sec-edgar'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    cik: string; name: string; tickers: string[]; recentCount: number;
    sampleCount: number; accessionNumbers: string[]; };
  entries: SecFilingEntry[]; baweiInitial: SecBaweiInitialVerdict;
}
export function transitionSecSendJudge(from: SecSendJudgeState, to: SecSendJudgeState): SecSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`sec-edgar sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeSecBaweiInitial(card: SecEdgarCatalogCard): SecBaweiInitialVerdict {
  const c = validateSecEdgarCatalogCard(card);
  const e = c.entries;
  const dims: SecBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: e.every((x, i) => i === 0 || x.filingDate <= e[i - 1].filingDate) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt} filingDates=${e.map(x => x.filingDate).join(',')}`, missing: null },
    { dim: '机构归属', state: c.name !== '' && c.tickers.length > 0 && c.sic !== '' ? 'pass' : 'fail',
      evidence: `cik=${c.cik} name=${c.name} tickers=${c.tickers.join(',')} sic=${c.sic} ${c.sicDescription}`, missing: null },
    { dim: '可复现', state: c.endpoint === 'https://data.sec.gov/submissions/CIK0000320193.json' && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} recentCount=${c.recentCount}(该CIK recent段非全EDGAR总数)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记 fair-access User-Agent 要求,无再分发/商用许可核查,不冒充商用可',
      missing: '待补:SEC EDGAR 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'SEC官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://data.sec.gov/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^\d{10}-\d{2}-\d{6}$/.test(x.accessionNumber) && x.form !== '') ? 'pass' : 'fail',
      evidence: `forms=${e.map(x => x.form).join(',')} accessions=${e.map(x => x.accessionNumber).join(',')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读申报原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'sec-edgar', cmd: 'CMD20261225252', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildSecSendJudgePack(card: unknown, opts?: { expectedSha256?: string }): SecSendJudgePack {
  const c = validateSecEdgarCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) throw new Error('sec-edgar catalog sha256 mismatch');
  const baweiInitial = judgeSecBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') throw new Error(`sec-edgar bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  return { kind: 'sec-edgar-send-judge-pack', cmd: 'CMD20261225252', route: 'gw_bus', keyIssuer: 'gw_assigned',
    directConnection: false, delivered: false,
    sendJudge: transitionSecSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'sec-edgar', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      cik: c.cik, name: c.name, tickers: [...c.tickers], recentCount: c.recentCount,
      sampleCount: c.sampleCount, accessionNumbers: c.entries.map(x => x.accessionNumber) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { SecEdgarCatalogCard };
