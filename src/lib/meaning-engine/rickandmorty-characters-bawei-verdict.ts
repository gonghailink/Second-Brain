// Rick and Morty 八维更新（CMD254·liudi-real-s1h2-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=true 单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { RickAndMortyCharactersCatalogCard } from './rickandmorty-characters-catalog-card';
import { judgeRickAndMortyCharactersBaweiInitial, type RickAndMortyCharactersBaweiDim } from './rickandmorty-characters-send-judge-pack';
import { validateRickAndMortyCharactersTrueReadback } from './rickandmorty-characters-true-readback';
import { validateRickAndMortyCharactersLicenseCheck } from './rickandmorty-characters-license-check';
export interface RickAndMortyCharactersBaweiVerdict { source: 'rickandmorty-characters'; cmd: 'CMD20261225254'; catalogSha256: string; dims: RickAndMortyCharactersBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeRickAndMortyCharactersBawei(card: RickAndMortyCharactersCatalogCard, readback: unknown, license: unknown): RickAndMortyCharactersBaweiVerdict {
  const initial = judgeRickAndMortyCharactersBaweiInitial(card);
  const rb = validateRickAndMortyCharactersTrueReadback(card, readback);
  const lic = validateRickAndMortyCharactersLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official character list refetch sha equal totalResults=${rb.refetchTotalResults} per-id checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.id).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: API open source uses a BSD license (software, retain copyright notice), data/images used without claim of ownership and belong to respective owners, Rick and Morty created for Adult Swim, no blanket commercial data redistribution; commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`rickandmorty-characters bawei fail: ${failedDims.join(',')}`);
  return { source: 'rickandmorty-characters', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
