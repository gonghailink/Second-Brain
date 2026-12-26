// 意义引擎自动化沉没成本口径 · 真接线新功能片 (liudi-new-s5w221-1225, 2026-12-25)
//
// 管"已经花掉的钱该不该影响下一步":与边际片分工——边际管
// 再跑一轮增量收益对增量成本;成本管总花多少;本片管沉没
// 部分本身:已支出不可回收部分恒不进前瞻判定,继续/放弃只
// 比未来收益、未来成本与放弃残值,拿已花多少当继续理由判
// sunk-cost-fallacy(沉没成本谬误/承诺升级)。
// - 已支出须分账:spentUnits 总支出、recoverableUnits 可回收
//   部分(转售/复用/退款,须 recoveryEvidenceRef),沉没 =
//   总支出 − 可回收,逐数重算;可回收超总支出恒挡不垫;
//   声称沉没与重算不符判 sunk-mismatch;可回收无证据不采信
//   按零计并点名 recovery-unproven,不拿希望冒充残值。
// - 前瞻判定只看未来:futureBenefitUnits、futureCostUnits、
//   abandonValueUnits(现在放弃能拿回的残值)三件注入才判定,
//   缺一判 incomplete 不垫;继续净值 = 未来收益 − 未来成本,
//   须严格大于放弃残值才判 continue-forward,否则
//   abandon-forward;沉没大小恒不改变判定(同未来数、沉没
//   不同,判定必须相同——测试钉死)。
// - 谬误点名:justificationCitesSunk=true(以已花多少为继续
//   理由)判 sunk-cost-fallacy 优先于继续结论;承诺升级:
//   已连续追加轮数 escalationRounds 达注入上限且前瞻净值
//   非正判 escalation-of-commitment;未注入上限不判定。
// - 沉没占比 = 沉没/总支出,总支出零恒 null;占比上限注入
//   才判 sunk-heavy,未注入不判定。核销:writeOffRef 在且
//   前瞻判放弃判 written-off(账面核销≠真收回钱,明标);
//   无核销引用不冒充已核销。
// - 破例唯指挥官:前瞻判放弃仍要继续须指挥官批准并露出
//   override-used,自批不采信。运行须会员开关;法律保留恒
//   held-legal。摘要变更 compromised 优先一切;无支出证据
//   unknown-no-evidence;覆盖分母未注入恒 null;凭证字段/
//   坏配置直接抛。一律抽象单位,price=null,不写死价格。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   continueAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。

export interface AutoAcquireSunkCostCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  spentUnits?: number | null;
  recoverableUnits?: number | null;
  recoveryEvidenceRef?: string;
  futureBenefitUnits?: number | null;
  futureCostUnits?: number | null;
  abandonValueUnits?: number | null;
  justificationCitesSunk?: boolean;
  escalationRounds?: number;
  writeOffRef?: string;
  declaredSunkUnits?: number | null;
  declaredFingerprint?: string;
  now: string;
  overrideApprovalRef?: string;
  overrideApproverRole?: 'commander' | 'self' | 'other';
}

export interface AutoAcquireSunkCostConfig {
  maxSunkRatio?: number;
  escalationRoundLimit?: number;
  expectedJobs?: number;
}

export type AutoAcquireSunkCostVerdict =
  | 'continue-forward'
  | 'abandon-forward'
  | 'sunk-cost-fallacy'
  | 'escalation-of-commitment'
  | 'sunk-heavy'
  | 'written-off'
  | 'incomplete'
  | 'sunk-mismatch'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised'
  | 'unknown-no-evidence';

export interface AutoAcquireSunkCostResult {
  jobId: string;
  verdict: AutoAcquireSunkCostVerdict;
  spentUnits: number | null;
  recoverableUnits: number;
  recoveryProven: boolean;
  sunkUnits: number | null;
  sunkRatio: number | null;
  forwardNetUnits: number | null;
  abandonValueUnits: number | null;
  overrideUsed: boolean;
  continueAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  reasons: string[];
}

export interface AutoAcquireSunkCostSummary {
  jobs: number;
  continueForward: number;
  abandonForward: number;
  fallacy: number;
  totalSunkUnits: number;
  coverageRatio: number | null;
  fingerprint: string;
  fingerprintMatches: boolean | null;
  duplicateAssets: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST = /^[0-9a-f]{64}$/i;
const FORBIDDEN = /credential|secret|password|api[_-]?key|token/i;

function bad(msg: string): never { throw new Error(msg); }
function num(v: unknown, name: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) bad(`${name} 非有限数`);
  return v;
}
function nonNeg(v: number | null | undefined, name: string): number | null {
  if (v == null) return null;
  num(v, name);
  if (v < 0) bad(`${name} 不得为负`);
  return v;
}
function fnv(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}

export function evaluateAutoAcquireSunkCost(
  c: AutoAcquireSunkCostCase,
  config: AutoAcquireSunkCostConfig = {},
  enabled = false,
): AutoAcquireSunkCostResult {
  if (!c.jobId || !c.assetRef) bad('jobId/assetRef 必填');
  if (!DIGEST.test(c.payloadDigest) || !DIGEST.test(c.currentDigest)) bad('摘要须64位');
  if (!Number.isFinite(Date.parse(c.now))) bad('now 非法');
  for (const ref of [c.recoveryEvidenceRef, c.writeOffRef, c.overrideApprovalRef]) {
    if (ref && FORBIDDEN.test(ref)) bad('凭证字段恒挡');
  }
  for (const [k, v] of Object.entries(config)) if (v !== undefined) num(v, k);
  const spent = nonNeg(c.spentUnits, 'spentUnits');
  const claimedRecoverable = nonNeg(c.recoverableUnits, 'recoverableUnits') ?? 0;
  const futureBenefit = nonNeg(c.futureBenefitUnits, 'futureBenefitUnits');
  const futureCost = nonNeg(c.futureCostUnits, 'futureCostUnits');
  const abandonValue = nonNeg(c.abandonValueUnits, 'abandonValueUnits');
  if (spent !== null && claimedRecoverable > spent) bad('可回收超总支出恒挡');
  if (c.escalationRounds !== undefined) {
    num(c.escalationRounds, 'escalationRounds');
    if (c.escalationRounds < 0 || !Number.isInteger(c.escalationRounds)) bad('追加轮数须非负整数');
  }
  const reasons: string[] = [];
  const recoveryProven = claimedRecoverable === 0 || Boolean(c.recoveryEvidenceRef);
  const recoverable = recoveryProven ? claimedRecoverable : 0;
  if (!recoveryProven) reasons.push('recovery-unproven 可回收无证据按零计,不拿希望冒充残值');
  const sunk = spent === null ? null : spent - recoverable;
  const sunkRatio = spent !== null && spent > 0 && sunk !== null ? sunk / spent : null;
  const forwardNet = futureBenefit !== null && futureCost !== null
    ? futureBenefit - futureCost : null;
  const forwardComplete = forwardNet !== null && abandonValue !== null;
  const overrideUsed = Boolean(c.overrideApprovalRef && c.overrideApproverRole === 'commander');
  if (c.overrideApprovalRef && !overrideUsed) reasons.push('自批/他人批准不采信');

  let verdict: AutoAcquireSunkCostVerdict;
  if (c.payloadDigest.toLowerCase() !== c.currentDigest.toLowerCase()) {
    verdict = 'compromised'; reasons.push('摘要变更 compromised 优先');
  } else if (c.legalHold) {
    verdict = 'held-legal'; reasons.push('法律保留恒挡');
  } else if (!c.membershipSwitchRef) {
    verdict = 'membership-switch-missing'; reasons.push('运行须会员开关引用');
  } else if (spent === null) {
    verdict = 'unknown-no-evidence'; reasons.push('无已支出证据,沉没恒 null 不垫');
  } else if (c.declaredSunkUnits != null && c.declaredSunkUnits !== sunk) {
    verdict = 'sunk-mismatch'; reasons.push('声明沉没与重算(总支出−可回收)不符');
  } else if (c.justificationCitesSunk) {
    verdict = 'sunk-cost-fallacy';
    reasons.push('以已花多少为继续理由是沉没成本谬误,沉没恒不进前瞻判定');
  } else if (!forwardComplete) {
    verdict = 'incomplete';
    reasons.push('未来收益/未来成本/放弃残值缺一不垫判定');
  } else if (
    config.escalationRoundLimit !== undefined
    && (c.escalationRounds ?? 0) >= config.escalationRoundLimit
    && forwardNet !== null && forwardNet <= 0 && !overrideUsed
  ) {
    verdict = 'escalation-of-commitment';
    reasons.push(`已连续追加 ${c.escalationRounds} 轮达上限且前瞻净值非正,承诺升级恒挡`);
  } else if (forwardNet !== null && abandonValue !== null && forwardNet <= abandonValue && !overrideUsed) {
    verdict = c.writeOffRef ? 'written-off' : 'abandon-forward';
    reasons.push(c.writeOffRef
      ? '前瞻净值不超放弃残值且有核销引用,账面核销≠真收回钱'
      : '前瞻净值不超放弃残值,放弃优于继续,沉没不改变判定');
  } else if (
    config.maxSunkRatio !== undefined && sunkRatio !== null && sunkRatio > config.maxSunkRatio
  ) {
    verdict = 'sunk-heavy'; reasons.push('沉没占比超注入上限,露出警告');
  } else {
    verdict = 'continue-forward';
    reasons.push('前瞻净值严格大于放弃残值,继续只因未来划算不因已花多少');
    if (overrideUsed) reasons.push('override-used 指挥官破例露出');
  }
  const passed = enabled && verdict === 'continue-forward';
  return {
    jobId: c.jobId, verdict,
    spentUnits: spent, recoverableUnits: recoverable, recoveryProven,
    sunkUnits: sunk, sunkRatio,
    forwardNetUnits: forwardNet, abandonValueUnits: abandonValue,
    overrideUsed, continueAllowed: passed, passed,
    delivered: false, accepted: false, price: null, chainClosed: false,
    reasons,
  };
}

export function summarizeAutoAcquireSunkCost(
  cases: AutoAcquireSunkCostCase[],
  config: AutoAcquireSunkCostConfig = {},
  enabled = false,
): AutoAcquireSunkCostSummary {
  if (cases.length === 0) bad('空批不通过');
  const results = cases.map((c) => evaluateAutoAcquireSunkCost(c, config, enabled));
  const assets = new Map<string, number>();
  for (const c of cases) assets.set(c.assetRef, (assets.get(c.assetRef) ?? 0) + 1);
  const duplicateAssets = [...assets.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const fingerprint = fnv(results.map((r) => `${r.jobId}:${r.verdict}:${r.sunkUnits}`).join('|'));
  const declared = cases[0].declaredFingerprint;
  return {
    jobs: cases.length,
    continueForward: results.filter((r) => r.verdict === 'continue-forward').length,
    abandonForward: results.filter((r) => r.verdict === 'abandon-forward' || r.verdict === 'written-off').length,
    fallacy: results.filter((r) => r.verdict === 'sunk-cost-fallacy').length,
    totalSunkUnits: results.reduce((s, r) => s + (r.sunkUnits ?? 0), 0),
    coverageRatio: config.expectedJobs ? cases.length / config.expectedJobs : null,
    fingerprint,
    fingerprintMatches: declared === undefined ? null : declared === fingerprint,
    duplicateAssets,
    passed: enabled && duplicateAssets.length === 0 && results.every((r) => r.passed),
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertAutoAcquireSunkCostContinuable(
  c: AutoAcquireSunkCostCase,
  config: AutoAcquireSunkCostConfig = {},
  enabled = false,
): AutoAcquireSunkCostResult {
  const r = evaluateAutoAcquireSunkCost(c, config, enabled);
  if (!r.continueAllowed) bad(`沉没判定 ${r.verdict} 不许继续`);
  return r;
}
