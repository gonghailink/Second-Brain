// 意义引擎第一百五十四门 Node.js 官方发布目录草案核
// (CMD254·liudi-real-s3k12-1225)
// 侦察真抓:Node.js 官方 dist index(无 key),
// /dist/index.json;接口返回发布数组未给总数,
// totalResults=null 不垫数(返回 893 行发布清单口径,
// 非全部下载文件明细),样本前三条非全部明细。
// Node.js 运行时发布目录域,与既有 npm 注册表/
// GitHub 仓库/包注册表各门不同源。样本只收
// version/date/npm/v8/modules/lts/security,不收
// files 下载清单/openssl/uv/zlib 明细;许可未核、
// 商用不假设,送判/八维/真读恒 pending。候选
// GitLab 项目 API 429、Adoptium 403、deps.dev
// systems 404,均未绕、如实留痕。
export interface NodejsDistEntry {
  version: string; date: string; npm: string | null; v8: string;
  modules: string; lts: boolean | string; security: boolean;
}
export interface NodejsDistCatalogDraft {
  source: 'nodejs-dist'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: NodejsDistEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const NODEJS_DIST_ENDPOINT = 'https://nodejs.org/dist/index.json';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`nodejs-dist ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`nodejs-dist ${w} invalid`);
  return v;
}
export function parseNodejsDist(jsonText: string, limit = 3): { total: number | null; entries: NodejsDistEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('nodejs-dist json invalid'); }
  if (!Array.isArray(root) || root.length === 0) throw new Error('nodejs-dist results empty');
  const entries: NodejsDistEntry[] = [];
  for (const item of root) {
    const e = rec(item, 'release');
    if (entries.length < limit) entries.push({
      version: str(e.version, 'version'),
      date: str(e.date, 'date'),
      npm: typeof e.npm === 'string' ? e.npm : null,
      v8: str(e.v8, 'v8'),
      modules: str(e.modules, 'modules'),
      lts: typeof e.lts === 'string' || typeof e.lts === 'boolean' ? e.lts : (() => { throw new Error('nodejs-dist lts invalid'); })(),
      security: typeof e.security === 'boolean' ? e.security : (() => { throw new Error('nodejs-dist security invalid'); })(),
    });
  }
  return { total: null, entries };
}
export function verifyNodejsDistCatalogDraft(d: NodejsDistCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'nodejs-dist') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== NODEJS_DIST_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('null')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.version));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.version || !e.date || !e.v8 || !e.modules) errors.push(`field:${e.version}`);
    if ('files' in e || 'openssl' in e || 'uv' in e || 'zlib' in e) errors.push(`extra-detail:${e.version}`);
  }
  if (d.license !== 'unchecked' || d.commercialAssumed !== false) errors.push('license');
  if (d.delivered !== false) errors.push('delivered');
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
