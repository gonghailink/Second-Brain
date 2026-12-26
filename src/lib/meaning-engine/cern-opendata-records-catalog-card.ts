// 意义引擎第八十门 CERN Open Data 记录目录正式目录卡（CMD254·liudi-real-s2c3-1225）
// 草案证据（eightieth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=82446 为
// hits.total records 目录口径，样本为第一页三条，非全部记录明细；
// 样本只收 recid/title/typePrimary/experiment/datePublished，不收 abstract/files；
// 许可未核，商用不假设。
import {
  verifyCernOpendataCatalogDraft,
  type CernOpendataCatalogDraft,
} from './cern-opendata-records-catalog-draft';
export type CernOpendataCatalogCard = Omit<CernOpendataCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const CERN_OPENDATA_TOTAL = 82446;
const RECID_RE = /^[0-9]+$/;
export function validateCernOpendataCatalogCard(v: unknown): CernOpendataCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('cern-opendata card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('cern-opendata card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as CernOpendataCatalogDraft;
  const r = verifyCernOpendataCatalogDraft(draft);
  if (!r.ok) throw new Error(`cern-opendata card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'size=3') {
    throw new Error('cern-opendata query scope mismatch');
  }
  if (draft.totalResults !== CERN_OPENDATA_TOTAL) {
    throw new Error('cern-opendata totalResults must be 82446');
  }
  for (const e of draft.entries) {
    if (!RECID_RE.test(e.recid) || !e.title || !e.typePrimary || !e.experiment || !e.datePublished) {
      throw new Error('cern-opendata entry identity incomplete');
    }
    if ('abstract' in e || 'files' in e) {
      throw new Error('cern-opendata entry must not carry abstract/files');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('cern-opendata fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { CernOpendataCatalogDraft };
