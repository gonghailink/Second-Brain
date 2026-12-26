// 意义引擎第一百七十二门去重判定 (liudi-real-s6k34-1225)
// 侦察草案 jma-tokyo-forecast 与第一百七十一门 jma-forecast
// 同一 JMA 东京预报端点 forecast/130000.json:样本字节 7054、
// sha256 fe4a03bf…、totalResults=null(接口无总数字段不垫数)、
// 前三区 130010/130020/130030 与首 weatherCode 313/313/300 全等。
// 正式化+送判+真链会成重复核,违反不重复建核纪律,故停
// 正式化/真链,不删除草案,交指挥官裁定合并/改号/换源。
// 样本前三区非全部明细(首报实查 4 区)。
import { JMA_FORECAST_ENDPOINT as DOOR171_ENDPOINT } from './jma-forecast-catalog-draft';
import { JMA_TOKYO_FORECAST_ENDPOINT as DRAFT_ENDPOINT } from './jma-tokyo-forecast-catalog-draft';

export interface JmaTokyoForecastDuplicateVerdict {
  source: 'jma-tokyo-forecast';
  doorNumber: 172;
  duplicateOfDoor: 171;
  duplicateOfSource: 'jma-forecast';
  endpoint: string;
  door171Endpoint: string;
  sameEndpoint: boolean;
  sampleSha256: 'fe4a03bf05d9d803d2cec191631951353ba73d8d753ad70804eedc6ac97a022a';
  sampleBytes: 7054;
  totalResults: null;
  totalResultsScope: '130000 Tokyo forecast scope: interface gives no total field, totalResults=null not padded; sample is first 3 areas, not all detailed';
  formalization: 'blocked-duplicate';
  sendJudge: 'blocked-duplicate';
  trueChain: 'blocked-duplicate';
  delivered: false;
  accepted: false;
  price: null;
  rulingNeeded: 'commander: merge into door171 / renumber / replace source';
}
export const JMA_TOKYO_FORECAST_DUPLICATE_VERDICT: JmaTokyoForecastDuplicateVerdict = {
  source: 'jma-tokyo-forecast',
  doorNumber: 172,
  duplicateOfDoor: 171,
  duplicateOfSource: 'jma-forecast',
  endpoint: DRAFT_ENDPOINT,
  door171Endpoint: DOOR171_ENDPOINT,
  sameEndpoint: DRAFT_ENDPOINT === DOOR171_ENDPOINT
    && DRAFT_ENDPOINT === 'https://www.jma.go.jp/bosai/forecast/data/forecast/130000.json',
  sampleSha256: 'fe4a03bf05d9d803d2cec191631951353ba73d8d753ad70804eedc6ac97a022a',
  sampleBytes: 7054,
  totalResults: null,
  totalResultsScope: '130000 Tokyo forecast scope: interface gives no total field, totalResults=null not padded; sample is first 3 areas, not all detailed',
  formalization: 'blocked-duplicate',
  sendJudge: 'blocked-duplicate',
  trueChain: 'blocked-duplicate',
  delivered: false,
  accepted: false,
  price: null,
  rulingNeeded: 'commander: merge into door171 / renumber / replace source',
};
export function verifyJmaTokyoForecastDuplicateVerdict(
  v: JmaTokyoForecastDuplicateVerdict,
): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (v.endpoint !== 'https://www.jma.go.jp/bosai/forecast/data/forecast/130000.json') errors.push('endpoint');
  if (v.door171Endpoint !== v.endpoint) errors.push('door171Endpoint');
  if (v.sameEndpoint !== true) errors.push('sameEndpoint');
  if (v.duplicateOfDoor !== 171 || v.duplicateOfSource !== 'jma-forecast') errors.push('duplicateOf');
  if (v.sampleBytes !== 7054 || !v.sampleSha256.startsWith('fe4a03bf')) errors.push('sample-identity');
  if (v.totalResults !== null || !v.totalResultsScope.includes('totalResults=null')) errors.push('totalResultsScope');
  if (v.formalization !== 'blocked-duplicate' || v.sendJudge !== 'blocked-duplicate' || v.trueChain !== 'blocked-duplicate') errors.push('blocked-state');
  if (v.delivered !== false || v.accepted !== false || v.price !== null) errors.push('delivered/accepted/price');
  return { ok: errors.length === 0, errors };
}
