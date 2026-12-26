// 意义引擎第四十六门 MLB 球队正式目录卡（CMD254·liudi-real-s1bc-1225）
// 草案证据（fortysixth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=30 为 sportId=1
// (Major League Baseball) 2026 赛季球队清单查询口径，非全部棒球球队/全部历史球队；
// 样本内含 MLB Advanced Media 版权声明，许可未核，商用不假设。
import {
  verifyMlbTeamsCatalogDraft,
  MLB_TEAMS_TOTAL,
  type MlbTeamsCatalogDraft,
} from './mlb-teams-catalog-draft';
export type MlbTeamsCatalogCard = Omit<MlbTeamsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateMlbTeamsCatalogCard(v: unknown): MlbTeamsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('mlb-teams card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('mlb-teams card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as MlbTeamsCatalogDraft;
  const r = verifyMlbTeamsCatalogDraft(draft);
  if (!r.ok) throw new Error(`mlb-teams card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'teams sportId=1') {
    throw new Error('mlb-teams query scope mismatch');
  }
  if (draft.totalResults !== MLB_TEAMS_TOTAL) {
    throw new Error('mlb-teams totalResults must be 30');
  }
  for (const e of draft.entries) {
    if (!Number.isInteger(e.id) || e.id <= 0 || !e.name || !e.abbreviation
      || !e.locationName || !e.leagueName || !e.divisionName
      || !/^\d{4}$/.test(e.firstYearOfPlay) || typeof e.active !== 'boolean') {
      throw new Error('mlb-teams entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('mlb-teams fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { MlbTeamsCatalogDraft };
