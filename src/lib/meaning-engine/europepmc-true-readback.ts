// 意义引擎第三门 EuropePMC 真读回读核（CMD252·liudi-real-s1d-1225）
// 真链:登记目录卡→gw/阿拉丁送判→八维判定→真读回读。本文件只做真读回读解析+对账,
// 不冒充送判已送达/八维已判定/真链已闭环。对不上诚实标 pending,不造数。
export interface EuropePmcReadbackEntry {
  id: string; source: string | null; pmid: string | null; doi: string | null;
  url: string; title: string; catalogTitle: string; titleMatch: boolean;
  doiMatch: boolean; authorString: string | null; authorMatch: boolean;
  journal: string | null; pubYear: string | null; isOpenAccess: string | null;
  affiliation: 'pending'; licence: 'pending';
  readbackHttpStatus: number; readbackBytes: number; readbackSha256: string; hitCount: number;
}
export interface EuropePmcTrueReadback {
  source: 'europepmc'; kind: 'europepmc-true-readback'; cmd: 'CMD20261225252';
  catalogSha256: string; readbackAt: string; method: 'ext-id-api-true-fetch';
  entries: EuropePmcReadbackEntry[]; checkedCount: number; titleMatchCount: number;
  trueReadback: 'done' | 'pending'; sendJudge: 'pending'; baweiVerdict: 'pending';
  accepted: false; price: null;
}
const norm = (s: string) => s.replace(/\s+/g, ' ').trim();
// 解析 EuropePMC EXT_ID 真抓响应:hitCount 必须为1且 id 对版,否则抛错不造数。
export function parseEuropePmcExtIdResponse(json: unknown, expectId: string) {
  const d = json as { hitCount?: unknown; resultList?: { result?: Record<string, unknown>[] } };
  if (d?.hitCount !== 1) throw new Error(`europepmc hitCount!=1: ${expectId}`);
  const r = d.resultList?.result?.[0];
  if (!r || r.id !== expectId) throw new Error(`europepmc id mismatch: ${expectId}`);
  if (typeof r.title !== 'string' || !norm(r.title)) throw new Error(`europepmc title missing: ${expectId}`);
  return r;
}
export function buildEuropePmcTrueReadback(
  catalog: { sha256: string; entries: { id: string; title: string; doi: string; authorString: string; url: string; journal: string }[] },
  fetched: { id: string; httpStatus: number; bytes: number; sha256: string; json: unknown }[],
  readbackAt: string,
): EuropePmcTrueReadback {
  if (!/^[0-9a-f]{64}$/.test(catalog.sha256)) throw new Error('catalog sha256 invalid');
  const byId = new Map(fetched.map((f) => [f.id, f]));
  const entries: EuropePmcReadbackEntry[] = catalog.entries.map((e) => {
    const f = byId.get(e.id);
    if (!f) throw new Error(`readback missing entry: ${e.id}`);
    if (f.httpStatus !== 200) throw new Error(`readback http!=200: ${e.id}`);
    if (!/^[0-9a-f]{64}$/.test(f.sha256) || f.bytes <= 0) throw new Error(`readback evidence invalid: ${e.id}`);
    const r = parseEuropePmcExtIdResponse(f.json, e.id);
    const title = norm(r.title as string);
    return {
      id: e.id, source: (r.source as string) ?? null, pmid: (r.pmid as string) ?? null,
      doi: (r.doi as string) ?? null, url: e.url, title, catalogTitle: e.title,
      titleMatch: title === norm(e.title), doiMatch: r.doi === e.doi,
      authorString: (r.authorString as string) ?? null, authorMatch: r.authorString === e.authorString,
      journal: ((r.journalInfo as { journal?: { title?: string } })?.journal?.title) ?? e.journal,
      pubYear: (r.pubYear as string) ?? null, isOpenAccess: (r.isOpenAccess as string) ?? null,
      affiliation: 'pending', licence: 'pending',
      readbackHttpStatus: f.httpStatus, readbackBytes: f.bytes, readbackSha256: f.sha256, hitCount: 1,
    };
  });
  const titleMatchCount = entries.filter((e) => e.titleMatch).length;
  const done = entries.length > 0 && entries.every((e) => e.titleMatch && e.doiMatch);
  return {
    source: 'europepmc', kind: 'europepmc-true-readback', cmd: 'CMD20261225252',
    catalogSha256: catalog.sha256, readbackAt, method: 'ext-id-api-true-fetch',
    entries, checkedCount: entries.length, titleMatchCount,
    trueReadback: done ? 'done' : 'pending',
    sendJudge: 'pending', baweiVerdict: 'pending', accepted: false, price: null,
  };
}
export function validateEuropePmcTrueReadback(doc: EuropePmcTrueReadback): boolean {
  if (doc.source !== 'europepmc' || doc.kind !== 'europepmc-true-readback') return false;
  if (doc.sendJudge !== 'pending' || doc.baweiVerdict !== 'pending') return false;
  if (doc.accepted !== false || doc.price !== null) return false;
  if (doc.checkedCount !== doc.entries.length || doc.entries.length === 0) return false;
  if (doc.titleMatchCount !== doc.entries.filter((e) => e.titleMatch).length) return false;
  const done = doc.entries.every((e) => e.titleMatch && e.doiMatch && e.hitCount === 1 && e.readbackHttpStatus === 200);
  return doc.trueReadback === (done ? 'done' : 'pending');
}
