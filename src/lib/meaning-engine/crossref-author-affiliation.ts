// 意义引擎第二门 Crossref 作者机构补维核（CMD254·liudi-real-s4v-1225）
// 真抓结论:Crossref 逐 DOI 官方记录无 author/editor 字段(0/3),不拿 publisher 垫作者;
// 作者机构经 OpenAlex 逐 DOI authorships 真抓(6/6 带机构),第三条另经 Cambridge Core 官方页交叉核。
// 补维只补作者机构一维;许可维/送判/闭环分开标,不冒充 pass 闭环。
const SHA_RE = /^[0-9a-f]{64}$/;
export interface CrossrefAuthorEvidence {
  catalogSha256?: unknown; checkedCount?: unknown; authorCount?: unknown;
  affiliationPresentCount?: unknown; crossrefAuthorFieldPresentCount?: unknown;
  authorAffiliation?: unknown;
  entries?: Array<{
    doi?: unknown; crossrefHttpStatus?: unknown; crossrefSha256?: unknown;
    crossrefAuthorFieldPresent?: unknown; openAlexHttpStatus?: unknown; openAlexSha256?: unknown;
    authors?: Array<{ name?: unknown; affiliation?: unknown }>;
  }>;
}
export function validateCrossrefAuthorAffiliation(doc: any, catalogSha256: string, dois: string[]): void {
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) throw new Error('crossref author doc not object');
  if (doc.source !== 'crossref' || doc.kind !== 'crossref-author-affiliation') throw new Error('crossref author doc kind mismatch');
  if (doc.catalogSha256 !== catalogSha256) throw new Error('crossref author catalog sha mismatch');
  if (doc.accepted !== false || doc.price !== null) throw new Error('crossref author accepted/price pinned');
  if (doc.sendJudge !== 'pending') throw new Error('crossref author sendJudge pinned pending');
  if (!Array.isArray(doc.entries) || doc.entries.length !== dois.length) throw new Error('crossref author entries length');
  let authors = 0; let aff = 0; let crField = 0;
  doc.entries.forEach((e: any, i: number) => {
    if (e.doi !== dois[i]) throw new Error('crossref author doi order mismatch');
    if (e.crossrefHttpStatus !== 200 || e.openAlexHttpStatus !== 200) throw new Error('crossref author http not 200');
    if (!SHA_RE.test(String(e.crossrefSha256)) || !SHA_RE.test(String(e.openAlexSha256))) throw new Error('crossref author sha invalid');
    if (typeof e.crossrefAuthorFieldPresent !== 'boolean') throw new Error('crossref author field flag');
    if (e.crossrefAuthorFieldPresent) crField++;
    if (!Array.isArray(e.authors) || e.authors.length === 0) throw new Error('crossref author empty');
    for (const a of e.authors) {
      authors++;
      if (typeof a.name !== 'string' || !a.name.trim()) throw new Error('crossref author name empty');
      if (typeof a.affiliation === 'string' && a.affiliation.trim()) aff++;
    }
  });
  if (doc.checkedCount !== dois.length || doc.authorCount !== authors
    || doc.affiliationPresentCount !== aff || doc.crossrefAuthorFieldPresentCount !== crField) {
    throw new Error('crossref author counts mismatch');
  }
  if (doc.authorAffiliation !== (aff === authors && authors > 0 ? 'done' : 'pending')) {
    throw new Error('crossref author state mismatch');
  }
}
