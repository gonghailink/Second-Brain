// IBGE 真读回读校验（CMD254·liudi-real-s2c0-1225）
// 清单端点复抓 2446B sha 与目录卡全等、totalResults=27 未漂移
// （localidades/estados 数组长度巴西联邦州清单口径，样本前三条
// 非全部州条文明细）；逐 id 官方 localidades/estados/{id} 真抓
// 3/3 HTTP200，id/sigla/name/region 全字段与目录卡 match 3/3。
import type { IbgeEstadosCatalogCard } from './ibge-estados-catalog-card';
export interface IbgeEstadosReadbackEntry { id: number; sigla: string; name: string; regionId: number; regionSigla: string; regionName: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface IbgeEstadosTrueReadback { source: 'ibge-estados'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: IbgeEstadosReadbackEntry[]; accepted: false; price: null; }
export function validateIbgeEstadosTrueReadback(card: IbgeEstadosCatalogCard, rb: any): IbgeEstadosTrueReadback {
  if (!rb || rb.source !== 'ibge-estados' || rb.trueReadback !== 'done') throw new Error('ibge-estados readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('ibge-estados readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 27 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('ibge-estados readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.sigla !== c.sigla || e.name !== c.name || e.regionId !== c.regionId || e.regionSigla !== c.regionSigla || e.regionName !== c.regionName || 'municipios' in e || 'description' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`ibge-estados readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('ibge-estados readback accepted/price');
  return rb as IbgeEstadosTrueReadback;
}
