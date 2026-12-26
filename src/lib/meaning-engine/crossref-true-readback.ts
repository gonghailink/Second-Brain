// 意义引擎第二门 Crossref 真读回读核（CMD252·liudi-real-s2e-1225）
// 真链:登记目录卡→gw/阿拉丁送判→八维判定→真读回读。本文件只做逐 DOI 真读回读解析+对账,
// 不冒充送判已送达/八维已判定/真链已闭环。作者/机构官方单篇接口未给→pending,不垫数。
export interface CrossrefWorkReadback {
  doi: string; url: string; title: string; type: string; publisher: string;
  published: number[]; licenseUrl: string | null; containerTitle: string | null;
  page: string | null; isbn: string[];
}
export interface CrossrefReadbackEntry extends CrossrefWorkReadback {
  catalogTitle: string; titleMatch: boolean; publishedMatch: boolean;
  httpStatus: number; bytes: number; sha256: string; fetchedAt: string;
  authors: 'pending'; affiliation: 'pending';
}
export interface CrossrefTrueReadback {
  source: 'crossref'; kind: 'crossref-true-readback'; cmd: 'CMD20261225252';
  catalogSha256: string; readbackAt: string; method: 'crossref-works-doi-true-fetch';
  entries: CrossrefReadbackEntry[]; checkedCount: number; titleMatchCount: number;
  trueReadback: 'done' | 'pending'; sendJudge: 'pending'; baweiVerdict: 'pending';
  accepted: false; price: null;
}
const DOI_RE = /^10\.\d{4,9}\/\S+$/;
const SHA256_RE = /^[0-9a-f]{64}$/;
const norm = (s: string) => s.replace(/\s+/g, ' ').trim();
function asRecord(v: unknown, what: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`crossref readback ${what} not object`);
  return v as Record<string, unknown>;
}
function asString(v: unknown, what: string): string {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`crossref readback ${what} missing`);
  return v.trim();
}
// 解析 Crossref /works/{doi} 真抓 JSON,DOI 必须与期望逐字对版。
export function parseCrossrefWork(jsonText: string, expectedDoi: string): CrossrefWorkReadback {
  if (!DOI_RE.test(expectedDoi)) throw new Error(`crossref readback DOI invalid: ${expectedDoi}`);
  let root: Record<string, unknown>;
  try { root = asRecord(JSON.parse(jsonText), 'root'); } catch { throw new Error('crossref readback json invalid'); }
  if (root.status !== 'ok') throw new Error('crossref readback status not ok');
  const m = asRecord(root.message, 'message');
  const doi = asString(m.DOI, 'DOI');
  if (doi !== expectedDoi) throw new Error(`crossref readback DOI mismatch: ${doi} != ${expectedDoi}`);
  const titles = m.title;
  if (!Array.isArray(titles) || titles.length === 0) throw new Error('crossref readback title missing');
  const publishedRaw = asRecord(m.published ?? m.issued, 'published');
  const dateParts = publishedRaw['date-parts'];
  if (!Array.isArray(dateParts) || !Array.isArray(dateParts[0]) || dateParts[0].length === 0) {
    throw new Error('crossref readback published missing');
  }
  const published = dateParts[0].map((n) => {
    if (typeof n !== 'number' || !Number.isInteger(n)) throw new Error('crossref readback published not integers');
    return n;
  });
  const licenses = Array.isArray(m.license) ? m.license : [];
  const firstLicense = licenses.length > 0 ? asRecord(licenses[0], 'license') : null;
  const licenseUrl = firstLicense && typeof firstLicense.URL === 'string' && firstLicense.URL.trim() !== ''
    ? firstLicense.URL.trim() : null;
  const container = Array.isArray(m['container-title']) && m['container-title'].length > 0
    ? asString(m['container-title'][0], 'container-title') : null;
  return {
    doi, url: asString(m.URL, 'URL'), title: asString(titles[0], 'title'),
    type: asString(m.type, 'type'), publisher: asString(m.publisher, 'publisher'),
    published, licenseUrl, containerTitle: container,
    page: typeof m.page === 'string' && m.page.trim() !== '' ? m.page.trim() : null,
    isbn: Array.isArray(m.ISBN) ? m.ISBN.filter((x): x is string => typeof x === 'string') : [],
  };
}
export interface CrossrefFetchEvidence { httpStatus: number; bytes: number; sha256: string; fetchedAt: string }
// 目录卡条目 × 真读结果对账:标题+出版日期逐项对版,抓取证据 sha/bytes/http 钉死。
export function buildCrossrefTrueReadback(
  catalog: { sha256: string; entries: { doi: string; title: string; published: number[] }[] },
  readbacks: CrossrefWorkReadback[],
  evidence: Record<string, CrossrefFetchEvidence>,
  readbackAt: string,
): CrossrefTrueReadback {
  if (!SHA256_RE.test(catalog.sha256)) throw new Error('crossref catalog sha256 invalid');
  const byDoi = new Map(readbacks.map((r) => [r.doi, r]));
  const entries: CrossrefReadbackEntry[] = catalog.entries.map((e) => {
    const r = byDoi.get(e.doi);
    if (!r) throw new Error(`crossref readback missing entry: ${e.doi}`);
    const ev = evidence[e.doi];
    if (!ev) throw new Error(`crossref readback evidence missing: ${e.doi}`);
    if (ev.httpStatus !== 200) throw new Error(`crossref readback http not 200: ${e.doi}`);
    if (!Number.isInteger(ev.bytes) || ev.bytes <= 0) throw new Error(`crossref readback bytes invalid: ${e.doi}`);
    if (!SHA256_RE.test(ev.sha256)) throw new Error(`crossref readback sha256 invalid: ${e.doi}`);
    if (!ev.fetchedAt) throw new Error(`crossref readback fetchedAt missing: ${e.doi}`);
    return {
      ...r, catalogTitle: e.title,
      titleMatch: norm(r.title) === norm(e.title),
      publishedMatch: JSON.stringify(r.published) === JSON.stringify(e.published),
      httpStatus: ev.httpStatus, bytes: ev.bytes, sha256: ev.sha256, fetchedAt: ev.fetchedAt,
      authors: 'pending', affiliation: 'pending',
    };
  });
  const titleMatchCount = entries.filter((e) => e.titleMatch && e.publishedMatch).length;
  return {
    source: 'crossref', kind: 'crossref-true-readback', cmd: 'CMD20261225252',
    catalogSha256: catalog.sha256, readbackAt, method: 'crossref-works-doi-true-fetch',
    entries, checkedCount: entries.length, titleMatchCount,
    trueReadback: titleMatchCount === entries.length && entries.length > 0 ? 'done' : 'pending',
    sendJudge: 'pending', baweiVerdict: 'pending', accepted: false, price: null,
  };
}
