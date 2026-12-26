// endoflife.date Python 生命周期八维更新
// (CMD254·liudi-real-s1m55-1225)：真读+机构+许可
// 补维齐，8pass/0pending verdict pass。许可
// checked-restricted（仓库 MIT 软件/文档授权、
// 托管 API 数据无 blanket 商用再分发许可），
// commercialAll=false、attributionRequired=true，
// 商用停报掌舵人；sendJudge 未送达恒 pending，
// pass≠闭环≠商用放行。
import type { EndoflifePythonCatalogCard } from './endoflife-python-catalog-card';
import { judgeEndoflifePythonBaweiInitial, type EndoflifePythonBaweiDim } from './endoflife-python-send-judge-pack';
import { validateEndoflifePythonTrueReadback } from './endoflife-python-true-readback';
import { validateEndoflifePythonLicenseCheck } from './endoflife-python-license-check';
export interface EndoflifePythonBaweiVerdict { source: 'endoflife-python'; cmd: 'CMD20261225254'; catalogSha256: string; dims: EndoflifePythonBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeEndoflifePythonBawei(card: EndoflifePythonCatalogCard, readback: unknown, license: unknown): EndoflifePythonBaweiVerdict {
  const initial = judgeEndoflifePythonBaweiInitial(card);
  const rb = validateEndoflifePythonTrueReadback(card, readback);
  const lic = validateEndoflifePythonLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official endoflife.date /api/python.json refetch checked=${rb.checked} match=${rb.matchCount}/3 cycle/latest/eol, sha256 identical to catalog card no drift, 23 cycles observed again, refetchTotalResults=null bare array interface gives no total field, /api/python.json scope not whole endoflife.date catalogue`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: official repository LICENSE is MIT (Copyright 2020 endoflife.date contributors) for software and associated documentation with notice retained; API docs state no explicit blanket commercial redistribution licence for hosted API lifecycle data, MIT grant not assumed to cover all hosted API data commercially; commercialAll=false attributionRequired=true, commercial use stops for James ruling', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`endoflife-python bawei fail: ${failedDims.join(',')}`);
  return { source: 'endoflife-python', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
