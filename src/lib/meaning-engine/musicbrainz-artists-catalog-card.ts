// 意义引擎第一百四十门 MusicBrainz 艺术家元数据正式目录卡
// (CMD254·liudi-real-s3k1-1225)
// 草案证据（hundredforty-door-catalog-draft-20261225.json）原样升级
// status，三 pending 不变。totalResults=137383 保留接口给数，为
// count 艺术家搜索查询口径（接口明示、非垫数），样本前三条非全部
// 艺术家明细；样本只收 id/name/type/country/score，不收 aliases/
// isnis/area/life-span 明细；许可 unchecked、商用不假设。
import {
  verifyMusicBrainzCatalogDraft,
  type MusicBrainzCatalogDraft,
} from './musicbrainz-artists-catalog-draft';
export type MusicBrainzArtistsCatalogCard = Omit<MusicBrainzCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const MUSICBRAINZ_ARTISTS_TOTAL_RESULTS = 137383;
const EXPECTED_IDS = [
  'b10bbbfc-cf9e-42e0-be17-e2c3e1d2600d',
  '5e685f9e-83bb-423c-acfa-487e34f15ffd',
  '4d5447d7-c61c-4120-ba1b-d7f471d385b9',
];
export function validateMusicBrainzArtistsCatalogCard(v: unknown): MusicBrainzArtistsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('musicbrainz-artists card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('musicbrainz-artists card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as MusicBrainzCatalogDraft;
  const r = verifyMusicBrainzCatalogDraft(draft);
  if (!r.ok) throw new Error(`musicbrainz-artists card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'query=artist:The Beatles&fmt=json&limit=3') {
    throw new Error('musicbrainz-artists query scope mismatch');
  }
  if (draft.totalResults !== MUSICBRAINZ_ARTISTS_TOTAL_RESULTS) {
    throw new Error('musicbrainz-artists totalResults must keep interface-given total');
  }
  if (!draft.totalResultsScope.includes('count')) {
    throw new Error('musicbrainz-artists totalResultsScope must label interface scope');
  }
  const ids = draft.entries.map((e) => e.id);
  if (JSON.stringify(ids) !== JSON.stringify(EXPECTED_IDS)) {
    throw new Error('musicbrainz-artists entry ids incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['aliases', 'isnis', 'area', 'life-span']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`musicbrainz-artists entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('musicbrainz-artists fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { MusicBrainzCatalogDraft };
