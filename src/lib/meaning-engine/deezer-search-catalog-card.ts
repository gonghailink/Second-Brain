// 意义引擎第九十一门 Deezer 音乐检索正式目录卡（CMD254·liudi-real-s2d5-1225）
// 草案证据（ninetyfirst-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=298 为
// total q=climate 查询口径，样本为第一页三条，非全部 Deezer 曲目明细；
// 样本只收 id/title/duration/rank/explicitLyrics，不收艺人/专辑/link/preview/isrc；
// 许可未核，商用不假设。
import {
  verifyDeezerSearchCatalogDraft,
  type DeezerSearchCatalogDraft,
} from './deezer-search-catalog-draft';
export type DeezerCatalogCard = Omit<DeezerSearchCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const DEEZER_TOTAL = 298;
export function validateDeezerCatalogCard(v: unknown): DeezerCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('deezer card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('deezer card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as DeezerSearchCatalogDraft;
  const r = verifyDeezerSearchCatalogDraft(draft);
  if (!r.ok) throw new Error(`deezer card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'q=climate&limit=3') {
    throw new Error('deezer query scope mismatch');
  }
  if (draft.totalResults !== DEEZER_TOTAL) {
    throw new Error('deezer totalResults must be 298');
  }
  for (const e of draft.entries) {
    if (!Number.isInteger(e.id) || e.id <= 0
      || !e.title
      || !Number.isInteger(e.duration) || e.duration <= 0
      || !Number.isInteger(e.rank) || e.rank < 0
      || typeof e.explicitLyrics !== 'boolean'
      || 'artist' in e || 'album' in e || 'link' in e
      || 'preview' in e || 'isrc' in e) {
      throw new Error('deezer entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('deezer fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { DeezerSearchCatalogDraft };
