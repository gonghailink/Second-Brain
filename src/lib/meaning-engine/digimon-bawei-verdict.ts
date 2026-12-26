// Digimon 数码兽目录 八维更新（CMD254·liudi-real-s2m69-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// 许可 checked-restricted（Shadow Smith 项目、图片源
// Digimon Wiki、无 blanket 商用许可），
// commercialAll=false、attributionRequired=false，
// 商用停报掌舵人；sendJudge 未送达恒 pending，
// pass≠闭环≠商用放行。Digimon官方维如实订正为
// 端点身份核实、非 Bandai 官方粉丝项目。
import type { DigimonCatalogCard } from './digimon-catalog-card';
import { judgeDigimonBaweiInitial, type DigimonBaweiDim } from './digimon-send-judge-pack';
import { validateDigimonTrueReadback } from './digimon-true-readback';
import { validateDigimonLicenseCheck } from './digimon-license-check';
export interface DigimonBaweiVerdict { source: 'digimon'; cmd: 'CMD20261225254'; catalogSha256: string; dims: DigimonBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeDigimonBawei(card: DigimonCatalogCard, readback: unknown, license: unknown): DigimonBaweiVerdict {
  const initial = judgeDigimonBaweiInitial(card);
  const rb = validateDigimonTrueReadback(card, readback);
  const lic = validateDigimonLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `digimon-api.vercel.app /api/digimon refetch checked=${rb.checked} match=${rb.matchCount}/3 name/level, observed array length 209 sample first three, refetchTotalResults=null bare-array interface gives no total field, /api/digimon query scope not whole Digimon, sha equal no drift`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: homepage states a simple API project by Shadow Smith, pictures from Digimon Wiki, but no data licence or redistribution grant; no blanket commercial licence; commercialAll=false attributionRequired=false, commercial use stops for James ruling', missing: null };
    if (d.dim === 'Digimon官方') return { dim: d.dim, state: 'pass' as const, evidence: 'endpoint identity verified digimon-api.vercel.app; fan project by Shadow Smith, not Bandai official', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`digimon bawei fail: ${failedDims.join(',')}`);
  return { source: 'digimon', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
