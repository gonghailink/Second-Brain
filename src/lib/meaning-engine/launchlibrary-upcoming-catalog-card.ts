// 意义引擎第一百四十九门 Launch Library 2 即将发射正式目录卡
// (CMD254·liudi-real-s1m5-1225)
// 草案证据（hundredfortynine-door-catalog-draft-20261225.json）原样
// 升级 status，三 pending 不变。接口明示 count=470，
// totalResults=470 明标 upcoming 发射目录口径，样本前三条
// 非全部发射明细；样本只收 id/name/net/lspName/location/status，
// 不收 image/url/mission 明细；许可 unchecked、商用不假设。
import {
  verifyLaunchLibraryCatalogDraft,
  type LaunchLibraryCatalogDraft,
} from './launchlibrary-upcoming-catalog-draft';
export type LaunchLibraryCatalogCard = Omit<LaunchLibraryCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_IDS = [
  '113d7d42-1e9d-4431-87a7-ccdf61580f4e',
  '517a5db1-26e7-499c-9b1b-67a81d88e7bd',
  '3cdb9dee-b5cb-406c-bbd1-06a219930fb7',
];
export function validateLaunchLibraryCatalogCard(v: unknown): LaunchLibraryCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('launchlibrary card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('launchlibrary card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as LaunchLibraryCatalogDraft;
  const r = verifyLaunchLibraryCatalogDraft(draft);
  if (!r.ok) throw new Error(`launchlibrary card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'limit=3&mode=list') throw new Error('launchlibrary query scope mismatch');
  if (draft.totalResults !== 470 || !draft.totalResultsScope.includes('upcoming')) {
    throw new Error('launchlibrary totalResults must stay 470 upcoming scope');
  }
  const ids = draft.entries.map((e) => e.id);
  if (JSON.stringify(ids) !== JSON.stringify(EXPECTED_IDS)) {
    throw new Error('launchlibrary entry ids incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['image', 'url', 'mission']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`launchlibrary entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('launchlibrary fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { LaunchLibraryCatalogDraft };
