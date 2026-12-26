// 意义引擎第五十一门 DataCite 研究数据 DOI 正式目录卡（CMD254·liudi-real-s6bg-1225）
// 草案证据（fiftyfirst-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=656047 为
// meta.total、query=climate 查询口径，样本为第一页三条，非全部 DataCite DOI；
// 许可未核，商用不假设。备选 OpenAlex 探针 HTTP429 限流留痕不绕、不取钥匙。
import {
  verifyDataCiteCatalogDraft,
  type DataCiteCatalogDraft,
} from './datacite-dois-catalog-draft';
export type DataCiteCatalogCard = Omit<DataCiteCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const DATACITE_TOTAL = 656047;
export function validateDataCiteCatalogCard(v: unknown): DataCiteCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('datacite card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('datacite card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as DataCiteCatalogDraft;
  const r = verifyDataCiteCatalogDraft(draft);
  if (!r.ok) throw new Error(`datacite card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'dois query=climate page[size]=3 page[number]=1') {
    throw new Error('datacite query scope mismatch');
  }
  if (draft.totalResults !== DATACITE_TOTAL) {
    throw new Error('datacite totalResults must be 656047');
  }
  for (const e of draft.entries) {
    if (!e.doi || !e.title || !e.publisher
      || !Number.isInteger(e.publicationYear)
      || e.publicationYear < 1000 || e.publicationYear > 9999
      || !e.resourceTypeGeneral || e.state !== 'findable'
      || !e.url.startsWith('https://')) {
      throw new Error('datacite entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('datacite fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { DataCiteCatalogDraft };
