// 意义引擎第一百零二门 OpenLigaDB 足球联赛清单正式目录卡（CMD254·liudi-real-s6g2-1225）
// 草案证据（hundredsecond-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=853 为返回
// 数组长度、可用联赛清单口径，样本为清单前三条，非全部联赛明细；样本
// 只收 leagueId/leagueName/leagueShortcut/leagueSeason/sportName；
// 许可未核、商用不假设。
import {
  verifyOpenligadbLeaguesCatalogDraft,
  type OpenligadbLeaguesCatalogDraft,
} from './openligadb-leagues-catalog-draft';
export type OpenligadbLeaguesCatalogCard = Omit<OpenligadbLeaguesCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateOpenligadbLeaguesCatalogCard(v: unknown): OpenligadbLeaguesCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('openligadb-leagues card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('openligadb-leagues card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as OpenligadbLeaguesCatalogDraft;
  const r = verifyOpenligadbLeaguesCatalogDraft(draft);
  if (!r.ok) throw new Error(`openligadb-leagues card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'getavailableleagues') {
    throw new Error('openligadb-leagues query scope mismatch');
  }
  if (draft.totalResults !== 853) {
    throw new Error('openligadb-leagues totalResults must be 853 (returned array length, available leagues list scope, not shrunk)');
  }
  for (const e of draft.entries) {
    if (!Number.isInteger(e.leagueId) || e.leagueId <= 0 || !e.leagueName
      || !e.leagueShortcut || !/^\d{4}$/.test(e.leagueSeason) || !e.sportName) {
      throw new Error('openligadb-leagues entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('openligadb-leagues fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { OpenligadbLeaguesCatalogDraft };
