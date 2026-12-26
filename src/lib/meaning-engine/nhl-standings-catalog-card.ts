// 意义引擎第一百三十五门 NHL 官方积分榜正式目录卡（CMD254·liudi-real-s3j4-1225）
// 草案证据（hundredthirtyfive-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变。接口未给总数 totalResults=null 诚实不垫数（standings/now
// 口径，样本前三队 EDM/CAR/MIN 非全部球队明细）；样本只收队名/分区/战绩积分
// 进失球，不收 logo/place/home/road/l10/streak 明细；许可 unchecked、商用不假设。
import {
  verifyNhlStandingsCatalogDraft,
  type NhlStandingsCatalogDraft,
} from './nhl-standings-catalog-draft';
export type NhlStandingsCatalogCard = Omit<NhlStandingsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_ABBREVS = ['EDM', 'CAR', 'MIN'];
export function validateNhlStandingsCatalogCard(v: unknown): NhlStandingsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('nhl-standings card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('nhl-standings card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as NhlStandingsCatalogDraft;
  const r = verifyNhlStandingsCatalogDraft(draft);
  if (!r.ok) throw new Error(`nhl-standings card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'standings/now') {
    throw new Error('nhl-standings query scope mismatch');
  }
  if (draft.totalResults !== null) {
    throw new Error('nhl-standings totalResults must stay null, no total given');
  }
  const abbrevs = draft.entries.map((e) => e.teamAbbrev);
  if (JSON.stringify(abbrevs) !== JSON.stringify(EXPECTED_ABBREVS)) {
    throw new Error('nhl-standings entry teamAbbrevs incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['teamLogo', 'placeName', 'homeWins', 'roadWins', 'l10Wins', 'streakCode']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`nhl-standings entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('nhl-standings fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { NhlStandingsCatalogDraft };
