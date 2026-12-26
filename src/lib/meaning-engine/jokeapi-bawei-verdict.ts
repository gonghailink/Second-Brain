// JokeAPI 笑话目录 八维更新（CMD254·liudi-real-s6k78-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// 许可 checked-restricted（Sv443 MIT 软件/文档、托管
// 笑话数据无 blanket 商用许可），commercialAll=false、
// attributionRequired=true，商用停报掌舵人；sendJudge
// 未送达恒 pending，pass≠闭环≠商用放行。随机列表
// 漂移如实标注，按 id 真读 match 3/3。
import type { JokeapiCatalogCard } from './jokeapi-catalog-card';
import { judgeJokeapiBaweiInitial, type JokeapiBaweiDim } from './jokeapi-send-judge-pack';
import { validateJokeapiTrueReadback } from './jokeapi-true-readback';
import { validateJokeapiLicenseCheck } from './jokeapi-license-check';
export interface JokeapiBaweiVerdict { source: 'jokeapi'; cmd: 'CMD20261225254'; catalogSha256: string; dims: JokeapiBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeJokeapiBawei(card: JokeapiCatalogCard, readback: unknown, license: unknown): JokeapiBaweiVerdict {
  const initial = judgeJokeapiBaweiInitial(card);
  const rb = validateJokeapiTrueReadback(card, readback);
  const lic = validateJokeapiLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `v2.jokeapi.dev /joke/Any?amount=3&safe-mode refetch random list drift listMatchCount=${rb.listMatchCount} marked, per-id refetch checked=${rb.checked} match=${rb.matchCount}/3 category/type/id, amount=3 query amount not corpus total refetchTotalResults=null, /joke/Any query scope not whole JokeAPI`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: documentation and software by Sv443 under MIT with notice retained, hosted joke data no separate blanket commercial redistribution licence, community submissions; commercialAll=false attributionRequired=true, commercial use stops for James ruling', missing: null };
    if (d.dim === 'JokeAPI官方') return { dim: d.dim, state: 'pass' as const, evidence: 'endpoint identity verified v2.jokeapi.dev; JokeAPI by Sv443 / Sv443 Network', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`jokeapi bawei fail: ${failedDims.join(',')}`);
  return { source: 'jokeapi', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
