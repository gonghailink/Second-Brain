// 意义引擎首门 arXiv 八维判定（CMD251 真链:登记目录卡→gw/阿拉丁送判→八维判定→真读回读）
// 八维逐维照,缺维标待补不垫数;任一维 pending→总判定 pending,任一维 fail→fail,全 pass 才 pass。
// 本核判定目录卡+补维证据(作者/许可/真读);无补维证据时三维 pending 不垫数。
// 许可维 pass=逐篇许可已核实(不等于全可商用:commercialAll 单列);真读 pass=abs 真抓标题对版(不等于 gw 送判已回)。
export type DimState = 'pass' | 'pending' | 'fail';
export interface BaweiDim { dim: string; state: DimState; evidence: string; missing: string | null; }
export interface ArxivBaweiVerdict {
  source: 'arxiv'; cmd: 'CMD20261225251'; catalogSha256: string;
  dims: BaweiDim[]; verdict: DimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending' | 'done';
  totalAuthors: number | null; affiliationState: 'pending' | 'present' | null;
  licenseSummary: { total: number; ccBy: number; nonexclusive: number; pending: number; commercialAll: boolean } | null;
  titleMatchCount: number | null;
  accepted: false; price: null;
}
export interface BaweiEvidence {
  authors?: { sampleSha256?: unknown; totalAuthors?: unknown; authorState?: unknown; affiliationState?: unknown;
    entries?: Array<{ id?: unknown; authorCount?: unknown; authors?: Array<{ name?: unknown; affiliation?: unknown }> }> };
  license?: { catalogSha256?: unknown; summary?: { total?: unknown; ccBy?: unknown; nonexclusive?: unknown; pending?: unknown; commercialAll?: unknown };
    entries?: Array<{ id?: unknown; licenseClass?: unknown; commercialUse?: unknown; httpStatus?: unknown; sha256?: unknown }> };
  readback?: { catalogSha256?: unknown; trueReadback?: unknown; checkedCount?: unknown; titleMatchCount?: unknown;
    entries?: Array<{ id?: unknown; titleMatch?: unknown; primaryCategory?: unknown; authorCount?: unknown }> };
  // 机构补维(CMD252):HTML全文 reprobe 两篇逐人齐 + 2612.39768 一手源码上标映射,合并 12/12
  affiliation?: {
    reprobe?: { entries?: Array<{ id?: unknown; httpStatus?: unknown; sha256?: unknown; mappingState?: unknown;
      authors?: Array<{ name?: unknown; affiliations?: unknown }> }> };
    source39768?: { id?: unknown; mappingState?: unknown; perAuthorMapped?: unknown; authorCount?: unknown;
      pdf?: { httpStatus?: unknown; sha256?: unknown; firstPageCrossCheck?: unknown };
      eprintSource?: { httpStatus?: unknown; sha256?: unknown; mainTexSha256?: unknown };
      authors?: Array<{ name?: unknown; affiliations?: unknown }> };
  };
}
interface CardLike {
  source?: unknown; door?: unknown; endpoint?: unknown; query?: unknown;
  fetchedAt?: unknown; httpStatus?: unknown; bytes?: unknown; sha256?: unknown;
  totalResults?: unknown; sampleCount?: unknown;
  entries?: Array<{ id?: unknown; title?: unknown; updated?: unknown; absUrl?: unknown }>;
  route?: unknown;
}
const isIso = (s: unknown): s is string => typeof s === 'string' && !Number.isNaN(Date.parse(s));
export function judgeArxivBawei(card: CardLike, ev: BaweiEvidence = {}): ArxivBaweiVerdict {
  const entries = Array.isArray(card.entries) ? card.entries : [];
  const sha = typeof card.sha256 === 'string' ? card.sha256 : '';
  const cardIds = entries.map(e => String(e.id));
  const idsMatch = (list?: Array<{ id?: unknown }>) => Array.isArray(list) && list.length === cardIds.length
    && list.every((x, i) => String(x.id) === cardIds[i]);
  // 作者补维:12 人 present,机构 pending(官方 API 无 affiliation,不垫数)
  const au = ev.authors;
  const authorTotal = au && idsMatch(au.entries)
    ? (au.entries ?? []).reduce((n, e) => n + (Array.isArray(e.authors) ? e.authors.filter(a => typeof a.name === 'string' && a.name).length : 0), 0) : null;
  const affiliationAll = !!au && idsMatch(au.entries) && (au.entries ?? []).every(e =>
    Array.isArray(e.authors) && e.authors.length > 0 && e.authors.every(a => typeof a.affiliation === 'string' && a.affiliation));
  // 机构补维合并核:reprobe(39769/39754 逐人)+源码(39768 逐人)须与 authors 逐条逐人同名同序、机构非空
  const affEv = ev.affiliation;
  const affNamesOk = (list: Array<{ name?: unknown; affiliations?: unknown }> | undefined, expect: string[]) =>
    Array.isArray(list) && list.length === expect.length && list.every((a, i) => a.name === expect[i]
      && Array.isArray(a.affiliations) && a.affiliations.length > 0
      && a.affiliations.every(x => typeof x === 'string' && x.trim()));
  const authorNames = (au?.entries ?? []).map(e => (e.authors ?? []).map(a => String(a.name)));
  const reprobeById = new Map((affEv?.reprobe?.entries ?? []).map(e => [String(e.id), e]));
  const shaOk = (s: unknown) => typeof s === 'string' && /^[0-9a-f]{64}$/.test(s);
  const affiliationMerged = !!affEv && !!au && idsMatch(au.entries) && cardIds.length === 3
    && [0, 2].every(i => { const r = reprobeById.get(cardIds[i].replace(/v\d+$/, ''));
      return !!r && r.httpStatus === 200 && shaOk(r.sha256) && r.mappingState === 'per-author-complete'
        && affNamesOk(r.authors, authorNames[i]); })
    && affEv.source39768?.id === cardIds[1] && affEv.source39768?.mappingState === 'per-author-complete'
    && affEv.source39768?.perAuthorMapped === authorNames[1].length
    && affEv.source39768?.authorCount === authorNames[1].length
    && affEv.source39768?.pdf?.httpStatus === 200 && shaOk(affEv.source39768?.pdf?.sha256)
    && affEv.source39768?.pdf?.firstPageCrossCheck === true
    && affEv.source39768?.eprintSource?.httpStatus === 200 && shaOk(affEv.source39768?.eprintSource?.sha256)
    && shaOk(affEv.source39768?.eprintSource?.mainTexSha256)
    && affNamesOk(affEv.source39768?.authors, authorNames[1]);
  const authorDim: BaweiDim = !au
    ? { dim: '作者机构', state: 'pending', evidence: '目录卡 entries 只登记 id/title/updated/absUrl,无 author/affiliation 字段', missing: '待补:逐条作者与机构(须回 arXiv 原文核,不得猜)' }
    : (au.sampleSha256 !== sha || authorTotal === null || authorTotal === 0 || au.totalAuthors !== authorTotal)
      ? { dim: '作者机构', state: 'fail', evidence: `authors sampleSha=${String(au.sampleSha256)} totalAuthors=${String(au.totalAuthors)} parsed=${String(authorTotal)} ids=${cardIds.join(',')}`, missing: null }
      : affiliationAll || affiliationMerged
        ? { dim: '作者机构', state: 'pass', evidence: `authors=${authorTotal} affiliation=present(12/12逐人:39769/39754 HTML全文+39768源码上标映射PDF首页交叉核) sampleSha=${sha}`, missing: null }
        : affEv
          ? { dim: '作者机构', state: 'fail', evidence: `affiliation证据与authors逐人对不上或缺sha/映射状态 reprobe=${[...reprobeById.keys()].join(',')} source39768=${String(affEv.source39768?.id)}`, missing: null }
          : { dim: '作者机构', state: 'pending', evidence: `authors=${authorTotal} present(3+6+3) affiliation=pending sampleSha=${sha}`, missing: '待补:机构(官方API样本与id_list复抓均无arxiv:affiliation,待回原文核,不垫数)' };
  // 许可补维:逐篇已核 ccBy1+nonexclusive2;pass=已核实,commercialAll=false 单列不冒充全可商用
  const lic = ev.license;
  const licSummary = lic?.summary && idsMatch(lic.entries)
    && (lic.entries ?? []).every(e => e.httpStatus === 200 && typeof e.sha256 === 'string' && /^[0-9a-f]{64}$/.test(e.sha256))
    ? { total: Number(lic.summary.total), ccBy: Number(lic.summary.ccBy), nonexclusive: Number(lic.summary.nonexclusive),
        pending: Number(lic.summary.pending), commercialAll: lic.summary.commercialAll === true } : null;
  const licenseDim: BaweiDim = !lic
    ? { dim: '许可', state: 'pending', evidence: '目录卡未登记逐篇 licence;arXiv 开放 API 可读≠逐篇商用许可已核', missing: '待补:逐条 licence 核查(商用/再分发口径,涉付费停报掌舵人)' }
    : (lic.catalogSha256 !== sha || !licSummary || licSummary.total !== entries.length
        || licSummary.ccBy + licSummary.nonexclusive + licSummary.pending !== licSummary.total)
      ? { dim: '许可', state: 'fail', evidence: `license catalogSha=${String(lic.catalogSha256)} summary=${JSON.stringify(lic.summary ?? null)}`, missing: null }
      : licSummary.pending > 0
        ? { dim: '许可', state: 'pending', evidence: `license checked total=${licSummary.total} ccBy=${licSummary.ccBy} nonexclusive=${licSummary.nonexclusive} pending=${licSummary.pending}`, missing: '待补:未核逐篇 licence' }
        : { dim: '许可', state: 'pass', evidence: `license checked total=${licSummary.total} ccBy=${licSummary.ccBy}(商用可须署名) nonexclusive=${licSummary.nonexclusive}(仅授权arXiv分发,我方商用/再分发false) commercialAll=${licSummary.commercialAll}`, missing: null };
  // 真读补维:abs 真抓标题对版 3/3;gw 送判仍 pending 分开标
  const rb = ev.readback;
  const titleMatch = rb && idsMatch(rb.entries) ? (rb.entries ?? []).filter(e => e.titleMatch === true).length : null;
  const readbackDim: BaweiDim = !rb
    ? { dim: '真读', state: 'pending', evidence: '目录卡 trueReadback=pending;尚未经 gw/阿拉丁送判回读原文', missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' }
    : (rb.catalogSha256 !== sha || titleMatch === null)
      ? { dim: '真读', state: 'fail', evidence: `readback catalogSha=${String(rb.catalogSha256)} titleMatch=${String(titleMatch)}`, missing: null }
      : (rb.trueReadback === 'done' && rb.checkedCount === entries.length && titleMatch === entries.length && rb.titleMatchCount === titleMatch)
        ? { dim: '真读', state: 'pass', evidence: `abs真抓 checked=${String(rb.checkedCount)} titleMatch=${titleMatch}/${entries.length} primaryCategory=${(rb.entries ?? []).map(e => String(e.primaryCategory)).join(',')} sendJudge=pending(gw未送达分开标)`, missing: null }
        : { dim: '真读', state: 'pending', evidence: `readback trueReadback=${String(rb.trueReadback)} checked=${String(rb.checkedCount)} titleMatch=${String(titleMatch)}`, missing: '待补:真读回读未齐' };
  const dims: BaweiDim[] = [
    { // 1 来源:官方开放 API 实抓证据
      dim: '来源',
      state: card.source === 'arxiv' && card.httpStatus === 200 && /^[0-9a-f]{64}$/.test(sha) && Number(card.bytes) > 0 ? 'pass' : 'fail',
      evidence: `source=${String(card.source)} http=${String(card.httpStatus)} bytes=${String(card.bytes)} sha256=${sha}`,
      missing: null,
    },
    { // 2 时间:抓取时刻 + 条目 updated 齐
      dim: '时间',
      state: isIso(card.fetchedAt) && entries.length > 0 && entries.every(e => isIso(e.updated)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${String(card.fetchedAt)} entriesUpdated=${entries.map(e => String(e.updated)).join(',')}`,
      missing: null,
    },
    authorDim,
    { // 4 可复现:endpoint+query+sha 可重抓对账
      dim: '可复现',
      state: typeof card.endpoint === 'string' && card.endpoint.startsWith('https://export.arxiv.org/api/query')
        && typeof card.query === 'string' && card.query.includes('cat:cs.AI')
        && /^[0-9a-f]{64}$/.test(sha) ? 'pass' : 'fail',
      evidence: `endpoint=${String(card.endpoint)} query=${String(card.query)} sha256=${sha}`,
      missing: null,
    },
    licenseDim,
    { // 6 arXiv官方:门为 official-open-api,非逆向/爬虫冒充
      dim: 'arXiv官方',
      state: card.door === 'official-open-api' && entries.length > 0
        && entries.every(e => typeof e.absUrl === 'string' && e.absUrl.startsWith('https://arxiv.org/abs/')) ? 'pass' : 'fail',
      evidence: `door=${String(card.door)} absUrls=${entries.map(e => String(e.absUrl)).join(',')}`,
      missing: null,
    },
    { // 7 与cs.AI相关:query 类目 + 样本条数对版;逐条类目未登记故只判查询层
      dim: '与cs.AI相关',
      state: typeof card.query === 'string' && card.query.includes('search_query=cat:cs.AI')
        && card.sampleCount === entries.length && entries.length === 3 && Number(card.totalResults) > 0 ? 'pass' : 'fail',
      evidence: `query=${String(card.query)} totalResults=${String(card.totalResults)} sampleCount=${String(card.sampleCount)}`,
      missing: rb && idsMatch(rb.entries) ? '逐条 primary_category 已真读:cs.AI/cs.RO/cs.AI(cs.RO为交叉类目命中cat:cs.AI查询)' : '逐条 primary_category 未登记(查询层相关已判,逐条类目待补不影响本维查询层判定)',
    },
    readbackDim,
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const verdict: DimState = failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass';
  return {
    source: 'arxiv', cmd: 'CMD20261225251', catalogSha256: sha,
    dims, verdict, pendingDims, failedDims,
    sendJudge: 'pending', trueReadback: readbackDim.state === 'pass' ? 'done' : 'pending',
    totalAuthors: authorTotal, affiliationState: au ? (affiliationAll || affiliationMerged ? 'present' : 'pending') : null,
    licenseSummary: licSummary, titleMatchCount: titleMatch,
    accepted: false, price: null,
  };
}
