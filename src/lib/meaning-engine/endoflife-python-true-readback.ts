// endoflife.date Python 生命周期真读回读校验
// (CMD254·liudi-real-s1m55-1225)
// 复抓官方 /api/python.json，HTTP200 3707B，sha256
// 与目录卡全等无漂移，cycle/latest/eol match 3/3，
// 再实查 23 个周期。接口裸数组未给总数字段
// refetchTotalResults=null 不垫数，/api/python.json
// 口径、非 endoflife.date 全集，不收 releaseDate/
// support/pep/lts/latestReleaseDate 明细。
import type { EndoflifePythonCatalogCard } from './endoflife-python-catalog-card';
export interface EndoflifePythonReadbackEntry { cycle: string; latest: string; eol: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface EndoflifePythonTrueReadback { source: 'endoflife-python'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: EndoflifePythonReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateEndoflifePythonTrueReadback(card: EndoflifePythonCatalogCard, rb: any): EndoflifePythonTrueReadback {
  if (!rb || rb.source !== 'endoflife-python' || rb.trueReadback !== 'done') throw new Error('endoflife-python readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('endoflife-python readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 3707 || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('endoflife-python readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.cycle !== c.cycle || e.latest !== c.latest || e.eol !== c.eol || Object.keys(e).length !== 7 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`endoflife-python readback entry mismatch ${e.cycle}`);
  });
  if (!String(rb.note).includes('sha256 identical to catalog card') || !String(rb.note).includes('refetchTotalResults=null') || !String(rb.note).includes('not whole endoflife.date catalogue')) throw new Error('endoflife-python readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('endoflife-python readback accepted/price');
  return rb as EndoflifePythonTrueReadback;
}
