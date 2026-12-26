// 意义引擎第六门 SEC EDGAR 目录草案核（CMD252·liudi-real-s1j-1225）
// 侦察真抓:SEC 官方 data.sec.gov submissions API(无 key,须声明 User-Agent)
// CIK0000320193 最近 3 条申报。本文件只做真样本解析+草案卡校验,
// 不冒充送判/八维/真读;三者恒 pending。recentCount 为该 CIK recent 段
// 条数,非全 EDGAR 总数。
export interface SecFilingEntry {
  accessionNumber: string; filingDate: string; reportDate: string;
  form: string; primaryDocument: string; isXBRL: number; isInlineXBRL: number;
}
export interface SecEdgarCatalogDraft {
  source: 'sec-edgar'; door: 'official-open-api'; endpoint: string;
  fetchedAt: string; httpStatus: number; bytes: number; sha256: string;
  auth: string; cik: string; name: string; tickers: string[];
  exchanges: string[]; sic: string; sicDescription: string;
  recentCount: number;
  archiveFiles: { name: string; filingCount: number; filingFrom: string; filingTo: string }[];
  sampleCount: number; entries: SecFilingEntry[]; route: 'gw_bus';
  sendJudge: 'pending'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null; cmd: 'CMD20261225252'; status: 'draft-not-sent';
  note: string;
}
export const SEC_EDGAR_ENDPOINT = 'https://data.sec.gov/submissions/CIK0000320193.json';
const SHA256_RE = /^[0-9a-f]{64}$/;
const ACCESSION_RE = /^\d{10}-\d{2}-\d{6}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`sec-edgar ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`sec-edgar ${w} missing`);
  return v.trim();
}
function arr(v: unknown, w: string): unknown[] {
  if (!Array.isArray(v)) throw new Error(`sec-edgar ${w} not array`);
  return v;
}
export function parseSecSubmissions(jsonText: string, limit = 3): {
  cik: string; name: string; tickers: string[]; recentCount: number; entries: SecFilingEntry[];
} {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('sec-edgar json invalid'); }
  const r = rec(root, 'root');
  const cik = str(r.cik, 'cik');
  if (!/^\d{10}$/.test(cik)) throw new Error('sec-edgar cik invalid');
  const filings = rec(r.filings, 'filings');
  const recent = rec(filings.recent, 'filings.recent');
  const cols = ['accessionNumber', 'filingDate', 'reportDate', 'form', 'primaryDocument', 'isXBRL', 'isInlineXBRL'] as const;
  const arrays = cols.map((c) => arr(recent[c], `recent.${c}`));
  const n = arrays[0].length;
  if (n === 0 || arrays.some((a) => a.length !== n)) throw new Error('sec-edgar recent columns misaligned');
  const seen = new Set<string>();
  const entries: SecFilingEntry[] = [];
  for (let i = 0; i < Math.min(limit, n); i++) {
    const accessionNumber = str(arrays[0][i], 'accessionNumber');
    if (!ACCESSION_RE.test(accessionNumber)) throw new Error(`sec-edgar accession invalid: ${accessionNumber}`);
    if (seen.has(accessionNumber)) throw new Error(`sec-edgar accession duplicate: ${accessionNumber}`);
    seen.add(accessionNumber);
    entries.push({
      accessionNumber,
      filingDate: str(arrays[1][i], 'filingDate'),
      reportDate: typeof arrays[2][i] === 'string' ? (arrays[2][i] as string) : '',
      form: str(arrays[3][i], 'form'),
      primaryDocument: str(arrays[4][i], 'primaryDocument'),
      isXBRL: Number(arrays[5][i]),
      isInlineXBRL: Number(arrays[6][i]),
    });
  }
  return {
    cik, name: str(r.name, 'name'),
    tickers: arr(r.tickers, 'tickers').map((t) => str(t, 'ticker')),
    recentCount: n, entries,
  };
}
export function validateSecEdgarDraft(v: unknown): SecEdgarCatalogDraft {
  const d = rec(v, 'draft');
  if (d.source !== 'sec-edgar' || d.door !== 'official-open-api') throw new Error('sec-edgar source/door invalid');
  if (d.endpoint !== SEC_EDGAR_ENDPOINT) throw new Error('sec-edgar endpoint not official pinned');
  if (d.httpStatus !== 200) throw new Error('sec-edgar httpStatus not 200');
  if (typeof d.sha256 !== 'string' || !SHA256_RE.test(d.sha256)) throw new Error('sec-edgar sha256 invalid');
  if (d.route !== 'gw_bus') throw new Error('sec-edgar route must gw_bus');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') {
    throw new Error('sec-edgar draft must stay pending');
  }
  if (d.accepted !== false || d.price !== null || d.status !== 'draft-not-sent') {
    throw new Error('sec-edgar draft must stay unaccepted');
  }
  const entries = arr(d.entries, 'entries');
  if (d.sampleCount !== entries.length || entries.length === 0) throw new Error('sec-edgar sampleCount mismatch');
  const seen = new Set<string>();
  for (const raw of entries) {
    const e = rec(raw, 'entry');
    const acc = str(e.accessionNumber, 'accessionNumber');
    if (!ACCESSION_RE.test(acc) || seen.has(acc)) throw new Error(`sec-edgar entry accession invalid/dup: ${acc}`);
    seen.add(acc);
    str(e.filingDate, 'filingDate'); str(e.form, 'form'); str(e.primaryDocument, 'primaryDocument');
  }
  if (typeof d.recentCount !== 'number' || d.recentCount < entries.length) throw new Error('sec-edgar recentCount invalid');
  return d as unknown as SecEdgarCatalogDraft;
}
