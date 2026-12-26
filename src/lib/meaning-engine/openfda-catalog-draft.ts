// 意义引擎第十三门 openFDA 药品召回执法目录草案核（CMD254·liudi-real-s3r-1225）
// 侦察真抓:openFDA 官方 API(api.fda.gov,美国食品药品监督管理局 FDA,无 key),
// drug/enforcement 按 report_date 降序取 3 条,meta.results.total=18237(该端点召回记录总数)。
// 药品召回执法域,与前十二门(论文/书目/生物医学文献/世界银行/USGS/SEC/财政部/GBIF/PubChem/FEMA/Eurostat/临床试验)不同域。
// 许可未核(meta 带 license/terms 链接,待后续核),商用不假设;只做真样本解析+草案卡校验,
// 不冒充送判/八维/真读,三者恒 pending。企业地址字段不入目录卡。
export interface OpenFdaEnforcementEntry {
  recallNumber: string; eventId: string; classification: string;
  status: string; productType: string; recallingFirm: string;
  reasonForRecall: string; reportDate: string; recallInitiationDate: string;
  state: string; country: string; productDescription: string;
}
export interface OpenFdaCatalogDraft {
  source: 'openfda-drug-enforcement'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; lastUpdated: string; sampleCount: number;
  entries: OpenFdaEnforcementEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const OPENFDA_ENDPOINT = 'https://api.fda.gov/drug/enforcement.json';
const SHA256_RE = /^[0-9a-f]{64}$/;
const RECALL_RE = /^[A-Z]-\d{4}-\d{4}$/;
const DATE8_RE = /^\d{8}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const CLASSIFICATIONS = new Set(['Class I', 'Class II', 'Class III', 'Not Yet Classified']);
const STATUSES = new Set(['Ongoing', 'Completed', 'Terminated', 'Pending']);
const PRODUCT_TYPES = new Set(['Drugs', 'Devices', 'Food', 'Biologics', 'Veterinary', 'Cosmetics']);
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error(`openfda ${w} not object`);
  }
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`openfda ${w} missing`);
  return v.trim();
}
function date8(v: unknown, w: string): string {
  const s = str(v, w);
  if (!DATE8_RE.test(s)) throw new Error(`openfda ${w} invalid`);
  const iso = `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
  if (Number.isNaN(Date.parse(iso))) throw new Error(`openfda ${w} invalid`);
  return s;
}
export function parseOpenFdaEnforcement(jsonText: string, limit = 3): OpenFdaEnforcementEntry[] {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('openfda json invalid'); }
  const results = rec(root, 'root').results;
  if (!Array.isArray(results) || results.length === 0) throw new Error('openfda results missing');
  const seen = new Set<string>();
  const entries: OpenFdaEnforcementEntry[] = [];
  for (const raw of results.slice(0, limit)) {
    const r = rec(raw, 'results[]');
    const recallNumber = str(r.recall_number, 'recall_number');
    if (!RECALL_RE.test(recallNumber)) throw new Error('openfda recall_number invalid');
    if (seen.has(recallNumber)) throw new Error(`openfda entry duplicate: ${recallNumber}`);
    seen.add(recallNumber);
    const classification = str(r.classification, 'classification');
    if (!CLASSIFICATIONS.has(classification)) throw new Error('openfda classification invalid');
    const status = str(r.status, 'status');
    if (!STATUSES.has(status)) throw new Error('openfda status invalid');
    const productType = str(r.product_type, 'product_type');
    if (!PRODUCT_TYPES.has(productType)) throw new Error('openfda product_type invalid');
    const eventId = str(r.event_id, 'event_id');
    if (!/^\d+$/.test(eventId)) throw new Error('openfda event_id invalid');
    entries.push({
      recallNumber,
      eventId,
      classification,
      status,
      productType,
      recallingFirm: str(r.recalling_firm, 'recalling_firm'),
      reasonForRecall: str(r.reason_for_recall, 'reason_for_recall'),
      reportDate: date8(r.report_date, 'report_date'),
      recallInitiationDate: date8(r.recall_initiation_date, 'recall_initiation_date'),
      state: str(r.state, 'state'),
      country: str(r.country, 'country'),
      productDescription: str(r.product_description, 'product_description'),
    });
  }
  return entries;
}
export function verifyOpenFdaCatalogDraft(
  d: OpenFdaCatalogDraft,
): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'openfda-drug-enforcement') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== OPENFDA_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults < d.sampleCount) {
    errors.push('totalResults');
  }
  if (!d.totalResultsScope.includes('meta.results.total')) errors.push('totalResultsScope');
  if (!DATE_RE.test(d.lastUpdated)) errors.push('lastUpdated');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.recallNumber));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!RECALL_RE.test(e.recallNumber)) errors.push(`recallNumber:${e.recallNumber}`);
    if (!/^\d+$/.test(e.eventId)) errors.push(`eventId:${e.recallNumber}`);
    if (!CLASSIFICATIONS.has(e.classification)) errors.push(`classification:${e.recallNumber}`);
    if (!STATUSES.has(e.status)) errors.push(`status:${e.recallNumber}`);
    if (!PRODUCT_TYPES.has(e.productType)) errors.push(`productType:${e.recallNumber}`);
    if (!e.recallingFirm || !e.reasonForRecall || !e.productDescription) {
      errors.push(`name:${e.recallNumber}`);
    }
    if (!DATE8_RE.test(e.reportDate) || !DATE8_RE.test(e.recallInitiationDate)) {
      errors.push(`date:${e.recallNumber}`);
    }
    if (e.recallInitiationDate > e.reportDate) errors.push(`date-order-entry:${e.recallNumber}`);
  }
  for (let i = 1; i < d.entries.length; i++) {
    if (d.entries[i].reportDate > d.entries[i - 1].reportDate) errors.push('date-order');
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') {
    errors.push('pending-state');
  }
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
