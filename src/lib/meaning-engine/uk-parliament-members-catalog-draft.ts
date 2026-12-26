// 意义引擎第三十七门 UK Parliament Members 议会成员目录草案核（CMD254·liudi-real-s6at-1225）
// 侦察真抓:members-api.parliament.uk 官方(UK Parliament,无 key),Members/Search?Name=Smith&take=3;
// totalResults=53 为 Name=Smith 查询口径,非全部议会成员/全部历史成员。
// 议会成员域,与前三十六门(至 npm 注册表)不同域。
// 只做真样本解析+草案卡校验,许可未核、商用不假设,送判/八维/真读恒 pending。
export interface UkParliamentMemberEntry {
  id: number; nameDisplayAs: string; nameListAs: string;
  party: string; partyAbbreviation: string; house: number;
  membershipFrom: string; membershipStartDate: string;
}
export interface UkParliamentMembersCatalogDraft {
  source: 'uk-parliament-members'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: UkParliamentMemberEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const UK_PARLIAMENT_MEMBERS_ENDPOINT = 'https://members-api.parliament.uk/api/Members/Search?Name=Smith&take=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}T00:00:00$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`uk-parliament-members ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`uk-parliament-members ${w} missing`);
  return v;
}
export function parseUkParliamentMembers(jsonText: string, limit = 3): { total: number; entries: UkParliamentMemberEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('uk-parliament-members json invalid'); }
  const r = rec(root, 'root');
  if (typeof r.totalResults !== 'number' || !Number.isInteger(r.totalResults) || r.totalResults < 0) throw new Error('uk-parliament-members totalResults invalid');
  if (!Array.isArray(r.items) || r.items.length === 0) throw new Error('uk-parliament-members items missing');
  const seen = new Set<number>(); const entries: UkParliamentMemberEntry[] = [];
  for (const raw of r.items) {
    const v = rec(rec(raw, 'items[]').value, 'items[].value');
    if (typeof v.id !== 'number' || !Number.isInteger(v.id) || v.id <= 0) throw new Error('uk-parliament-members id invalid');
    if (seen.has(v.id)) throw new Error(`uk-parliament-members entry duplicate: ${v.id}`);
    seen.add(v.id);
    const party = rec(v.latestParty, 'latestParty');
    const membership = rec(v.latestHouseMembership, 'latestHouseMembership');
    if (membership.house !== 1 && membership.house !== 2) throw new Error('uk-parliament-members house invalid');
    const start = str(membership.membershipStartDate, 'membershipStartDate');
    if (!DATE_RE.test(start)) throw new Error('uk-parliament-members membershipStartDate invalid');
    if (entries.length < limit) entries.push({
      id: v.id, nameDisplayAs: str(v.nameDisplayAs, 'nameDisplayAs'),
      nameListAs: str(v.nameListAs, 'nameListAs'),
      party: str(party.name, 'party.name'), partyAbbreviation: str(party.abbreviation, 'party.abbreviation'),
      house: membership.house, membershipFrom: str(membership.membershipFrom, 'membershipFrom'),
      membershipStartDate: start,
    });
  }
  return { total: r.totalResults, entries };
}
export function verifyUkParliamentMembersCatalogDraft(d: UkParliamentMembersCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'uk-parliament-members') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== UK_PARLIAMENT_MEMBERS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== 53) errors.push('totalResults');
  if (!d.totalResultsScope.includes('Name=Smith')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.nameDisplayAs || !e.party || !e.membershipFrom) errors.push(`identity:${e.id}`);
    if (e.house !== 1 && e.house !== 2) errors.push(`house:${e.id}`);
    if (!DATE_RE.test(e.membershipStartDate)) errors.push(`start:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
