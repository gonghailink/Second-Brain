// PokéAPI 宝可梦物种八维更新（CMD254·liudi-real-s2e2-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=true 单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { PokeapiPokemonCatalogCard } from './pokeapi-pokemon-catalog-card';
import { judgePokeapiPokemonBaweiInitial, type PokeapiPokemonBaweiDim } from './pokeapi-pokemon-send-judge-pack';
import { validatePokeapiTrueReadback } from './pokeapi-pokemon-true-readback';
import { validatePokeapiLicenseCheck } from './pokeapi-pokemon-license-check';
export interface PokeapiBaweiVerdict { source: 'pokeapi-pokemon'; cmd: 'CMD20261225254'; catalogSha256: string; dims: PokeapiPokemonBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgePokeapiBawei(card: PokeapiPokemonCatalogCard, readback: unknown, license: unknown): PokeapiBaweiVerdict {
  const initial = judgePokeapiPokemonBaweiInitial(card);
  const rb = validatePokeapiTrueReadback(card, readback);
  const lic = validatePokeapiLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official pokemon?limit=3 refetch sha equal totalResults=${rb.refetchTotalResults} per-id checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.id).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: BSD-style software license, Pokémon trademarks of Nintendo, no unconditional commercial redistribution, commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`pokeapi-pokemon bawei fail: ${failedDims.join(',')}`);
  return { source: 'pokeapi-pokemon', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
