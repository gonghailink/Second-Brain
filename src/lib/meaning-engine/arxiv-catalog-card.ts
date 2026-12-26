// 意义引擎首门 arXiv 目录卡 + 真样本解析（CMD248/250/251）
// 真链:登记目录卡→gw/阿拉丁送判→八维判定→真读回读。本文件只做登记+解析,不冒充送判/判定完成。
export interface ArxivEntry { id: string; title: string; updated: string; absUrl: string; pdfUrl: string | null; }
export interface ArxivCatalogCard {
  source: 'arxiv'; door: 'official-open-api'; endpoint: string; query: string;
  fetchedAt: string; httpStatus: number; bytes: number; sha256: string;
  totalResults: number; sampleCount: number; entries: ArxivEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
}
const unesc = (s: string) => s.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").trim();
export function parseArxivAtom(xml: string): { totalResults: number; entries: ArxivEntry[] } {
  const total = Number(xml.match(/<opensearch:totalResults>(\d+)<\/opensearch:totalResults>/)?.[1] ?? NaN);
  if (!Number.isFinite(total)) throw new Error('arxiv totalResults missing');
  const entries: ArxivEntry[] = [];
  for (const block of xml.match(/<entry>[\s\S]*?<\/entry>/g) ?? []) {
    const idUrl = unesc(block.match(/<id>([^<]+)<\/id>/)?.[1] ?? '');
    const id = idUrl.replace(/^https?:\/\/arxiv\.org\/abs\//,'');
    const title = unesc(block.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '').replace(/\s+/g,' ');
    const updated = unesc(block.match(/<updated>([^<]+)<\/updated>/)?.[1] ?? '');
    const pdf = block.match(/<link href="([^"]+)" rel="related" type="application\/pdf"/)?.[1] ?? null;
    if (!id || !title || !updated) throw new Error('arxiv entry incomplete');
    entries.push({ id, title, updated, absUrl: `https://arxiv.org/abs/${id}`, pdfUrl: pdf });
  }
  if (entries.length === 0) throw new Error('arxiv entries empty');
  return { totalResults: total, entries };
}
export function buildArxivCatalogCard(xml: string, meta: { fetchedAt: string; httpStatus: number; bytes: number; sha256: string }): ArxivCatalogCard {
  if (meta.httpStatus !== 200) throw new Error('arxiv http not 200');
  if (meta.bytes !== new TextEncoder().encode(xml).length && meta.bytes <= 0) throw new Error('arxiv bytes invalid');
  if (!/^[0-9a-f]{64}$/.test(meta.sha256)) throw new Error('arxiv sha256 invalid');
  const { totalResults, entries } = parseArxivAtom(xml);
  return {
    source: 'arxiv', door: 'official-open-api',
    endpoint: 'https://export.arxiv.org/api/query', query: 'search_query=cat:cs.AI&start=0&max_results=3',
    fetchedAt: meta.fetchedAt, httpStatus: meta.httpStatus, bytes: meta.bytes, sha256: meta.sha256,
    totalResults, sampleCount: entries.length, entries,
    route: 'gw_bus', sendJudge: 'pending', baweiVerdict: 'pending', trueReadback: 'pending',
    accepted: false, price: null,
  };
}
