// PyPI 包元数据真读回读校验（CMD254·liudi-real-s6k19-1225）
// 复抓官方端点 /pypi/requests/json HTTP200 192973B，sha 与目录卡全等无漂移，
// 身份 name/version/license/requiresPython/summary match 1/1；单包接口未给
// 注册表总数 totalResults=null 不垫数，样本只收五字段。
import type { PypiCatalogCard } from './pypi-package-catalog-card';
export interface PypiReadbackEntry { name: string; version: string; license: string; requiresPython: string; summary: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface PypiTrueReadback { source: 'pypi-package'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: PypiReadbackEntry[]; note: string; accepted: false; price: null; }
export function validatePypiTrueReadback(card: PypiCatalogCard, rb: any): PypiTrueReadback {
  if (!rb || rb.source !== 'pypi-package' || rb.trueReadback !== 'done') throw new Error('pypi readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('pypi readback catalog sha mismatch');
  if (rb.checked !== 1 || rb.matchCount !== 1 || rb.refetchTotalResults !== null || rb.refetchBytes !== 192973 || rb.refetchBytes !== card.bytes || rb.refetchSha256 !== 'bcfc6a202592e4e90f5a28ff002694eaa7c58ba741b76077f432b8bee1480111' || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 1) throw new Error('pypi readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.name !== c.name || e.version !== c.version || e.license !== c.license || e.requiresPython !== c.requiresPython || e.summary !== c.summary || Object.keys(e).length !== 9 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`pypi readback entry mismatch ${e.name}`);
  });
  if (!String(rb.note).includes('totalResults=null')) throw new Error('pypi readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('pypi readback accepted/price');
  return rb as PypiTrueReadback;
}
