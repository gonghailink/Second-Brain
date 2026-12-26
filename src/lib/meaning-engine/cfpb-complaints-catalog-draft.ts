// 意义引擎第六十一门 CFPB 消费者投诉目录草案核（CMD254·liudi-real-s2bq-1225）
// 侦察真抓:CFPB(Consumer Financial Protection Bureau)官方 Consumer Complaint
// Database 搜索 API(无 key),search_term=credit card&size=3&no_aggs=true;
// hits.total.value=802030(relation=eq)为该查询口径命中投诉总数,样本为第一页三条,
// 非全部 CFPB 投诉明细。消费者金融投诉域,与 Treasury 财政、USAspending 联邦支出、
// BLS 劳工、SEC 证券披露不同域。样本只收 complaintId/product/issue/company/
// dateReceived/state/submittedVia/timely/companyResponse,不收 zip_code 与叙事文本;
// 许可未核、商用不假设,送判/八维/真读恒 pending。
// 候选弃用如实记:NIH RePORTER POST 探针本地策略未执行、catalog.data.gov CKAN
// 探针 HTTP 404、NSF Awards totalCount=10000 疑似上限口径不净,留痕不绕、不取钥匙。
export interface CfpbComplaintEntry {
  complaintId: string; product: string; issue: string; company: string;
  dateReceived: string; state: string; submittedVia: string; timely: string;
  companyResponse: string;
}
export interface CfpbComplaintsCatalogDraft {
  source: 'cfpb-complaints'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: CfpbComplaintEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const CFPB_COMPLAINTS_ENDPOINT = 'https://www.consumerfinance.gov/data-research/consumer-complaints/search/api/v1/?search_term=credit%20card&size=3&no_aggs=true';
const SHA256_RE = /^[0-9a-f]{64}$/;
const ID_RE = /^[0-9]+$/;
const STATE_RE = /^[A-Z]{2}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`cfpb-complaints ${w} not object`);
  return v as Record<string, unknown>;
}
function num(v: unknown, w: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`cfpb-complaints ${w} invalid`);
  return v;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`cfpb-complaints ${w} invalid`);
  return v;
}
export function parseCfpbComplaints(jsonText: string, limit = 3): { total: number; entries: CfpbComplaintEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('cfpb-complaints json invalid'); }
  const hits = rec(rec(root, 'root').hits, 'hits');
  const totalObj = rec(hits.total, 'hits.total');
  if (totalObj.relation !== 'eq') throw new Error('cfpb-complaints total relation invalid');
  const total = num(totalObj.value, 'hits.total.value');
  if (!Number.isInteger(total) || total <= 0) throw new Error('cfpb-complaints total invalid');
  if (!Array.isArray(hits.hits) || hits.hits.length === 0) throw new Error('cfpb-complaints entries missing');
  const entries: CfpbComplaintEntry[] = [];
  for (const raw of hits.hits) {
    const s = rec(rec(raw, 'hit')._source, '_source');
    const complaintId = str(s.complaint_id, 'complaint_id');
    if (!ID_RE.test(complaintId)) throw new Error(`cfpb-complaints complaint_id invalid: ${complaintId}`);
    const state = str(s.state, 'state');
    if (!STATE_RE.test(state)) throw new Error(`cfpb-complaints state invalid: ${complaintId}`);
    const timely = str(s.timely, 'timely');
    if (timely !== 'Yes' && timely !== 'No') throw new Error(`cfpb-complaints timely invalid: ${complaintId}`);
    const dateReceived = str(s.date_received, 'date_received');
    if (Number.isNaN(Date.parse(dateReceived))) throw new Error(`cfpb-complaints date_received invalid: ${complaintId}`);
    if (entries.length < limit) {
      entries.push({
        complaintId, product: str(s.product, 'product'), issue: str(s.issue, 'issue'),
        company: str(s.company, 'company'), dateReceived, state,
        submittedVia: str(s.submitted_via, 'submitted_via'), timely,
        companyResponse: str(s.company_response, 'company_response'),
      });
    }
  }
  return { total, entries };
}
export function verifyCfpbComplaintsCatalogDraft(d: CfpbComplaintsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'cfpb-complaints') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== CFPB_COMPLAINTS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('search query')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.complaintId));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!ID_RE.test(e.complaintId)) errors.push(`complaintId:${e.complaintId}`);
    if (!e.product) errors.push(`product:${e.complaintId}`);
    if (!e.issue) errors.push(`issue:${e.complaintId}`);
    if (!e.company) errors.push(`company:${e.complaintId}`);
    if (Number.isNaN(Date.parse(e.dateReceived))) errors.push(`dateReceived:${e.complaintId}`);
    if (!STATE_RE.test(e.state)) errors.push(`state:${e.complaintId}`);
    if (!e.submittedVia) errors.push(`submittedVia:${e.complaintId}`);
    if (e.timely !== 'Yes' && e.timely !== 'No') errors.push(`timely:${e.complaintId}`);
    if (!e.companyResponse) errors.push(`companyResponse:${e.complaintId}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
