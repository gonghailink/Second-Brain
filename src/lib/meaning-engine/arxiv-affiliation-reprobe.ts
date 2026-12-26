// arXiv 机构维原源再探（CMD252·liudi-real-s6i-1225）
// 官方 API/abs 无 affiliation；arXiv HTML 全文版 ltx_authors 有机构注。
// 诚实口径：逐人映射齐才 present；论文级机构有、逐人映射不齐（如 2612.39768
// 两机构挂在单个作者节点）标 paper-level，八维作者机构维仍 pending，不垫映射。
export interface AffiliationAuthor { name: string; affiliations: string[]; }
export interface AffiliationEntry {
  id: string; htmlUrl: string; httpStatus: number; bytes: number; sha256: string;
  absHttpStatus: number; absBytes: number; absSha256: string; absHasInstitution: boolean;
  authors: AffiliationAuthor[]; paperAffiliations: string[];
  mappingState: 'per-author-complete' | 'paper-level-only' | 'pending';
}
export interface AffiliationReprobeDoc {
  source: 'arxiv'; door: 'official-html-fulltext'; cmd: 'CMD20261225252';
  fetchedAt: string; entries: AffiliationEntry[];
  totalAuthors: number; perAuthorMapped: number;
  affiliationState: 'pending' | 'present'; missing: string;
  accepted: false; price: null;
}
const clean = (s: string) => s
  .replace(/<[^>]+>/g, ' ')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ')
  .replace(/\s+/g, ' ').trim();
export function parseArxivHtmlAuthors(html: string): AffiliationAuthor[] {
  const block = html.match(/<div class="ltx_authors">([\s\S]*?)<div id="abstract/)?.[1]
    ?? html.match(/<div class="ltx_authors">([\s\S]*?)<\/div>\s*<div/)?.[1] ?? '';
  if (!block) throw new Error('arxiv html authors block missing');
  const creators = block.split(/<span class="ltx_creator ltx_role_author">/).slice(1);
  if (!creators.length) throw new Error('arxiv html creators empty');
  return creators.map((c) => {
    const name = clean(c.match(/<span class="ltx_personname">([\s\S]*?)<\/span>/)?.[1] ?? '')
      .replace(/\s*footnotemark:.*$/, '').replace(/\s+\d+(\s+\d+)*\s*$/, '').trim();
    if (!name) throw new Error('arxiv html author name missing');
    const affiliations = [...c.matchAll(/ltx_role_affiliation">(?:<span class="ltx_contact_name">[\s\S]*?<\/span>)?([\s\S]*?)<\/span>/g)]
      .map((m) => clean(m[1]).replace(/^Affiliation:\s*/, '').replace(/https?:\/\/\S+/g, '').trim())
      .filter(Boolean);
    return { name, affiliations };
  });
}
export function buildAffiliationEntry(
  id: string, html: string,
  meta: { httpStatus: number; bytes: number; sha256: string; absHttpStatus: number; absBytes: number; absSha256: string; absHasInstitution: boolean },
): AffiliationEntry {
  if (!/^\d{4}\.\d{5}$/.test(id)) throw new Error('arxiv id invalid');
  for (const sha of [meta.sha256, meta.absSha256])
    if (!/^[0-9a-f]{64}$/.test(sha)) throw new Error('sha256 invalid');
  if (meta.httpStatus !== 200 || meta.bytes <= 0) throw new Error('html probe not ok');
  const authors = parseArxivHtmlAuthors(html);
  const paperAffiliations = [...new Set(authors.flatMap((a) => a.affiliations))];
  const mappingState = authors.every((a) => a.affiliations.length > 0)
    ? 'per-author-complete' : paperAffiliations.length ? 'paper-level-only' : 'pending';
  return { id, htmlUrl: `https://arxiv.org/html/${id}`, ...meta, authors, paperAffiliations, mappingState };
}
export function buildAffiliationReprobeDoc(entries: AffiliationEntry[], fetchedAt: string): AffiliationReprobeDoc {
  if (!entries.length || Number.isNaN(Date.parse(fetchedAt))) throw new Error('reprobe doc incomplete');
  const totalAuthors = entries.reduce((n, e) => n + e.authors.length, 0);
  const perAuthorMapped = entries.reduce((n, e) => n + e.authors.filter((a) => a.affiliations.length).length, 0);
  const complete = entries.every((e) => e.mappingState === 'per-author-complete');
  return {
    source: 'arxiv', door: 'official-html-fulltext', cmd: 'CMD20261225252', fetchedAt, entries,
    totalAuthors, perAuthorMapped,
    affiliationState: complete ? 'present' : 'pending',
    missing: complete ? '' : '机构待补:HTML全文版有论文级机构,逐人映射未齐(2612.39768两机构挂单节点),不猜映射,八维作者机构维仍pending',
    accepted: false, price: null,
  };
}
