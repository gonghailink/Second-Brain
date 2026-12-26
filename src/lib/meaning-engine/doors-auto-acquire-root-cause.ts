// 数据源自动化获取偏差根因口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收,增源只改队列不再逐源手工派单,
//  指挥官只验收偏差 · liudi-new-s5w166-1225)
//
// 与偏差台账/修复/销账片的分工:台账管偏差登记、修复管怎么修、销账管关单;
// 本片管修之前先答清「为什么会发生」——根因没查清就修,是拿补丁盖症状,
// 同类偏差必重开。不许把症状当根因,也不许无证据拍脑袋定根因:
// - 根因分类分账:parser-compat(解析器兼容)/ official-gate(官方门登记)/
//   disconnected(断连)/ queue(队列登记)/ schedule(闹钟例程)/
//   legal-gate(合法门)/ catalog(目录卡读回)/ unknown(未查清);
//   unknown 恒不算查清,逐项点名,不拿 unknown 凑根因齐。
// - 假设先行:每条根因先登记 hypothesis(假设+证据指针+提出人),
//   再由非提出人确认 confirmed 或驳回 rejected;自提自确拒;
//   确认须复现/对照证据,驳回须理由+证据;已确/已驳不可改判,
//   改判走新假设另账,旧账不删。
// - 因果链深度:chainDepth 记录追问层数(表象=1),低于下限(可配,
//   默认 3 只是口径起点不冒充定版)确认时逐项点名 shallow,
//   passed 恒 false——只追一层就定根因不算查清。
// - 系统性点名:同一分类确认根因达阈值(可配,默认 2 口径起点)
//   点名 systemicCategories,须指挥官复核(requiresCommanderReview),
//   不许逐件当个案修掉掩盖共性毛病。
// - 防重演必填:确认根因须带 preventionRef(防重演措施指针:
//   解析器修法/门形规则/队列校验等),无防重演不许确认——
//   只知道为什么、没堵住下次,不算根因闭环。
// - 查清率如实报:confirmed/(全部假设),空账恒 null 不垫 0%;
//   待确认逐项点名;空账恒不通过(无假设≠无根因问题)。
// - 默认关 fail-closed:enabled 默认 false,关着登记/确认/驳回直接抛,
//   汇总只读出数但 passed 恒 false。本片纯内存口径模型,不真跑、
//   不真修、不碰 D1、不推仓。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。
//   220/221/222 为指挥官报数,本席未独立核验,不进根因判定。

export type AutoAcquireRootCauseCategory =
  | 'parser-compat'
  | 'official-gate'
  | 'disconnected'
  | 'queue'
  | 'schedule'
  | 'legal-gate'
  | 'catalog'
  | 'unknown';

export type AutoAcquireRootCauseState =
  | 'hypothesis'
  | 'confirmed'
  | 'rejected';

export interface AutoAcquireRootCauseInput {
  causeId: string;
  deviationId: string;
  category: AutoAcquireRootCauseCategory;
  /** 根因假设一句话;空串不受理。 */
  statement: string;
  /** 因果链追问层数,表象=1;须为正整数。 */
  chainDepth: number;
  proposedBy: string;
  proposedAt: string;
  /** 假设依据证据指针;空串不受理。 */
  evidenceRef: string;
}

export interface AutoAcquireRootCauseEntry extends AutoAcquireRootCauseInput {
  state: AutoAcquireRootCauseState;
  decidedBy: string | null;
  decidedAt: string | null;
  decisionEvidenceRef: string | null;
  preventionRef: string | null;
  rejectReason: string | null;
}

export interface AutoAcquireRootCauseBook {
  enabled: boolean;
  entries: Map<string, AutoAcquireRootCauseEntry>;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireRootCauseOptions {
  /** 确认所需最小因果链深度;默认 3 口径起点非定版。 */
  minChainDepth?: number;
  /** 同分类确认达此数点名系统性;默认 2 口径起点非定版。 */
  systemicThreshold?: number;
}

export interface AutoAcquireRootCauseSummary {
  total: number;
  hypothesis: number;
  confirmed: number;
  rejected: number;
  byCategory: Record<AutoAcquireRootCauseCategory, number>;
  confirmedByCategory: Record<AutoAcquireRootCauseCategory, number>;
  /** 待确认逐项点名。 */
  pendingCauses: { causeId: string; deviationId: string }[];
  /** 分类 unknown 的逐项点名,恒不算查清。 */
  unknownCauses: { causeId: string; deviationId: string }[];
  /** 已确认但链深低于下限的逐项点名。 */
  shallowCauses: { causeId: string; deviationId: string; chainDepth: number }[];
  /** 同分类确认达阈值的系统性分类逐项点名。 */
  systemicCategories: {
    category: AutoAcquireRootCauseCategory;
    confirmed: number;
  }[];
  requiresCommanderReview: boolean;
  /** confirmed/全部假设;空账恒 null 不垫数。 */
  confirmedRate: number | null;
  /** 开关开、账非空、无待确认、无 unknown、无浅层、系统性已复核才 true。 */
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const CATEGORIES: readonly AutoAcquireRootCauseCategory[] = [
  'parser-compat',
  'official-gate',
  'disconnected',
  'queue',
  'schedule',
  'legal-gate',
  'catalog',
  'unknown',
];

export function createAutoAcquireRootCauseBook(
  enabled = false,
): AutoAcquireRootCauseBook {
  return {
    enabled,
    entries: new Map(),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function assertEnabled(book: AutoAcquireRootCauseBook): void {
  if (!book.enabled) throw new Error('auto-acquire-root-cause-disabled');
}

function parseTime(value: string, label: string): number {
  const ms = Date.parse(value);
  if (!value || Number.isNaN(ms)) {
    throw new Error(`auto-acquire-root-cause-bad-time:${label}:${value}`);
  }
  return ms;
}

/** 登记根因假设:分类/陈述/链深/证据必填,重复 id 抛不双计。 */
export function proposeAutoAcquireRootCause(
  book: AutoAcquireRootCauseBook,
  input: AutoAcquireRootCauseInput,
): AutoAcquireRootCauseEntry {
  assertEnabled(book);
  if (
    !input.causeId ||
    !input.deviationId ||
    !input.statement ||
    !input.proposedBy
  ) {
    throw new Error('auto-acquire-root-cause-incomplete');
  }
  if (!CATEGORIES.includes(input.category)) {
    throw new Error(
      `auto-acquire-root-cause-category-unknown:${input.category}`,
    );
  }
  if (!input.evidenceRef) {
    throw new Error('auto-acquire-root-cause-evidence-required');
  }
  if (!Number.isInteger(input.chainDepth) || input.chainDepth < 1) {
    throw new Error('auto-acquire-root-cause-bad-chain-depth');
  }
  if (book.entries.has(input.causeId)) {
    throw new Error(`auto-acquire-root-cause-duplicate:${input.causeId}`);
  }
  parseTime(input.proposedAt, 'proposedAt');
  const entry: AutoAcquireRootCauseEntry = {
    ...input,
    state: 'hypothesis',
    decidedBy: null,
    decidedAt: null,
    decisionEvidenceRef: null,
    preventionRef: null,
    rejectReason: null,
  };
  book.entries.set(input.causeId, entry);
  return entry;
}

/**
 * 确认根因:非提出人确认,须复现/对照证据+防重演措施指针;
 * unknown 分类不许确认(未查清就定根因是假查清)。
 */
export function confirmAutoAcquireRootCause(
  book: AutoAcquireRootCauseBook,
  causeId: string,
  decidedBy: string,
  decisionEvidenceRef: string,
  preventionRef: string,
  at: string,
): AutoAcquireRootCauseEntry {
  assertEnabled(book);
  const entry = book.entries.get(causeId);
  if (!entry) throw new Error(`auto-acquire-root-cause-unknown:${causeId}`);
  if (entry.state !== 'hypothesis') {
    throw new Error(
      `auto-acquire-root-cause-already-decided:${causeId}:${entry.state}`,
    );
  }
  if (entry.category === 'unknown') {
    throw new Error('auto-acquire-root-cause-unknown-not-confirmable');
  }
  if (!decidedBy || decidedBy === entry.proposedBy) {
    throw new Error('auto-acquire-root-cause-self-confirm-forbidden');
  }
  if (!decisionEvidenceRef) {
    throw new Error('auto-acquire-root-cause-decision-evidence-required');
  }
  if (!preventionRef) {
    throw new Error('auto-acquire-root-cause-prevention-required');
  }
  const decidedMs = parseTime(at, 'decidedAt');
  if (decidedMs < parseTime(entry.proposedAt, 'proposedAt')) {
    throw new Error('auto-acquire-root-cause-decide-before-propose');
  }
  entry.state = 'confirmed';
  entry.decidedBy = decidedBy;
  entry.decidedAt = at;
  entry.decisionEvidenceRef = decisionEvidenceRef;
  entry.preventionRef = preventionRef;
  return entry;
}

/** 驳回假设:非提出人驳回,须理由+证据;驳回≠偏差不存在,走新假设另账。 */
export function rejectAutoAcquireRootCause(
  book: AutoAcquireRootCauseBook,
  causeId: string,
  decidedBy: string,
  decisionEvidenceRef: string,
  rejectReason: string,
  at: string,
): AutoAcquireRootCauseEntry {
  assertEnabled(book);
  const entry = book.entries.get(causeId);
  if (!entry) throw new Error(`auto-acquire-root-cause-unknown:${causeId}`);
  if (entry.state !== 'hypothesis') {
    throw new Error(
      `auto-acquire-root-cause-already-decided:${causeId}:${entry.state}`,
    );
  }
  if (!decidedBy || decidedBy === entry.proposedBy) {
    throw new Error('auto-acquire-root-cause-self-confirm-forbidden');
  }
  if (!decisionEvidenceRef) {
    throw new Error('auto-acquire-root-cause-decision-evidence-required');
  }
  if (!rejectReason) {
    throw new Error('auto-acquire-root-cause-reject-reason-required');
  }
  const decidedMs = parseTime(at, 'decidedAt');
  if (decidedMs < parseTime(entry.proposedAt, 'proposedAt')) {
    throw new Error('auto-acquire-root-cause-decide-before-propose');
  }
  entry.state = 'rejected';
  entry.decidedBy = decidedBy;
  entry.decidedAt = at;
  entry.decisionEvidenceRef = decisionEvidenceRef;
  entry.rejectReason = rejectReason;
  return entry;
}

/**
 * 汇总:逐态/分类分账+待确认/unknown/浅层逐项点名+系统性点名+查清率。
 * systemicReviewed 由调用方注入指挥官已复核证据标记,不注入恒未复核。
 */
export function summarizeAutoAcquireRootCause(
  book: AutoAcquireRootCauseBook,
  options: AutoAcquireRootCauseOptions = {},
  systemicReviewed = false,
): AutoAcquireRootCauseSummary {
  const minChainDepth = options.minChainDepth ?? 3;
  const systemicThreshold = options.systemicThreshold ?? 2;
  if (!Number.isInteger(minChainDepth) || minChainDepth < 1) {
    throw new Error('auto-acquire-root-cause-bad-min-chain-depth');
  }
  if (!Number.isInteger(systemicThreshold) || systemicThreshold < 1) {
    throw new Error('auto-acquire-root-cause-bad-systemic-threshold');
  }
  const byCategory = Object.fromEntries(
    CATEGORIES.map((c) => [c, 0]),
  ) as Record<AutoAcquireRootCauseCategory, number>;
  const confirmedByCategory = Object.fromEntries(
    CATEGORIES.map((c) => [c, 0]),
  ) as Record<AutoAcquireRootCauseCategory, number>;
  const pendingCauses: AutoAcquireRootCauseSummary['pendingCauses'] = [];
  const unknownCauses: AutoAcquireRootCauseSummary['unknownCauses'] = [];
  const shallowCauses: AutoAcquireRootCauseSummary['shallowCauses'] = [];
  let hypothesis = 0;
  let confirmed = 0;
  let rejected = 0;
  for (const entry of book.entries.values()) {
    byCategory[entry.category] += 1;
    if (entry.category === 'unknown' && entry.state !== 'rejected') {
      unknownCauses.push({
        causeId: entry.causeId,
        deviationId: entry.deviationId,
      });
    }
    if (entry.state === 'hypothesis') {
      hypothesis += 1;
      pendingCauses.push({
        causeId: entry.causeId,
        deviationId: entry.deviationId,
      });
    } else if (entry.state === 'confirmed') {
      confirmed += 1;
      confirmedByCategory[entry.category] += 1;
      if (entry.chainDepth < minChainDepth) {
        shallowCauses.push({
          causeId: entry.causeId,
          deviationId: entry.deviationId,
          chainDepth: entry.chainDepth,
        });
      }
    } else {
      rejected += 1;
    }
  }
  const systemicCategories = CATEGORIES.filter(
    (c) => c !== 'unknown' && confirmedByCategory[c] >= systemicThreshold,
  ).map((category) => ({ category, confirmed: confirmedByCategory[category] }));
  const total = book.entries.size;
  return {
    total,
    hypothesis,
    confirmed,
    rejected,
    byCategory,
    confirmedByCategory,
    pendingCauses,
    unknownCauses,
    shallowCauses,
    systemicCategories,
    requiresCommanderReview: systemicCategories.length > 0,
    confirmedRate: total === 0 ? null : confirmed / total,
    passed:
      book.enabled &&
      total > 0 &&
      hypothesis === 0 &&
      unknownCauses.length === 0 &&
      shallowCauses.length === 0 &&
      confirmed > 0 &&
      (systemicCategories.length === 0 || systemicReviewed),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
