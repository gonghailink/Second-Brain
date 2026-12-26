// arXiv 2612.39768 机构逐人核（CMD252·liudi-real-s6j-1225）
// HTML 全文版两机构挂单节点（paper-level-only）；回一手源码 main.tex
// \author 上标 + PDF 首页交叉核：1=UC Berkeley，2=University of Chicago。
// 诚实口径：只认源码上标映射，未知标记/缺机构表一律抛错，不猜。
export interface SourceAuthor {
  name: string; markers: string[]; affiliations: string[]; equalAdvising: boolean;
}
export interface AffiliationSourceDoc {
  source: 'arxiv'; id: '2612.39768v1'; cmd: 'CMD20261225252'; fetchedAt: string;
  pdf: { url: string; httpStatus: number; bytes: number; sha256: string; firstPageCrossCheck: boolean };
  eprintSource: { url: string; httpStatus: number; bytes: number; sha256: string; mainTexBytes: number; mainTexSha256: string };
  affiliationTable: Record<string, string>;
  authors: SourceAuthor[]; authorCount: number; perAuthorMapped: number;
  mappingState: 'per-author-complete'; equalAdvising: string[];
  note: string; accepted: false; price: null;
}
export function parseTexAuthorAffiliations(tex: string): { affiliationTable: Record<string, string>; authors: SourceAuthor[] } {
  const block = tex.match(/\\author\{([\s\S]*?)\\thanks/)?.[1];
  if (!block) throw new Error('tex author block missing');
  const table: Record<string, string> = {};
  for (const m of block.matchAll(/\$\^\{(\d+)\}\$\s*([^$\\]+?)(?=\\qquad|\\\\|\})/g)) {
    const name = m[2].trim();
    if (name) table[m[1]] = name;
  }
  if (!Object.keys(table).length) throw new Error('tex affiliation table missing');
  const authorPart = block.split(/\\\\\[4pt\]/)[0].replace(/\\quad/g, ' ');
  const authors: SourceAuthor[] = [];
  for (const m of authorPart.matchAll(/([A-Za-z][A-Za-z.\- ]*?)\$\^\{([^}]+)\}\$/g)) {
    const name = m[1].replace(/\\quad/g, ' ').trim();
    const markers = m[2].split(',').map((s) => s.trim()).filter(Boolean);
    const numeric = markers.filter((x) => /^\d+$/.test(x));
    if (!name || !numeric.length) throw new Error(`tex author marker invalid: ${name}`);
    const affiliations = numeric.map((n) => {
      if (!table[n]) throw new Error(`tex affiliation marker unknown: ${n}`);
      return table[n];
    });
    authors.push({ name, markers, affiliations, equalAdvising: markers.includes('\\dagger') });
  }
  if (!authors.length) throw new Error('tex authors empty');
  return { affiliationTable: table, authors };
}
export function pdfFirstPageCrossCheck(pdfText: string, authors: SourceAuthor[]): boolean {
  const flat = pdfText.replace(/\s+/g, ' ');
  return authors.every((a) => flat.includes(a.name))
    && [...new Set(authors.flatMap((a) => a.affiliations))].every((x) => flat.includes(x));
}
export function buildAffiliationSourceDoc(
  tex: string, pdfText: string,
  meta: Omit<AffiliationSourceDoc, 'source' | 'id' | 'cmd' | 'affiliationTable' | 'authors' | 'authorCount' | 'perAuthorMapped' | 'mappingState' | 'equalAdvising' | 'accepted' | 'price'>,
): AffiliationSourceDoc {
  for (const sha of [meta.pdf.sha256, meta.eprintSource.sha256, meta.eprintSource.mainTexSha256])
    if (!/^[0-9a-f]{64}$/.test(sha)) throw new Error('sha256 invalid');
  if (meta.pdf.httpStatus !== 200 || meta.eprintSource.httpStatus !== 200) throw new Error('probe not ok');
  const { affiliationTable, authors } = parseTexAuthorAffiliations(tex);
  if (!pdfFirstPageCrossCheck(pdfText, authors)) throw new Error('pdf first page cross-check failed');
  return {
    source: 'arxiv', id: '2612.39768v1', cmd: 'CMD20261225252', ...meta,
    pdf: { ...meta.pdf, firstPageCrossCheck: true },
    affiliationTable, authors, authorCount: authors.length,
    perAuthorMapped: authors.filter((a) => a.affiliations.length).length,
    mappingState: 'per-author-complete',
    equalAdvising: authors.filter((a) => a.equalAdvising).map((a) => a.name),
    accepted: false, price: null,
  };
}
