// 意义引擎第一百四十五门去重判定 (liudi-real-s2m3-1225)
// 侦察草案 worldbank-countries (/v2/country) 与第四门 worldbank
// (/v2/country/all) 同一 World Bank 国家/聚合体目录:样本字节
// 1226、sha256 232a9ba6…、total=296、前三条 ABW/AFE/AFG 全等。
// 第四门已有 catalog/send-judge/true-readback/license/bawei/
// true-chain 全套。正式化+送判会成重复核,违反不重复建核纪律,
// 故停正式化,交指挥官裁定合并/改号/换源;侦察席避重漏了第四门
// 如实标注。总数 296 为接口目录口径,样本前三条非全部明细。
import { WORLDBANK_ENDPOINT as DOOR4_ENDPOINT } from './worldbank-catalog-card';
import { WORLDBANK_ENDPOINT as DRAFT_ENDPOINT } from './worldbank-countries-catalog-draft';

export interface WorldbankCountriesDuplicateVerdict {
  source: 'worldbank-countries';
  doorNumber: 145;
  duplicateOfDoor: 4;
  duplicateOfSource: 'worldbank';
  endpoint: string;
  door4Endpoint: string;
  sameCatalogue: boolean;
  sampleSha256: '232a9ba699e7ffb5b9d6de79944afa688da5762bcf259f57090c993ea58973d1';
  sampleBytes: 1226;
  totalResults: 296;
  totalResultsScope: 'interface meta total=296 country/aggregate catalogue scope; sample is first 3 rows, not all detailed';
  formalization: 'blocked-duplicate';
  sendJudge: 'blocked-duplicate';
  delivered: false;
  accepted: false;
  price: null;
  rulingNeeded: 'commander: merge into door4 / renumber / replace source';
}
export const WORLDBANK_COUNTRIES_DUPLICATE_VERDICT: WorldbankCountriesDuplicateVerdict = {
  source: 'worldbank-countries',
  doorNumber: 145,
  duplicateOfDoor: 4,
  duplicateOfSource: 'worldbank',
  endpoint: DRAFT_ENDPOINT,
  door4Endpoint: DOOR4_ENDPOINT,
  sameCatalogue: DRAFT_ENDPOINT === 'https://api.worldbank.org/v2/country'
    && DOOR4_ENDPOINT === 'https://api.worldbank.org/v2/country/all',
  sampleSha256: '232a9ba699e7ffb5b9d6de79944afa688da5762bcf259f57090c993ea58973d1',
  sampleBytes: 1226,
  totalResults: 296,
  totalResultsScope: 'interface meta total=296 country/aggregate catalogue scope; sample is first 3 rows, not all detailed',
  formalization: 'blocked-duplicate',
  sendJudge: 'blocked-duplicate',
  delivered: false,
  accepted: false,
  price: null,
  rulingNeeded: 'commander: merge into door4 / renumber / replace source',
};
export function verifyWorldbankCountriesDuplicateVerdict(
  v: WorldbankCountriesDuplicateVerdict,
): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (v.endpoint !== 'https://api.worldbank.org/v2/country') errors.push('endpoint');
  if (v.door4Endpoint !== 'https://api.worldbank.org/v2/country/all') errors.push('door4Endpoint');
  if (v.sameCatalogue !== true) errors.push('sameCatalogue');
  if (v.duplicateOfDoor !== 4 || v.duplicateOfSource !== 'worldbank') errors.push('duplicateOf');
  if (v.sampleBytes !== 1226 || !v.sampleSha256.startsWith('232a9ba6')) errors.push('sample-identity');
  if (v.totalResults !== 296 || !v.totalResultsScope.includes('total=296')) errors.push('totalResultsScope');
  if (v.formalization !== 'blocked-duplicate' || v.sendJudge !== 'blocked-duplicate') errors.push('blocked-state');
  if (v.delivered !== false || v.accepted !== false || v.price !== null) errors.push('delivered/accepted/price');
  return { ok: errors.length === 0, errors };
}
