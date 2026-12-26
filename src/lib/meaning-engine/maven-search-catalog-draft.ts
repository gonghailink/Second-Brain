// 意义引擎第一百零六门 Maven Central 包检索目录草案核
// (CMD254·liudi-real-s6g5-1225)
// 侦察真抓:Maven Central search solrsearch API(无 key),
// q=weather&rows=3&wt=json;numFound 126 为查询口径,样本为第一页三条,
// 非全部包明细。Java 包注册表检索域,与 npm/crates.io/Packagist/
// NuGet/Docker Hub 注册表、Mozilla 扩展不同域。样本只收
// id/groupId/artifactId/latestVersion/packaging/versionCount/repositoryId,
// 不收 text/ec/timestamp;许可未核、商用不假设,送判/八维/真读恒
// pending,不绕、不取钥匙。
// 候选留痕:RubyGems search 探针 HTTP200 未选、Homebrew formulae
// 探针 HTTP200 未选,均未绕;q=climate 探针 numFound=2 样本不足三条未选。
export interface MavenSearchEntry {
  id: string; groupId: string; artifactId: string; latestVersion: string;
  packaging: string; versionCount: number; repositoryId: string;
}
export interface MavenSearchCatalogDraft {
  source: 'maven-search'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: MavenSearchEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const MAVEN_SEARCH_ENDPOINT = 'https://search.maven.org/solrsearch/select?q=weather&rows=3&wt=json';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`maven-search ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseMavenSearch(jsonText: string, limit = 3): { total: number; entries: MavenSearchEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('maven-search json invalid'); }
  const r = rec(rec(root, 'root').response, 'response');
  if (!Number.isInteger(r.numFound) || (r.numFound as number) <= 0) throw new Error('maven-search numFound invalid');
  if (!Array.isArray(r.docs) || r.docs.length === 0) throw new Error('maven-search docs missing');
  const entries: MavenSearchEntry[] = [];
  for (const raw of r.docs) {
    const s = rec(raw, 'doc');
    for (const k of ['id', 'g', 'a', 'latestVersion', 'p', 'repositoryId'] as const) {
      if (typeof s[k] !== 'string' || (s[k] as string).length === 0) throw new Error(`maven-search ${k} invalid`);
    }
    if (s.id !== `${s.g}:${s.a}`) throw new Error('maven-search id mismatch');
    if (!Number.isInteger(s.versionCount) || (s.versionCount as number) <= 0) throw new Error('maven-search versionCount invalid');
    if (entries.length < limit) entries.push({
      id: s.id as string, groupId: s.g as string, artifactId: s.a as string,
      latestVersion: s.latestVersion as string, packaging: s.p as string,
      versionCount: s.versionCount as number, repositoryId: s.repositoryId as string,
    });
  }
  return { total: r.numFound as number, entries };
}
export function verifyMavenSearchCatalogDraft(d: MavenSearchCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'maven-search') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== MAVEN_SEARCH_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('Maven Central package search')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (e.id !== `${e.groupId}:${e.artifactId}`) errors.push(`id:${e.id}`);
    if (!e.latestVersion) errors.push(`latestVersion:${e.id}`);
    if (!e.packaging) errors.push(`packaging:${e.id}`);
    if (!Number.isInteger(e.versionCount) || e.versionCount <= 0) errors.push(`versionCount:${e.id}`);
    if (!e.repositoryId) errors.push(`repositoryId:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
