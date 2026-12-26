// 意义引擎第三十七门 UK Parliament Members 正式目录卡（CMD254·liudi-real-s6au-1225）
// 草案证据（thirtyseventh-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=53 为
// Name=Smith 查询口径，非全部议会成员/全部历史成员；许可未核，商用不假设。
import {
  verifyUkParliamentMembersCatalogDraft,
  type UkParliamentMembersCatalogDraft,
} from './uk-parliament-members-catalog-draft';
export type UkParliamentMembersCatalogCard = Omit<UkParliamentMembersCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateUkParliamentMembersCatalogCard(v: unknown): UkParliamentMembersCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('uk-parliament-members card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('uk-parliament-members card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as UkParliamentMembersCatalogDraft;
  const r = verifyUkParliamentMembersCatalogDraft(draft);
  if (!r.ok) throw new Error(`uk-parliament-members card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'Members/Search Name=Smith take=3') {
    throw new Error('uk-parliament-members query scope mismatch');
  }
  for (const e of draft.entries) {
    if (!e.id || !e.nameDisplayAs || !e.party || !e.membershipFrom) {
      throw new Error('uk-parliament-members entry identity incomplete');
    }
  }
  if (draft.totalResults < draft.sampleCount) {
    throw new Error('uk-parliament-members totalResults shrunk below sample');
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('uk-parliament-members fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { UkParliamentMembersCatalogDraft };
