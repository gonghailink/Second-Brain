// 意义引擎第一百七十一门日本气象厅东京预报正式目录卡
// (CMD254·liudi-real-s2m29-1225)
// 草案证据原样升级 status，三 pending 不变。接口未给总数
// totalResults=null 不垫数，本次 2 份报告、首份首时序实查
// 4 区，样本前三非全部明细；样本只收
// areaName/areaCode/weatherCodes，不收
// weathers/winds/waves/pops/temps；许可 unchecked、
// 商用不假设。
import {
  verifyJmaForecastCatalogDraft,
  type JmaForecastCatalogDraft,
} from './jma-forecast-catalog-draft';
export type JmaForecastCatalogCard = Omit<JmaForecastCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_CODES = ['130010', '130020', '130030'];
export function validateJmaForecastCatalogCard(v: unknown): JmaForecastCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('jma-forecast card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('jma-forecast card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as JmaForecastCatalogDraft;
  const r = verifyJmaForecastCatalogDraft(draft);
  if (!r.ok) throw new Error(`jma-forecast card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('jma-forecast totalResults must stay null (no total given)');
  }
  const codes = draft.entries.map((e) => e.areaCode);
  if (JSON.stringify(codes) !== JSON.stringify(EXPECTED_CODES)) {
    throw new Error('jma-forecast entry codes incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['weathers', 'winds', 'waves', 'pops', 'temps']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`jma-forecast entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('jma-forecast fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { JmaForecastCatalogDraft };
