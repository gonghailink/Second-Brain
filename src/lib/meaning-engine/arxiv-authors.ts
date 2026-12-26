// arXiv 作者机构补维（CMD251 八维·作者机构维）
// 真样本 XML 有 author/name,无 arxiv:affiliation;id_list 复抓亦无机构→机构 pending 不垫数。
export interface ArxivAuthor { name: string; affiliation: string | null; }
export interface ArxivAuthorsEntry { id: string; authors: ArxivAuthor[]; authorCount: number; affiliationState: 'pending' | 'present'; }
export interface ArxivAuthorsDoc {
  source: 'arxiv'; door: 'official-open-api'; cmd: 'CMD20261225251';
  sampleSha256: string; idListSha256: string | null; idListHttpStatus: number | null;
  entries: ArxivAuthorsEntry[]; totalAuthors: number;
  authorState: 'present'; affiliationState: 'pending' | 'present';
  missing: string; accepted: false; price: null;
}
const unesc = (s: string) => s.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").trim();
export function parseArxivAuthors(xml: string): ArxivAuthorsEntry[] {
  const out: ArxivAuthorsEntry[] = [];
  for (const block of xml.match(/<entry>[\s\S]*?<\/entry>/g) ?? []) {
    const id = unesc(block.match(/<id>([^<]+)<\/id>/)?.[1] ?? '').replace(/^https?:\/\/arxiv\.org\/abs\//,'');
    const authors: ArxivAuthor[] = [];
    for (const a of block.match(/<author>[\s\S]*?<\/author>/g) ?? []) {
      const name = unesc(a.match(/<name>([^<]+)<\/name>/)?.[1] ?? '');
      const aff = a.match(/<arxiv:affiliation[^>]*>([^<]+)<\/arxiv:affiliation>/)?.[1];
      if (!name) throw new Error('arxiv author name missing');
      authors.push({ name, affiliation: aff ? unesc(aff) : null });
    }
    if (!id || authors.length === 0) throw new Error('arxiv authors entry incomplete');
    out.push({ id, authors, authorCount: authors.length,
      affiliationState: authors.every(x => x.affiliation) ? 'present' : 'pending' });
  }
  if (out.length === 0) throw new Error('arxiv authors empty');
  return out;
}
export function buildArxivAuthorsDoc(xml: string, meta: { sampleSha256: string; idListSha256?: string | null; idListHttpStatus?: number | null }): ArxivAuthorsDoc {
  if (!/^[0-9a-f]{64}$/.test(meta.sampleSha256)) throw new Error('sample sha256 invalid');
  const entries = parseArxivAuthors(xml);
  const affPresent = entries.every(e => e.affiliationState === 'present');
  return {
    source: 'arxiv', door: 'official-open-api', cmd: 'CMD20261225251',
    sampleSha256: meta.sampleSha256,
    idListSha256: meta.idListSha256 ?? null, idListHttpStatus: meta.idListHttpStatus ?? null,
    entries, totalAuthors: entries.reduce((n, e) => n + e.authorCount, 0),
    authorState: 'present', affiliationState: affPresent ? 'present' : 'pending',
    missing: affPresent ? '' : '机构待补:官方API样本与id_list复抓均无arxiv:affiliation,待回原文核,不垫数',
    accepted: false, price: null,
  };
}
