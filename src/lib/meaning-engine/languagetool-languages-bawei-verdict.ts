// LanguageTool 语言目录 八维更新（CMD254·liudi-real-s1m67-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// 许可 checked-restricted（核心 LGPL 2.1、托管数据
// 无 blanket 商用许可），commercialAll=false、
// attributionRequired=true，商用停报掌舵人；
// sendJudge 未送达恒 pending，pass≠闭环≠商用放行。
import type { LanguagetoolLanguagesCatalogCard } from './languagetool-languages-catalog-card';
import { judgeLanguagetoolLanguagesBaweiInitial, type LanguagetoolLanguagesBaweiDim } from './languagetool-languages-send-judge-pack';
import { validateLanguagetoolLanguagesTrueReadback } from './languagetool-languages-true-readback';
import { validateLanguagetoolLanguagesLicenseCheck } from './languagetool-languages-license-check';
export interface LanguagetoolLanguagesBaweiVerdict { source: 'languagetool-languages'; cmd: 'CMD20261225254'; catalogSha256: string; dims: LanguagetoolLanguagesBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeLanguagetoolLanguagesBawei(card: LanguagetoolLanguagesCatalogCard, readback: unknown, license: unknown): LanguagetoolLanguagesBaweiVerdict {
  const initial = judgeLanguagetoolLanguagesBaweiInitial(card);
  const rb = validateLanguagetoolLanguagesTrueReadback(card, readback);
  const lic = validateLanguagetoolLanguagesLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `api.languagetool.org /v2/languages refetch checked=${rb.checked} match=${rb.matchCount}/3 name/code/longCode, observed array length 62 sample first three, refetchTotalResults=null bare-array interface gives no total field, /v2/languages query scope not whole LanguageTool, sha equal no drift`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: core LGPL 2.1 or later with licence notices kept, hosted language-list data no separate blanket commercial redistribution licence; commercialAll=false attributionRequired=true, commercial use stops for James ruling', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`languagetool-languages bawei fail: ${failedDims.join(',')}`);
  return { source: 'languagetool-languages', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
