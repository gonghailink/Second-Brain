// 意义引擎第一百五十六门 PyPI 包元数据草案核
// (CMD254·liudi-real-s6k17-1225)
// 侦察真抓:PyPI 官方 JSON API(无 key),
// /pypi/requests/json;单包元数据接口未给注册表
// 总数,totalResults=null 不垫数(单包口径,非
// PyPI 全集),样本一条非全部包明细。Python 包
// 注册表域,与既有 npm/crates/nuget/packagist/
// maven/rubygems/archlinux/hex/metacpan 不同源。
// 样本只收 name/version/license/requiresPython/
// summary,不收 description/releases/urls 明细与
// 作者邮箱;许可未核、商用不假设,送判/八维/真读
// 恒 pending。
export interface PypiEntry {
  name: string; version: string; license: string;
  requiresPython: string; summary: string;
}
export interface PypiCatalogDraft {
  source: 'pypi-package'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: PypiEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const PYPI_ENDPOINT = 'https://pypi.org/pypi/requests/json';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`pypi ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`pypi ${w} invalid`);
  return v;
}
export function parsePypi(jsonText: string): { total: number | null; entries: PypiEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('pypi json invalid'); }
  const info = rec(rec(root, 'root').info, 'info');
  return {
    total: null,
    entries: [{
      name: str(info.name, 'name'),
      version: str(info.version, 'version'),
      license: str(info.license, 'license'),
      requiresPython: str(info.requires_python, 'requires_python'),
      summary: str(info.summary, 'summary'),
    }],
  };
}
export function verifyPypiCatalogDraft(d: PypiCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'pypi-package') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== PYPI_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('null')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const names = new Set(d.entries.map((e) => e.name));
  if (names.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.name || !e.version || !e.license || !e.requiresPython || !e.summary) errors.push(`field:${e.name}`);
    if ('description' in e || 'releases' in e || 'urls' in e || 'authorEmail' in e) errors.push(`extra-detail:${e.name}`);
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
