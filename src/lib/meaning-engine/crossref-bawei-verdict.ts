// 意义引擎第二门 Crossref 八维更新（CMD252·liudi-real-s2f-1225，真读 done 后）
// 初判 5pass/3pending（作者机构/许可/真读）；真读回读证据对版→真读 pass，余 2 pending 不垫数。
// 真读 pass=逐 DOI 官方真抓标题+出版对版，不等于 gw 送判已送达（sendJudge 分开标 pending）。
import { judgeCrossrefBaweiInitial, type CrossrefBaweiDim, type CrossrefDimState } from './crossref-send-judge-pack';
import { validateCrossrefAuthorAffiliation, type CrossrefAuthorEvidence } from './crossref-author-affiliation';
import { validateCrossrefLicenseDoc } from './crossref-license-check';
import type { CrossrefCatalogCard } from './crossref-catalog-card';

export interface CrossrefBaweiVerdict {
  source: 'crossref'; cmd: 'CMD20261225252'; catalogSha256: string;
  dims: CrossrefBaweiDim[]; verdict: CrossrefDimState;
  pendingDims: string[]; failedDims: string[]; passCount: number;
  sendJudge: 'pending'; trueReadback: 'done' | 'pending'; commercialAll: boolean;
  titleMatchCount: number | null; accepted: false; price: null;
}
export interface CrossrefReadbackEvidence {
  catalogSha256?: unknown; trueReadback?: unknown; checkedCount?: unknown; titleMatchCount?: unknown;
  entries?: Array<{ doi?: unknown; titleMatch?: unknown; publishedMatch?: unknown; httpStatus?: unknown; sha256?: unknown; authors?: unknown; affiliation?: unknown }>;
}

export function judgeCrossrefBawei(card: CrossrefCatalogCard, rb?: CrossrefReadbackEvidence, authorEv?: CrossrefAuthorEvidence, licenseEv?: any): CrossrefBaweiVerdict {
  const initial = judgeCrossrefBaweiInitial(card);
  const dois = card.entries.map(e => e.doi);
  const idsMatch = !!rb && Array.isArray(rb.entries) && rb.entries.length === dois.length
    && rb.entries.every((x, i) => String(x.doi) === dois[i]);
  const titleMatch = idsMatch ? (rb!.entries ?? []).filter(e => e.titleMatch === true && e.publishedMatch === true).length : null;
  const evidenceOk = idsMatch && (rb!.entries ?? []).every(e => e.httpStatus === 200
    && typeof e.sha256 === 'string' && /^[0-9a-f]{64}$/.test(e.sha256));
  const readbackDim: CrossrefBaweiDim = !rb
    ? initial.dims.find(d => d.dim === '真读')!
    : (rb.catalogSha256 !== card.sha256 || titleMatch === null || !evidenceOk)
      ? { dim: '真读', state: 'fail', evidence: `readback catalogSha=${String(rb.catalogSha256)} titleMatch=${String(titleMatch)} evidenceOk=${evidenceOk}`, missing: null }
      : (rb.trueReadback === 'done' && rb.checkedCount === dois.length && titleMatch === dois.length && rb.titleMatchCount === titleMatch)
        ? { dim: '真读', state: 'pass', evidence: `逐DOI官方真抓 checked=${String(rb.checkedCount)} title+publishedMatch=${titleMatch}/${dois.length} sendJudge=pending(gw未送达分开标)`, missing: null }
        : { dim: '真读', state: 'pending', evidence: `readback trueReadback=${String(rb.trueReadback)} checked=${String(rb.checkedCount)} titleMatch=${String(titleMatch)}`, missing: '待补:真读回读未齐' };
  // 作者机构可选补维(CMD254 s4v):无证据恒 pending 不回归;有证据先过校验,假证据抛错不垫数
  let authorDim = initial.dims.find(d => d.dim === '作者机构')!;
  if (authorEv !== undefined) {
    validateCrossrefAuthorAffiliation(authorEv, card.sha256, dois);
    authorDim = authorEv.authorAffiliation === 'done'
      ? { dim: '作者机构', state: 'pass', evidence: `Crossref逐DOI无author字段(${String(authorEv.crossrefAuthorFieldPresentCount)}/${dois.length},不拿publisher垫);OpenAlex逐DOI authorships 作者${String(authorEv.authorCount)} 机构${String(authorEv.affiliationPresentCount)}/${String(authorEv.authorCount)}(Poole/Mackworth·University of British Columbia)`, missing: null }
      : { dim: '作者机构', state: 'pending', evidence: `authorAffiliation=${String(authorEv.authorAffiliation)}`, missing: '待补:作者机构未齐' };
  }
  // 许可可选补维(CMD254 s6y):无证据恒 pending 不回归;有证据先过校验+DOI序,假证据抛错。
  // 许可维 pass=已逐篇核清口径(Cambridge terms 非CC),commercialAll=false 单列不冒充可商用。
  let licenseDim = initial.dims.find(d => d.dim === '许可')!;
  let commercialAll = false;
  if (licenseEv !== undefined) {
    validateCrossrefLicenseDoc(licenseEv, card.sha256);
    if (!licenseEv.entries.every((e: any, i: number) => e.doi === dois[i])) throw new Error('crossref bawei license doi mismatch');
    commercialAll = licenseEv.summary.commercialAll === true;
    licenseDim = licenseEv.summary.verdict === 'checked'
      ? { dim: '许可', state: 'pass', evidence: `逐DOI许可已核 CambridgeTerms=${licenseEv.summary.cambridgeTerms} CC=${licenseEv.summary.creativeCommons} commercialAll=${commercialAll}(商用/再分发/商用TDM false,元数据与全文分开,涉商用停报掌舵人)`, missing: null }
      : { dim: '许可', state: 'pending', evidence: `license verdict=${String(licenseEv.summary.verdict)}`, missing: '待补:逐条 licence 核查未齐' };
  }
  const dims = initial.dims.map(d => d.dim === '真读' ? readbackDim : d.dim === '作者机构' ? authorDim : d.dim === '许可' ? licenseDim : d);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return {
    source: 'crossref', cmd: 'CMD20261225252', catalogSha256: card.sha256,
    dims, verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, passCount: dims.filter(d => d.state === 'pass').length,
    sendJudge: 'pending', trueReadback: readbackDim.state === 'pass' ? 'done' : 'pending', commercialAll,
    titleMatchCount: titleMatch, accepted: false, price: null,
  };
}
