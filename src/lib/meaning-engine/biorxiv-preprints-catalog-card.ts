// 意义引擎第一百二十六门 bioRxiv 预印本正式目录卡（CMD254·liudi-real-s1j1-1225）
// 草案证据（hundredtwentysix-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=1016 为
// messages.total 口径（2026-12-20:2026-12-24 区间全部版本计数，
// count_new_papers=658，非全部预印本明细），样本为 collection 前三条；
// 样本只收 doi/title/date/category/version/licenseCode，不收
// authors/abstract/corresponding 作者与机构等个人明细；逐篇许可码不一
// (cc_by/cc_by_nc/cc_no)，整体许可 unchecked、商用不假设。
import {
  verifyBiorxivPreprintsCatalogDraft,
  type BiorxivPreprintsCatalogDraft,
} from './biorxiv-preprints-catalog-draft';
export type BiorxivPreprintsCatalogCard = Omit<BiorxivPreprintsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateBiorxivPreprintsCatalogCard(v: unknown): BiorxivPreprintsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('biorxiv-preprints card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('biorxiv-preprints card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as BiorxivPreprintsCatalogDraft;
  const r = verifyBiorxivPreprintsCatalogDraft(draft);
  if (!r.ok) throw new Error(`biorxiv-preprints card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'details/biorxiv/2026-12-20/2026-12-24/0 collection first3') {
    throw new Error('biorxiv-preprints query scope mismatch');
  }
  if (draft.totalResults !== 1016) {
    throw new Error('biorxiv-preprints totalResults must stay 1016 messages.total scope');
  }
  const dois = draft.entries.map((e) => e.doi);
  if (JSON.stringify(dois) !== JSON.stringify([
    '10.64898/2026.12.18.775001',
    '10.64898/2026.12.15.770732',
    '10.64898/2026.12.18.775094',
  ])) {
    throw new Error('biorxiv-preprints entry dois incomplete');
  }
  const licenses = draft.entries.map((e) => e.licenseCode);
  if (JSON.stringify(licenses) !== JSON.stringify(['cc_by', 'cc_by_nc', 'cc_no'])) {
    throw new Error('biorxiv-preprints entry licenseCodes incomplete');
  }
  for (const e of draft.entries) {
    if (!e.title || !e.category || e.version !== 1 || e.date !== '2026-12-20') {
      throw new Error('biorxiv-preprints entry identity incomplete');
    }
    for (const banned of ['authors', 'abstract', 'corresponding_author', 'author_corresponding_institution']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`biorxiv-preprints entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('biorxiv-preprints fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { BiorxivPreprintsCatalogDraft };
