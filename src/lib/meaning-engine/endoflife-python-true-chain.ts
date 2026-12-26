// 意义引擎第一百九十二门 endoflife.date Python 生命周期真链总装核
// (CMD254·liudi-real-s1m56-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(3.15 / 3.14 / 3.13)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;许可 checked-restricted
// (官方仓库 LICENSE 为 MIT,Copyright 2020 endoflife.date
// contributors,授软件与关联文档须保留版权与许可声明;API 文档页
// 未明示托管 API 生命周期数据 blanket 商用再分发许可,MIT 授权
// 不假设覆盖全部托管 API 数据商用),commercialAll=false、
// attributionRequired=true,商用停报掌舵人;
// 接口为裸数组未给总数字段 totalResults=null 不垫数,本次实查
// 返回 23 个周期、样本前三非全部明细;样本只收 cycle/latest/eol,
// 不收 releaseDate/support/pep/lts/latestReleaseDate 明细。
// 真读 done=复抓 /api/python.json HTTP200 3707B,sha256 与目录卡
// 全等无漂移,cycle/latest/eol match 3/3,再实查 23 个周期,
// 不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateEndoflifePythonCatalogCard, type EndoflifePythonCatalogCard,
} from './endoflife-python-catalog-card';
import {
  buildEndoflifePythonSendJudgePack, judgeEndoflifePythonBaweiInitial,
  type EndoflifePythonSendJudgePack, type EndoflifePythonBaweiDim,
} from './endoflife-python-send-judge-pack';
import { judgeEndoflifePythonBawei } from './endoflife-python-bawei-verdict';
import {
  validateEndoflifePythonTrueReadback, type EndoflifePythonTrueReadback,
} from './endoflife-python-true-readback';
import {
  validateEndoflifePythonLicenseCheck, type EndoflifePythonLicenseCheck,
} from './endoflife-python-license-check';

export type EndoflifePythonChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface EndoflifePythonChainStage {
  stage: string; state: EndoflifePythonChainStageState; evidence: string; pending: string | null;
}
export interface EndoflifePythonChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: EndoflifePythonBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface EndoflifePythonTrueChain {
  source: 'endoflife-python'; kind: 'endoflife-python-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: EndoflifePythonChainStage[];
  sendJudgePack: EndoflifePythonSendJudgePack;
  bawei: EndoflifePythonChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface EndoflifePythonTrueChainInput {
  catalog: EndoflifePythonCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleEndoflifePythonTrueChain(
  input: EndoflifePythonTrueChainInput,
): EndoflifePythonTrueChain {
  const card = validateEndoflifePythonCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildEndoflifePythonSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: EndoflifePythonTrueReadback | null = input.readback === undefined
    ? null : validateEndoflifePythonTrueReadback(card, input.readback);
  const lic: EndoflifePythonLicenseCheck | null = input.license === undefined
    ? null : validateEndoflifePythonLicenseCheck(sha, input.license);
  let bawei: EndoflifePythonChainBawei;
  if (rb && lic) {
    const v = judgeEndoflifePythonBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeEndoflifePythonBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('endoflife-python true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: EndoflifePythonChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=null(裸数组未给总数字段不垫数,本次实查23个周期、样本前三非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} sha256 identical to catalog card no drift trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => `${e.cycle}|${e.latest}|${e.eol}`).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,仓库 MIT 软件/文档授权须保留声明,托管 API 数据无 blanket 商用再分发许可,commercialAll=false attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'endoflife-python', kind: 'endoflife-python-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
