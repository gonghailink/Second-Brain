// 意义引擎第一百五十九门 DBpedia 城市实体正式目录卡
// (CMD254·liudi-real-s2m17-1225)
// 草案证据（hundredfiftynine-door-catalog-draft-20261225.json）原样升级
// status，三 pending 不变。SPARQL LIMIT 3 接口未给总数，
// totalResults=null 不垫数（样本口径，非 DBpedia 全集），样本前三
// 非全部城市明细；样本只收 uri/label，不收 abstract/坐标/人口；
// 许可 unchecked、商用不假设。
import {
  verifyDbpediaCatalogDraft,
  type DbpediaCatalogDraft,
} from './dbpedia-cities-catalog-draft';
export type DbpediaCatalogCard = Omit<DbpediaCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_LABELS = ['Euroea in Phoenicia', 'Chami, Mauritania', 'Downtown Seoul'];
export function validateDbpediaCatalogCard(v: unknown): DbpediaCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('dbpedia-cities card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('dbpedia-cities card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as DbpediaCatalogDraft;
  const r = verifyDbpediaCatalogDraft(draft);
  if (!r.ok) throw new Error(`dbpedia-cities card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('dbpedia-cities totalResults must stay null (interface gives no total)');
  }
  const labels = draft.entries.map((e) => e.label);
  if (JSON.stringify(labels) !== JSON.stringify(EXPECTED_LABELS)) {
    throw new Error('dbpedia-cities entry labels incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['abstract', 'latitude', 'longitude', 'population']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`dbpedia-cities entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('dbpedia-cities fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { DbpediaCatalogDraft };
