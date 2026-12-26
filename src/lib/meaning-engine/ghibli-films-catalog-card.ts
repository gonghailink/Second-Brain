// 意义引擎第一百二十七门 Studio Ghibli 影片正式目录卡（CMD254·liudi-real-s3i5-1225）
// 草案证据（hundredtwentyseven-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。接口未给总数，
// totalResults=null 诚实不垫数，样本为 films?limit=3 返回前三条，非全部
// 影片明细；样本只收 id/title/director/releaseYear/runningTimeMinutes/
// rtScore，不收 description/image/movie_banner/people 外链明细；
// 许可 unchecked、商用不假设。
import {
  verifyGhibliFilmsCatalogDraft,
  type GhibliFilmsCatalogDraft,
} from './ghibli-films-catalog-draft';
export type GhibliFilmsCatalogCard = Omit<GhibliFilmsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_IDS = [
  '2baf70d1-42bb-4437-b551-e5fed5a87abe',
  '12cfb892-aac0-4c5b-94af-521852e46d6a',
  '58611129-2dbc-4a81-a72f-77ddfc1b1b49',
];
export function validateGhibliFilmsCatalogCard(v: unknown): GhibliFilmsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('ghibli-films card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('ghibli-films card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as GhibliFilmsCatalogDraft;
  const r = verifyGhibliFilmsCatalogDraft(draft);
  if (!r.ok) throw new Error(`ghibli-films card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'films?limit=3') {
    throw new Error('ghibli-films query scope mismatch');
  }
  if (draft.totalResults !== null) {
    throw new Error('ghibli-films totalResults must stay null, not padded');
  }
  const ids = draft.entries.map((e) => e.id);
  if (JSON.stringify(ids) !== JSON.stringify(EXPECTED_IDS)) {
    throw new Error('ghibli-films entry ids incomplete');
  }
  for (const e of draft.entries) {
    if (!e.title || !e.director) {
      throw new Error('ghibli-films entry identity incomplete');
    }
    for (const banned of ['description', 'image', 'movie_banner', 'people']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`ghibli-films entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('ghibli-films fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { GhibliFilmsCatalogDraft };
