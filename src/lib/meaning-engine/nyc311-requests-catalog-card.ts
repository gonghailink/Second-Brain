// 意义引擎第一百三十七门纽约市 311 服务请求正式目录卡（CMD254·liudi-real-s2k4-1225）
// 草案证据（hundredthirtyseven-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。列表接口未给总数，
// totalResults=null 诚实不垫数，样本前三条非全部请求明细；样本只收
// uniqueKey/createdDate/agency/complaintType/status/borough，不收地址/邮编/
// 街道/坐标明细；许可 unchecked、商用不假设，delivered=false accepted=false price=null。
import {
  verifyNyc311CatalogDraft,
  type Nyc311CatalogDraft,
} from './nyc311-requests-catalog-draft';
export type Nyc311CatalogCard = Omit<Nyc311CatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = ['71566983', '71564216', '71565565'];
export function validateNyc311CatalogCard(v: unknown): Nyc311CatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('nyc311 card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('nyc311 card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as Nyc311CatalogDraft;
  const r = verifyNyc311CatalogDraft(draft);
  if (!r.ok) throw new Error(`nyc311 card invalid: ${r.errors.join(',')}`);
  if (draft.query !== '$limit=3&$order=created_date DESC') {
    throw new Error('nyc311 query scope mismatch');
  }
  if (draft.totalResults !== null) {
    throw new Error('nyc311 totalResults must stay null, list interface gives no total');
  }
  const keys = draft.entries.map((e) => e.uniqueKey);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('nyc311 entry keys incomplete');
  }
  for (const e of draft.entries) {
    if (!e.uniqueKey || !e.agency || !e.complaintType) {
      throw new Error('nyc311 entry identity incomplete');
    }
    for (const banned of ['incidentZip', 'incident_zip', 'streetName', 'latitude', 'longitude', 'location']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`nyc311 entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('nyc311 fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { Nyc311CatalogDraft };
