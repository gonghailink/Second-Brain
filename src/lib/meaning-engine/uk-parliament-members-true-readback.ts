// UK Parliament Members 真读回读校验（CMD254·liudi-real-s6av-1225）
// 逐成员官方 members-api.parliament.uk/api/Members/{id} 真抓
// 3/3 HTTP200，id/nameDisplayAs/nameListAs/party/partyAbbreviation/
// house/membershipFrom/membershipStartDate 与目录卡全字段 match 3/3。
import type { UkParliamentMembersCatalogCard } from './uk-parliament-members-catalog-card';
export interface UkParliamentMembersReadbackEntry { id: number; nameDisplayAs: string; nameListAs: string; party: string; partyAbbreviation: string; house: number; membershipFrom: string; membershipStartDate: string; httpStatus: number; bytes: number; sha256: string; match: boolean; }
export interface UkParliamentMembersTrueReadback { source: 'uk-parliament-members'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: UkParliamentMembersReadbackEntry[]; accepted: false; price: null; }
export function validateUkParliamentMembersTrueReadback(card: UkParliamentMembersCatalogCard, rb: any): UkParliamentMembersTrueReadback {
  if (!rb || rb.source !== 'uk-parliament-members' || rb.trueReadback !== 'done') throw new Error('uk-parliament readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('uk-parliament readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('uk-parliament readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.nameDisplayAs !== c.nameDisplayAs || e.nameListAs !== c.nameListAs || e.party !== c.party || e.partyAbbreviation !== c.partyAbbreviation || e.house !== c.house || e.membershipFrom !== c.membershipFrom || e.membershipStartDate !== c.membershipStartDate || e.match !== true || e.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(e.sha256)) throw new Error(`uk-parliament readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('uk-parliament readback accepted/price');
  return rb as UkParliamentMembersTrueReadback;
}
