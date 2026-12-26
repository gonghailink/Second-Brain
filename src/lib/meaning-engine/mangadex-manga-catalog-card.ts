// 意义引擎第一百九十一门 MangaDex 漫画目录正式目录卡
// (CMD254·liudi-real-s6k61-1225)
// 草案证据原样升级 status，三 pending 不变。
// 接口 total=96113 为漫画集合口径，
// totalResults=96113 明标、非全部明细，本次
// 实查返回 3 部、样本前三非全部明细；样本只收
// id/title/status，不收 altTitles/description/
// tags 明细；许可 unchecked、商用不假设。
import {
  verifyMangaDexMangaCatalogDraft,
  type MangaDexMangaCatalogDraft,
} from './mangadex-manga-catalog-draft';
export type MangaDexMangaCatalogCard = Omit<MangaDexMangaCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = ['dc07afaa-643a-4bf4-a9d0-b21ecc101736', 'c3013005-5f29-4512-a9b1-2b3445865b03', '510f29a8-99b4-46af-ba5e-916e96bc6f37'];
export function validateMangaDexMangaCatalogCard(v: unknown): MangaDexMangaCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('mangadex-manga card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('mangadex-manga card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as MangaDexMangaCatalogDraft;
  const r = verifyMangaDexMangaCatalogDraft(draft);
  if (!r.ok) throw new Error(`mangadex-manga card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== 96113) {
    throw new Error('mangadex-manga totalResults must stay 96113 (interface total, manga collection scope)');
  }
  const keys = draft.entries.map((e) => e.id);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('mangadex-manga entry keys incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['altTitles', 'description', 'tags']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`mangadex-manga entry must not carry ${banned}`);
      }
    }
    if (!e.title || !e.status) {
      throw new Error('mangadex-manga entry field empty');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('mangadex-manga fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { MangaDexMangaCatalogDraft };
