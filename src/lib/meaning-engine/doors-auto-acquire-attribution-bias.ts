// 意义引擎自动化归因偏差口径 · 真接线新功能片 (liudi-new-s5w250-1225, 2026-12-25)
//
// 管"结果一出先怪人/先怪源,不看处境":与光环/对比/确认偏差
// 分工——光环管突出特征拖偏无关维度,对比管极端邻居衬偏评分,
// 确认偏差管证据挑拣;本片管归因偏差(fundamental attribution
// error)本身——把结果过度归因于对象内在性情/源本身质量,低估
// 情境因素(时段/限流/样本构成/外部冲击),采集层拿"这源不行"
// 冒充"这源在坏情境下测的"。
// - 双账先行:每条归因须同时登记性情证据强度与情境证据强度
//   (独立证据,非结论本身)及声明性情占比;证据隐含占比=性情
//   /(性情+情境)逐条重算,偏差=声明占比−隐含占比逐条露出。
//   全批情境证据恒零判 no-situational-account(根本没记情境账,
//   无从诊归因,更不许默认情境为零);性情证据恒零同判
//   no-dispositional-account。无记录判 unknown-no-evidence,
//   记录无证据引用判 evidence-unproven。
// - 判定:平均偏差超注入容忍带判 dispositional-overattribution
//   (过度怪人/怪源);反向超带判 situational-overattribution
//   (过度怪情境,分开记不许混报);带内判 calibrated。容忍带
//   未注入判 tolerance-not-injected,不垫默认;样本门未注入或
//   不足判 insufficient-sample。
// - 自利分账:成功/失败两组平均偏差分开登记,自利指数=成功组
//   偏差−失败组偏差(成功多归性情、失败多归情境即指数为正);
//   指数超容忍带在理由中点名 self-serving-pattern,不藏。任一
//   组为空该组偏差与指数恒 null,不猜。
// - 声明对版:声明平均偏差与重算差超容忍带判 claim-mismatch,
//   不许挑好看的归因报。占比须在[0,1],证据强度须非负且每条
//   两账不同时为零,否则直接抛。
// - 破例唯指挥官:明知归因敏感仍按性情结论处置须指挥官批准并
//   露出 override-used,自批不采信。运行须会员开关;法律保留
//   恒 held-legal。摘要变更 compromised 优先一切;覆盖分母未
//   注入恒 null。一律抽象量,price=null。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   estimateAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。

export interface AutoAcquireAttributionRecord {
  outcome: 'success' | 'failure' | 'neutral';
  dispositionEvidence: number;
  situationEvidence: number;
  claimedDispositionShare: number;
  evidenceRef?: string;
}

export interface AutoAcquireAttributionCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  records?: AutoAcquireAttributionRecord[];
  claimedMeanBias?: number;
  declaredFingerprint?: string;
  now: string;
  overrideApprovalRef?: string;
  overrideApproverRole?: 'commander' | 'self' | 'other';
}

export interface AutoAcquireAttributionConfig {
  tolerance?: number;
  minRecords?: number;
  expectedJobs?: number;
}

export type AutoAcquireAttributionVerdict =
  | 'calibrated'
  | 'dispositional-overattribution'
  | 'situational-overattribution'
  | 'claim-mismatch'
  | 'no-situational-account'
  | 'no-dispositional-account'
  | 'evidence-unproven'
  | 'insufficient-sample'
  | 'tolerance-not-injected'
  | 'unknown-no-evidence'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised';

export interface AutoAcquireAttributionResult {
  jobId: string;
  verdict: AutoAcquireAttributionVerdict;
  recordCount: number;
  meanClaimedShare: number | null;
  meanImpliedShare: number | null;
  meanBias: number | null;
  successBias: number | null;
  failureBias: number | null;
  selfServingIndex: number | null;
  overrideUsed: boolean;
  estimateAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  reasons: string[];
}

export interface AutoAcquireAttributionSummary {
  jobs: number;
  valid: number;
  dispositionalOverattribution: number;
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
function fnv(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}
function mean(xs: number[]): number { return xs.reduce((a, x) => a + x, 0) / xs.length; }

export function evaluateAutoAcquireAttributionBias(
  c: AutoAcquireAttributionCase,
  config: AutoAcquireAttributionConfig = {},
  enabled = false,
): AutoAcquireAttributionResult {
  if (!c.jobId || !c.assetRef) bad('jobId/assetRef 必填');
  if (!DIGEST.test(c.payloadDigest) || !DIGEST.test(c.currentDigest)) bad('摘要须64位');
  if (!Number.isFinite(Date.parse(c.now))) bad('now 非法');
  if (c.overrideApprovalRef && FORBIDDEN.test(c.overrideApprovalRef)) bad('凭证字段恒挡');
  if (config.tolerance !== undefined && (!Number.isFinite(config.tolerance) || config.tolerance < 0)) bad('tolerance 非法');
  if (config.minRecords !== undefined &&
      (!Number.isInteger(config.minRecords) || config.minRecords < 1)) bad('minRecords 非法');
  if (c.claimedMeanBias !== undefined && !Number.isFinite(c.claimedMeanBias)) bad('claimedMeanBias 非法');
  const records = c.records ?? [];
  for (const r of records) {
    if (r.outcome !== 'success' && r.outcome !== 'failure' && r.outcome !== 'neutral') bad('outcome 未知');
    if (!Number.isFinite(r.dispositionEvidence) || !Number.isFinite(r.situationEvidence) ||
        r.dispositionEvidence < 0 || r.situationEvidence < 0) bad('证据强度须非负有限');
    if (r.dispositionEvidence === 0 && r.situationEvidence === 0) bad('双账同时为零无从归因');
    if (!Number.isFinite(r.claimedDispositionShare) ||
        r.claimedDispositionShare < 0 || r.claimedDispositionShare > 1) bad('声明占比须在[0,1]');
  }
  const overrideUsed = Boolean(c.overrideApprovalRef && c.overrideApproverRole === 'commander');
  const base = {
    jobId: c.jobId, recordCount: records.length, overrideUsed,
    estimateAllowed: false, passed: false,
    delivered: false as const, accepted: false as const, price: null, chainClosed: false as const,
  };
  const done = (verdict: AutoAcquireAttributionVerdict, reasons: string[],
    extra: Partial<AutoAcquireAttributionResult> = {}): AutoAcquireAttributionResult => ({
    ...base, verdict, meanClaimedShare: null, meanImpliedShare: null, meanBias: null,
    successBias: null, failureBias: null, selfServingIndex: null, reasons, ...extra,
    estimateAllowed: enabled && verdict === 'calibrated',
    passed: enabled && verdict === 'calibrated',
  });
  if (c.payloadDigest.toLowerCase() !== c.currentDigest.toLowerCase()) return done('compromised', ['摘要变更']);
  if (c.legalHold) return done('held-legal', ['法律保留']);
  if (!c.membershipSwitchRef) return done('membership-switch-missing', ['运行须会员开关']);
  if (records.length === 0) return done('unknown-no-evidence', ['无归因记录不许说怪人还是怪情境']);
  if (records.some((r) => !r.evidenceRef)) return done('evidence-unproven', ['归因记录无证据引用']);
  const implied = records.map((r) => r.dispositionEvidence / (r.dispositionEvidence + r.situationEvidence));
  const biases = records.map((r, i) => r.claimedDispositionShare - implied[i]);
  const groupBias = (o: string): number | null => {
    const xs = biases.filter((_, i) => records[i].outcome === o);
    return xs.length ? mean(xs) : null;
  };
  const successBias = groupBias('success');
  const failureBias = groupBias('failure');
  const extra = {
    meanClaimedShare: mean(records.map((r) => r.claimedDispositionShare)),
    meanImpliedShare: mean(implied),
    meanBias: mean(biases),
    successBias, failureBias,
    selfServingIndex: successBias !== null && failureBias !== null ? successBias - failureBias : null,
  };
  if (records.every((r) => r.situationEvidence === 0)) {
    return done('no-situational-account', ['情境账恒零,根本没记情境不许默认情境为零'], extra);
  }
  if (records.every((r) => r.dispositionEvidence === 0)) {
    return done('no-dispositional-account', ['性情账恒零,无从诊过度怪人'], extra);
  }
  if (config.minRecords === undefined || records.length < config.minRecords) {
    return done('insufficient-sample', ['样本门未注入或不足'], extra);
  }
  if (config.tolerance === undefined) return done('tolerance-not-injected', ['容忍带未注入不垫默认'], extra);
  const tol = config.tolerance;
  if (c.claimedMeanBias !== undefined && Math.abs(c.claimedMeanBias - extra.meanBias) > tol) {
    return done('claim-mismatch',
      [`声明平均偏差${c.claimedMeanBias}与重算${extra.meanBias}不符`], extra);
  }
  const selfServing = extra.selfServingIndex !== null && extra.selfServingIndex > tol
    ? [`self-serving-pattern:自利指数${extra.selfServingIndex}`] : [];
  if (extra.meanBias > tol) {
    return done('dispositional-overattribution',
      [`声明性情占比均值${extra.meanClaimedShare}超证据隐含${extra.meanImpliedShare},平均偏差${extra.meanBias}`,
       ...selfServing, ...(overrideUsed ? ['override-used'] : [])], extra);
  }
  if (extra.meanBias < -tol) {
    return done('situational-overattribution',
      [`声明性情占比均值${extra.meanClaimedShare}低于证据隐含${extra.meanImpliedShare},平均偏差${extra.meanBias},过度怪情境分开记`,
       ...selfServing], extra);
  }
  return done('calibrated', ['归因占比贴双账证据,不怪人不怪情境', ...selfServing], extra);
}

export function assertAutoAcquireAttributionBiasAllowed(r: AutoAcquireAttributionResult): void {
  if (!r.estimateAllowed) bad(`归因偏差口径未放行:${r.verdict}`);
}

export function summarizeAutoAcquireAttributionBias(
  cases: AutoAcquireAttributionCase[],
  config: AutoAcquireAttributionConfig = {},
  enabled = false,
): AutoAcquireAttributionSummary {
  const results = cases.map((c) => evaluateAutoAcquireAttributionBias(c, config, enabled));
  const seen = new Map<string, number>();
  for (const c of cases) seen.set(c.assetRef, (seen.get(c.assetRef) ?? 0) + 1);
  const duplicateAssets = [...seen.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const fingerprint = fnv(results.map((r) => `${r.jobId}:${r.verdict}`).join('|'));
  const declared = cases.find((c) => c.declaredFingerprint)?.declaredFingerprint;
  const valid = results.filter((r) => r.verdict === 'calibrated').length;
  return {
    jobs: cases.length, valid,
    dispositionalOverattribution: results.filter((r) => r.verdict === 'dispositional-overattribution').length,
    coverageRatio: config.expectedJobs ? cases.length / config.expectedJobs : null,
    fingerprint, fingerprintMatches: declared ? declared === fingerprint : null,
    duplicateAssets,
    passed: enabled && cases.length > 0 && valid === cases.length && duplicateAssets.length === 0,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}
