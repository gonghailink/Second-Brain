// 意义引擎释放包通知口径 · 真接线新功能片 (liudi-new-s3w102-1225, 2026-12-25)
//
// 建在释放包批准/撤销/召回/影响评估片之上:那些片管包本身的
// 批准、撤下、遏制与影响账,影响片只记每个目标 notified/pending
// 一格;本片管释放包事件通知案本身——因何触发、通知内容装了
// 什么、谁批准发、每个必达受众投递了几次、有没有确认收到:
// - 通知绑死包与触发事件:每案须 notificationCaseId+packetRef
//   +packetDigest(64 位)+approvalCaseId+scopeRef+doorCount
//   +备包人+触发事件(分类/时刻/证据/来源);分类只认登记六类
//   (批准/撤销/召回/过期/被替代/销毁候选就绪),分类外直接抛;
//   无触发证据恒挡,不拿通知案通知一个没发生过的事件;摘要坏/
//   门数坏超限逐件点名,通知绑死包摘要不串包。
// - 内容只许白名单字段:模板须登记 id+版本+内容摘要+批准人+
//   批准证据,模板批准人不得是备包人;载荷字段只许配置白名单
//   (包引用/摘要/事件/门数/范围/生效时刻),凭证/密钥/支付等
//   敏感字段出现逐字段点名恒挡,不脱敏后放行、不静默剔除;
//   白名单外字段同样点名,空载荷恒挡,字段重复直接抛。
// - 发出须指挥官批准:申请人登记 dedupKey 防重复通知,同包同
//   事件重复建案直接抛不双发;批准只许 commander 且不得是
//   申请人/备包人,须批准证据;未批准明标待批准,批准前已有
//   投递记录不采信——先斩后奏的通知不算数。
// - 逐受众投递账:必达受众清单可配,每受众投递尝试序号从 1
//   连续、时刻不倒退、渠道只认登记渠道;投递须证据且在触发后
//   投递窗(可配,critical 更短)内,迟投逐受众点名照计恒不
//   通过;失败/退回可重试但不超尝试上限(可配),打满仍失败
//   须指挥官升级留痕,无升级逐件点名,升级了也只算已升级
//   不冒充已通知。
// - 确认与投递分开判:每受众须确认收到(确认人+时刻+证据),
//   确认不得早于该受众最后一次成功投递,无证据确认不采信,
//   拒收逐受众点名恒挡;确认超确认窗(可配)迟到照计恒不
//   通过;缺投递/缺确认逐受众点名,不拿已确认的受众掩盖
//   没通知到的。全部必达受众确认齐且无挡因才 acknowledged。
// - 声称已通知直接抛:claimedNotifiedAt 有值直接抛,通知到没
//   到由逐受众投递+确认账判,不自报;被新通知替代时自替代
//   恒挡。批量逐态计数+待批准/待投递/投递失败/已升级/
//   待确认逐件点名,空批恒不通过,案号/dedupKey 重复抛。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判读
//   照常出数,acknowledgedNotifications 恒空、passed 恒 false、
//   断言抛。通知确认齐 ≠ 包已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本通知模型内在册通知案 0 个,真数未翻。
// 本片只判读释放包通知案,不真发出、不真通知、不碰 D1;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketNotificationRole = 'commander' | 'liudi' | 'auditor';
export type SendPacketNotificationEventCategory =
  | 'packet-approved'
  | 'packet-revoked'
  | 'packet-recalled'
  | 'packet-expired'
  | 'packet-superseded'
  | 'disposal-ready';
export type SendPacketNotificationPriority = 'normal' | 'high' | 'critical';

export interface SendPacketNotificationConfig {
  /** 释放包通知开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 必达受众清单,可配;逐受众投递+确认缺一不可。 */
  requiredAudiences: string[];
  /** 登记投递渠道,可配;渠道外直接抛。 */
  allowedChannels: string[];
  /** 载荷字段白名单,可配;白名单外逐字段点名恒挡。 */
  allowedPayloadFields: string[];
  /** 触发后投递窗(小时),可配;迟投逐受众点名。 */
  dispatchWindowHours: number;
  /** critical 触发后投递窗(小时),可配,须不长于普通窗。 */
  criticalDispatchWindowHours: number;
  /** 成功投递后确认窗(小时),可配;迟确认逐受众点名。 */
  ackWindowHours: number;
  /** 每受众投递尝试上限,可配;打满仍失败须升级。 */
  maxAttemptsPerAudience: number;
  /** 单包门数上限,可配。 */
  maxDoorCount: number;
}

export const DEFAULT_SEND_PACKET_NOTIFICATION_CONFIG: SendPacketNotificationConfig = {
  enabled: false,
  requiredAudiences: ['commander', 'cockpit', 'bus-gate', 'receipt-ledger'],
  allowedChannels: ['in-app', 'letter'],
  allowedPayloadFields: ['packetRef', 'packetDigest', 'eventCategory', 'doorCount', 'scopeRef', 'effectiveAt'],
  dispatchWindowHours: 24,
  criticalDispatchWindowHours: 4,
  ackWindowHours: 24,
  maxAttemptsPerAudience: 3,
  maxDoorCount: 208,
};

/** 释放包通知快照(2026-12-25 17:28 CST):208 门 ready,在册通知案 0 个,真数未翻。 */
export const SEND_PACKET_NOTIFICATION_SNAPSHOT = {
  snapshotAt: '2026-12-25T17:28:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  acknowledgedNotifications: 0,
  notified: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export interface SendPacketNotificationTrigger {
  /** 触发事件分类;只认登记六类。 */
  category: SendPacketNotificationEventCategory;
  /** 触发时刻 ISO;不得在未来。 */
  occurredAt: string;
  /** 触发证据指针;必填,无证据不采信事件发生过。 */
  evidenceRef?: string | null;
  /** 触发来源案/账引用;必填。 */
  sourceRef: string;
}

export interface SendPacketNotificationTemplate {
  /** 模板 id;必填。 */
  templateId: string;
  /** 模板版本;正整数。 */
  version: number;
  /** 模板内容摘要 sha256(64 位十六进制)。 */
  contentDigest?: string | null;
  /** 模板批准人;不得是备包人。 */
  approvedBy: string;
  /** 模板批准证据指针;必填。 */
  approvalEvidenceRef?: string | null;
}

export interface SendPacketNotificationApproval {
  /** 批准人;只许 commander 且不得是申请人/备包人。 */
  approvedBy: string;
  /** 批准人角色;非 commander 不采信。 */
  role: SendPacketNotificationRole;
  /** 批准时刻 ISO;不得早于申请、不得在未来。 */
  approvedAt: string;
  /** 批准证据指针;必填。 */
  evidenceRef?: string | null;
}

export interface SendPacketNotificationDispatch {
  /** 受众;须在必达清单内。 */
  audience: string;
  /** 投递渠道;只认登记渠道。 */
  channel: string;
  /** 尝试序号;每受众从 1 连续,不超上限。 */
  attempt: number;
  /** 投递状态:已投递 / 失败 / 退回。 */
  status: 'dispatched' | 'failed' | 'bounced';
  /** 投递时刻 ISO;不得早于批准、不得在未来。 */
  dispatchedAt: string;
  /** 投递证据指针;必填,无证据不采信。 */
  evidenceRef?: string | null;
  /** 失败/退回理由;失败态必填。 */
  failureReason?: string | null;
}

export interface SendPacketNotificationAck {
  /** 受众;须在必达清单内,重复直接抛。 */
  audience: string;
  /** 确认状态:已确认收到 / 拒收。 */
  status: 'acknowledged' | 'rejected';
  /** 确认人/系统;必填。 */
  ackBy: string;
  /** 确认时刻 ISO;不得早于该受众最后成功投递、不得在未来。 */
  ackAt: string;
  /** 确认证据指针;必填,无证据不采信。 */
  evidenceRef?: string | null;
}

export interface SendPacketNotificationEscalation {
  /** 升级处置人;只许 commander。 */
  escalatedBy: string;
  /** 升级处置人角色;非 commander 不采信。 */
  role: SendPacketNotificationRole;
  /** 升级时刻 ISO;不得在未来。 */
  escalatedAt: string;
  /** 升级证据指针;必填。 */
  evidenceRef?: string | null;
}

export interface SendPacketNotificationCase {
  /** 通知案号;必填,批内不得重复。 */
  notificationCaseId: string;
  /** 被通知释放包引用;必填。 */
  packetRef: string;
  /** 包摘要 sha256(64 位十六进制);通知绑死此摘要。 */
  packetDigest?: string | null;
  /** 原批准案号;必填。 */
  approvalCaseId: string;
  /** 批准范围指针;必填。 */
  scopeRef: string;
  /** 本包门数;正整数且不超上限。 */
  doorCount: number;
  /** 备包人;必填,不得批准模板/通知。 */
  preparedBy: string;
  /** 触发事件;必填。 */
  trigger: SendPacketNotificationTrigger;
  /** 通知模板;必填。 */
  template: SendPacketNotificationTemplate;
  /** 载荷字段清单;只许白名单,敏感字段恒禁。 */
  payloadFields: string[];
  /** 通知优先级;critical 投递窗更短。 */
  priority: SendPacketNotificationPriority;
  /** 通知申请人;必填,不得自批准。 */
  requestedBy: string;
  /** 申请人角色。 */
  requestedByRole: SendPacketNotificationRole;
  /** 申请时刻 ISO;不得早于触发、不得在未来。 */
  requestedAt: string;
  /** 去重键;必填,批内不得重复防重复通知。 */
  dedupKey: string;
  /** 指挥官批准;无批准明标待批准。 */
  approval?: SendPacketNotificationApproval | null;
  /** 逐受众投递尝试账。 */
  dispatches?: SendPacketNotificationDispatch[];
  /** 逐受众确认账。 */
  acks?: SendPacketNotificationAck[];
  /** 投递打满失败后的升级留痕。 */
  escalation?: SendPacketNotificationEscalation | null;
  /** 替代本通知的新通知案引用;声明时不得与本案相同。 */
  supersededByNotificationRef?: string | null;
  /** 声称已通知时刻;有值直接抛,到没到由投递+确认账判。 */
  claimedNotifiedAt?: string | null;
}

export type SendPacketNotificationState =
  | 'blocked'
  | 'awaiting-approval'
  | 'awaiting-dispatch'
  | 'dispatch-failed'
  | 'escalated'
  | 'awaiting-ack'
  | 'acknowledged';

export interface SendPacketNotificationItem {
  notificationCaseId: string;
  packetRef: string;
  state: SendPacketNotificationState;
  /** 投递截止时刻(触发+投递窗,critical 用短窗)。 */
  dispatchDeadlineAt: string;
  /** 已成功投递的受众。 */
  dispatchedAudiences: string[];
  /** 缺成功投递的受众逐件点名。 */
  missingDispatchAudiences: string[];
  /** 最后尝试失败/退回的受众逐件点名。 */
  failedAudiences: string[];
  /** 尝试打满仍失败的受众逐件点名。 */
  exhaustedAudiences: string[];
  /** 迟投的受众逐件点名。 */
  lateDispatchAudiences: string[];
  /** 已确认收到的受众。 */
  acknowledgedAudiences: string[];
  /** 缺确认的受众逐件点名。 */
  missingAckAudiences: string[];
  /** 拒收的受众逐件点名。 */
  rejectedAudiences: string[];
  /** 迟确认的受众逐件点名。 */
  lateAckAudiences: string[];
  /** 载荷中敏感字段逐字段点名。 */
  sensitivePayloadFields: string[];
  /** 载荷中白名单外字段逐字段点名。 */
  unexpectedPayloadFields: string[];
  /** 是否全部必达受众确认齐(开关开才 true)。 */
  notificationAcknowledged: boolean;
  /** 本件挡因逐项点名。 */
  blockReasons: string[];
}

export interface SendPacketNotificationVerdict {
  kind: 'meaning-engine-doors-send-packet-notification';
  /** 全批确认齐且开关开才 true;空批恒 false。 */
  passed: boolean;
  items: SendPacketNotificationItem[];
  counts: {
    total: number;
    blocked: number;
    awaitingApproval: number;
    awaitingDispatch: number;
    dispatchFailed: number;
    escalated: number;
    awaitingAck: number;
    acknowledged: number;
  };
  /** 待批准逐件点名。 */
  awaitingApproval: string[];
  /** 待投递逐件点名。 */
  awaitingDispatch: string[];
  /** 投递失败可重试逐件点名。 */
  dispatchFailed: string[];
  /** 已升级逐件点名;升级 ≠ 已通知。 */
  escalated: string[];
  /** 待确认逐件点名。 */
  awaitingAck: string[];
  /** 确认齐的通知案(开关关恒空);确认齐 ≠ 包已送达。 */
  acknowledgedNotifications: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const HOUR_MS = 3_600_000;
const ROLES: SendPacketNotificationRole[] = ['commander', 'liudi', 'auditor'];
const CATEGORIES: SendPacketNotificationEventCategory[] = [
  'packet-approved',
  'packet-revoked',
  'packet-recalled',
  'packet-expired',
  'packet-superseded',
  'disposal-ready',
];
const PRIORITIES: SendPacketNotificationPriority[] = ['normal', 'high', 'critical'];
/** 敏感字段恒禁:通知只报事件不带凭证/支付/包内容。 */
const SENSITIVE_FIELDS = [
  'credential',
  'credentials',
  'apiKey',
  'secret',
  'token',
  'password',
  'paymentInstrument',
  'cardNumber',
  'bankAccount',
  'packetContent',
  'rawData',
];

function parseTime(value: string, field: string): number {
  const t = Date.parse(value);
  if (!Number.isFinite(t)) throw new Error(`invalid time ${field}: ${value}`);
  return t;
}

function requireText(value: string | null | undefined, field: string): string {
  if (!value || !value.trim()) throw new Error(`missing ${field}`);
  return value;
}

function validateConfig(config: SendPacketNotificationConfig): void {
  for (const [name, list] of [
    ['requiredAudiences', config.requiredAudiences],
    ['allowedChannels', config.allowedChannels],
    ['allowedPayloadFields', config.allowedPayloadFields],
  ] as const) {
    if (!Array.isArray(list) || list.length === 0) throw new Error(`invalid config ${name}: empty`);
    const seen = new Set<string>();
    for (const v of list) {
      if (!v?.trim()) throw new Error(`invalid config ${name}: blank entry`);
      if (seen.has(v)) throw new Error(`invalid config ${name}: duplicate ${v}`);
      seen.add(v);
    }
  }
  for (const [name, hours] of [
    ['dispatchWindowHours', config.dispatchWindowHours],
    ['criticalDispatchWindowHours', config.criticalDispatchWindowHours],
    ['ackWindowHours', config.ackWindowHours],
  ] as const) {
    if (!Number.isFinite(hours) || hours <= 0) throw new Error(`invalid config ${name}: ${hours}`);
  }
  if (config.criticalDispatchWindowHours > config.dispatchWindowHours) {
    throw new Error('invalid config criticalDispatchWindowHours: longer than dispatchWindowHours');
  }
  if (!Number.isInteger(config.maxAttemptsPerAudience) || config.maxAttemptsPerAudience < 1) {
    throw new Error(`invalid config maxAttemptsPerAudience: ${config.maxAttemptsPerAudience}`);
  }
  if (!Number.isInteger(config.maxDoorCount) || config.maxDoorCount < 1) {
    throw new Error(`invalid config maxDoorCount: ${config.maxDoorCount}`);
  }
}

export function evaluateSendPacketNotification(
  cases: SendPacketNotificationCase[],
  nowIso: string,
  config: SendPacketNotificationConfig = DEFAULT_SEND_PACKET_NOTIFICATION_CONFIG,
): SendPacketNotificationVerdict {
  validateConfig(config);
  const now = parseTime(nowIso, 'now');
  const seenCases = new Set<string>();
  const seenDedupKeys = new Set<string>();
  const seenPacketEvents = new Set<string>();
  const items: SendPacketNotificationItem[] = [];

  for (const c of cases) {
    const notificationCaseId = requireText(c.notificationCaseId, 'notificationCaseId');
    if (seenCases.has(notificationCaseId)) throw new Error(`duplicate notificationCaseId: ${notificationCaseId}`);
    seenCases.add(notificationCaseId);
    const packetRef = requireText(c.packetRef, 'packetRef');
    const dedupKey = requireText(c.dedupKey, 'dedupKey');
    if (seenDedupKeys.has(dedupKey)) throw new Error(`duplicate dedupKey: ${dedupKey}`);
    seenDedupKeys.add(dedupKey);
    requireText(c.approvalCaseId, 'approvalCaseId');
    requireText(c.scopeRef, 'scopeRef');
    const preparedBy = requireText(c.preparedBy, 'preparedBy');
    if (c.claimedNotifiedAt) {
      throw new Error(`notified claim not accepted, judged by dispatch+ack ledger: ${notificationCaseId}`);
    }
    if (!c.trigger) throw new Error(`missing trigger: ${notificationCaseId}`);
    if (!c.template) throw new Error(`missing template: ${notificationCaseId}`);
    if (!PRIORITIES.includes(c.priority)) throw new Error(`unknown priority: ${c.priority}`);

    const blockReasons: string[] = [];

    if (!c.packetDigest || !/^[0-9a-f]{64}$/i.test(c.packetDigest)) {
      blockReasons.push('packet-digest-missing-or-invalid');
    }
    if (!Number.isInteger(c.doorCount) || c.doorCount < 1) {
      blockReasons.push('door-count-invalid');
    } else if (c.doorCount > config.maxDoorCount) {
      blockReasons.push('door-count-over-limit');
    }
    if (c.supersededByNotificationRef?.trim() === notificationCaseId) {
      blockReasons.push('superseded-by-self');
    }

    // 触发事件:分类登记内、证据来源齐、同包同事件不重复建案。
    if (!CATEGORIES.includes(c.trigger.category)) {
      throw new Error(`unknown trigger category: ${c.trigger.category}`);
    }
    const packetEventKey = `${packetRef}:${c.trigger.category}`;
    if (seenPacketEvents.has(packetEventKey)) {
      throw new Error(`duplicate packet event notification: ${packetEventKey}`);
    }
    seenPacketEvents.add(packetEventKey);
    const occurredAt = parseTime(requireText(c.trigger.occurredAt, 'occurredAt'), 'occurredAt');
    if (occurredAt > now) throw new Error(`trigger occurredAt in future: ${notificationCaseId}`);
    requireText(c.trigger.sourceRef, 'sourceRef');
    if (!c.trigger.evidenceRef?.trim()) blockReasons.push('trigger-evidence-missing');

    // 模板与载荷:模板批准独立,载荷只许白名单且敏感字段恒禁。
    requireText(c.template.templateId, 'templateId');
    if (!Number.isInteger(c.template.version) || c.template.version < 1) {
      blockReasons.push('template-version-invalid');
    }
    if (!c.template.contentDigest || !/^[0-9a-f]{64}$/i.test(c.template.contentDigest)) {
      blockReasons.push('template-content-digest-missing-or-invalid');
    }
    if (requireText(c.template.approvedBy, 'template approvedBy') === preparedBy) {
      blockReasons.push('template-self-approved-by-preparer-not-accepted');
    }
    if (!c.template.approvalEvidenceRef?.trim()) blockReasons.push('template-approval-evidence-missing');

    if (!Array.isArray(c.payloadFields) || c.payloadFields.length === 0) {
      blockReasons.push('payload-fields-empty');
    }
    const seenFields = new Set<string>();
    const sensitivePayloadFields: string[] = [];
    const unexpectedPayloadFields: string[] = [];
    for (const f of c.payloadFields ?? []) {
      const field = requireText(f, 'payloadField');
      if (seenFields.has(field)) throw new Error(`duplicate payload field: ${notificationCaseId}:${field}`);
      seenFields.add(field);
      if (SENSITIVE_FIELDS.includes(field)) sensitivePayloadFields.push(field);
      if (!config.allowedPayloadFields.includes(field)) unexpectedPayloadFields.push(field);
    }
    if (sensitivePayloadFields.length > 0) blockReasons.push('sensitive-payload-field-forbidden');
    if (unexpectedPayloadFields.length > 0) blockReasons.push('payload-field-not-allowlisted');

    // 申请与批准:批准只许指挥官且独立于申请人/备包人。
    const requestedBy = requireText(c.requestedBy, 'requestedBy');
    if (!ROLES.includes(c.requestedByRole)) throw new Error(`unknown requester role: ${c.requestedByRole}`);
    const requestedAt = parseTime(requireText(c.requestedAt, 'requestedAt'), 'requestedAt');
    if (requestedAt < occurredAt) throw new Error(`notification request before trigger: ${notificationCaseId}`);
    if (requestedAt > now) throw new Error(`requestedAt in future: ${notificationCaseId}`);

    let approvedAt: number | null = null;
    let approvalAccepted = false;
    if (c.approval) {
      const ap = c.approval;
      const approvedBy = requireText(ap.approvedBy, 'approvedBy');
      if (!ROLES.includes(ap.role)) throw new Error(`unknown approver role: ${ap.role}`);
      approvedAt = parseTime(requireText(ap.approvedAt, 'approvedAt'), 'approvedAt');
      if (approvedAt < requestedAt) throw new Error(`approval before request: ${notificationCaseId}`);
      if (approvedAt > now) throw new Error(`approvedAt in future: ${notificationCaseId}`);
      let ok = true;
      if (ap.role !== 'commander') {
        blockReasons.push('approval-not-commander-not-accepted');
        ok = false;
      }
      if (approvedBy === requestedBy) {
        blockReasons.push('self-approval-not-accepted');
        ok = false;
      }
      if (approvedBy === preparedBy) {
        blockReasons.push('preparer-approval-not-accepted');
        ok = false;
      }
      if (!ap.evidenceRef?.trim()) {
        blockReasons.push('approval-evidence-missing');
        ok = false;
      }
      approvalAccepted = ok;
      if (!approvalAccepted) approvedAt = null;
    }

    // 逐受众投递:序号连续、渠道登记内、批准后、窗内、证据齐。
    const windowHours = c.priority === 'critical' ? config.criticalDispatchWindowHours : config.dispatchWindowHours;
    const dispatchDeadlineMs = occurredAt + windowHours * HOUR_MS;
    const attemptsByAudience = new Map<string, SendPacketNotificationDispatch[]>();
    const seenAttempts = new Set<string>();
    for (const d of c.dispatches ?? []) {
      const audience = requireText(d.audience, 'audience');
      if (!config.requiredAudiences.includes(audience)) throw new Error(`unknown audience: ${audience}`);
      if (!config.allowedChannels.includes(d.channel)) throw new Error(`unknown channel: ${d.channel}`);
      if (d.status !== 'dispatched' && d.status !== 'failed' && d.status !== 'bounced') {
        throw new Error(`unknown dispatch status: ${d.status}`);
      }
      if (!Number.isInteger(d.attempt) || d.attempt < 1) {
        throw new Error(`invalid attempt: ${notificationCaseId}:${audience}:${d.attempt}`);
      }
      const attemptKey = `${audience}:${d.attempt}`;
      if (seenAttempts.has(attemptKey)) throw new Error(`duplicate dispatch attempt: ${notificationCaseId}:${attemptKey}`);
      seenAttempts.add(attemptKey);
      parseTime(requireText(d.dispatchedAt, 'dispatchedAt'), 'dispatchedAt');
      const list = attemptsByAudience.get(audience) ?? [];
      list.push(d);
      attemptsByAudience.set(audience, list);
    }

    const dispatchedAudiences: string[] = [];
    const failedAudiences: string[] = [];
    const exhaustedAudiences: string[] = [];
    const lateDispatchAudiences: string[] = [];
    const lastDispatchAtByAudience = new Map<string, number>();
    for (const audience of config.requiredAudiences) {
      const attempts = (attemptsByAudience.get(audience) ?? []).slice().sort((a, b) => a.attempt - b.attempt);
      attempts.forEach((d, i) => {
        if (d.attempt !== i + 1) throw new Error(`dispatch attempt sequence gap: ${notificationCaseId}:${audience}`);
        if (i > 0 && parseTime(d.dispatchedAt, 'dispatchedAt') < parseTime(attempts[i - 1].dispatchedAt, 'dispatchedAt')) {
          throw new Error(`dispatch attempt time goes backwards: ${notificationCaseId}:${audience}`);
        }
      });
      if (attempts.length > config.maxAttemptsPerAudience) {
        blockReasons.push('dispatch-attempts-over-limit');
      }
      // 只有证据齐、批准后、非未来的尝试才采信;不采信的尝试不算投递也不算失败。
      const accepted = attempts.filter((d) => {
        const at = parseTime(d.dispatchedAt, 'dispatchedAt');
        if (at > now) throw new Error(`dispatchedAt in future: ${notificationCaseId}`);
        if (!approvalAccepted || approvedAt == null || at < approvedAt) {
          blockReasons.push('dispatch-before-approval-not-accepted');
          return false;
        }
        if (!d.evidenceRef?.trim()) {
          blockReasons.push('dispatch-evidence-missing');
          return false;
        }
        if (d.status !== 'dispatched' && !d.failureReason?.trim()) {
          blockReasons.push('dispatch-failure-reason-missing');
          return false;
        }
        return true;
      });
      const last = accepted[accepted.length - 1];
      if (!last) continue;
      if (last.status === 'dispatched') {
        dispatchedAudiences.push(audience);
        const at = parseTime(last.dispatchedAt, 'dispatchedAt');
        lastDispatchAtByAudience.set(audience, at);
        if (at > dispatchDeadlineMs) lateDispatchAudiences.push(audience);
      } else {
        failedAudiences.push(audience);
        if (attempts.length >= config.maxAttemptsPerAudience) exhaustedAudiences.push(audience);
      }
    }
    const missingDispatchAudiences = config.requiredAudiences.filter((a) => !dispatchedAudiences.includes(a));
    if (lateDispatchAudiences.length > 0) blockReasons.push('dispatch-late');
    if (failedAudiences.length > 0) blockReasons.push('dispatch-failed');

    // 打满失败须指挥官升级留痕;升级不冒充已通知。
    let escalationAccepted = false;
    if (c.escalation) {
      const esc = c.escalation;
      requireText(esc.escalatedBy, 'escalatedBy');
      if (!ROLES.includes(esc.role)) throw new Error(`unknown escalation role: ${esc.role}`);
      const escalatedAt = parseTime(requireText(esc.escalatedAt, 'escalatedAt'), 'escalatedAt');
      if (escalatedAt > now) throw new Error(`escalatedAt in future: ${notificationCaseId}`);
      let ok = true;
      if (esc.role !== 'commander') {
        blockReasons.push('escalation-not-commander-not-accepted');
        ok = false;
      }
      if (!esc.evidenceRef?.trim()) {
        blockReasons.push('escalation-evidence-missing');
        ok = false;
      }
      escalationAccepted = ok;
    }
    if (exhaustedAudiences.length > 0) {
      blockReasons.push(escalationAccepted ? 'dispatch-exhausted-escalated' : 'dispatch-exhausted-escalation-missing');
    }

    // 逐受众确认:须在最后成功投递后、证据齐、窗内;拒收恒挡。
    const acknowledgedAudiences: string[] = [];
    const rejectedAudiences: string[] = [];
    const lateAckAudiences: string[] = [];
    const seenAcks = new Set<string>();
    for (const ack of c.acks ?? []) {
      const audience = requireText(ack.audience, 'audience');
      if (!config.requiredAudiences.includes(audience)) throw new Error(`unknown audience: ${audience}`);
      if (seenAcks.has(audience)) throw new Error(`duplicate ack audience: ${notificationCaseId}:${audience}`);
      seenAcks.add(audience);
      requireText(ack.ackBy, 'ackBy');
      if (ack.status !== 'acknowledged' && ack.status !== 'rejected') {
        throw new Error(`unknown ack status: ${ack.status}`);
      }
      const ackAt = parseTime(requireText(ack.ackAt, 'ackAt'), 'ackAt');
      if (ackAt > now) throw new Error(`ackAt in future: ${notificationCaseId}`);
      const dispatchedAt = lastDispatchAtByAudience.get(audience);
      if (dispatchedAt == null) {
        blockReasons.push('ack-without-dispatch-not-accepted');
        continue;
      }
      if (ackAt < dispatchedAt) {
        blockReasons.push('ack-before-dispatch-not-accepted');
        continue;
      }
      if (!ack.evidenceRef?.trim()) {
        blockReasons.push('ack-evidence-missing');
        continue;
      }
      if (ack.status === 'rejected') {
        rejectedAudiences.push(audience);
        continue;
      }
      acknowledgedAudiences.push(audience);
      if (ackAt > dispatchedAt + config.ackWindowHours * HOUR_MS) lateAckAudiences.push(audience);
    }
    const missingAckAudiences = config.requiredAudiences.filter((a) => !acknowledgedAudiences.includes(a));
    if (rejectedAudiences.length > 0) blockReasons.push('ack-rejected');
    if (lateAckAudiences.length > 0) blockReasons.push('ack-late');

    let state: SendPacketNotificationState;
    if (!approvalAccepted) {
      if (blockReasons.length > 0) {
        state = 'blocked';
      } else {
        state = 'awaiting-approval';
        blockReasons.push('awaiting-approval');
      }
    } else if (exhaustedAudiences.length > 0) {
      state = escalationAccepted ? 'escalated' : 'dispatch-failed';
    } else if (failedAudiences.length > 0) {
      state = 'dispatch-failed';
    } else if (missingDispatchAudiences.length > 0) {
      // 只有缺投递这一件事时明标待投递;另有挡因(迟投/拒收等)如实 blocked。
      if (blockReasons.length === 0) {
        state = 'awaiting-dispatch';
        blockReasons.push('dispatch-missing');
      } else {
        state = 'blocked';
        blockReasons.push('dispatch-missing');
      }
    } else if (missingAckAudiences.length > 0) {
      if (blockReasons.length === 0) {
        state = 'awaiting-ack';
        blockReasons.push('ack-missing');
      } else {
        state = 'blocked';
        blockReasons.push('ack-missing');
      }
    } else if (blockReasons.length > 0) {
      state = 'blocked';
    } else {
      state = 'acknowledged';
    }

    const notificationAcknowledged = config.enabled && state === 'acknowledged' && blockReasons.length === 0;
    items.push({
      notificationCaseId,
      packetRef,
      state,
      dispatchDeadlineAt: new Date(dispatchDeadlineMs).toISOString(),
      dispatchedAudiences,
      missingDispatchAudiences,
      failedAudiences,
      exhaustedAudiences,
      lateDispatchAudiences,
      acknowledgedAudiences,
      missingAckAudiences,
      rejectedAudiences,
      lateAckAudiences,
      sensitivePayloadFields,
      unexpectedPayloadFields,
      notificationAcknowledged,
      blockReasons,
    });
  }

  const counts = {
    total: items.length,
    blocked: items.filter((i) => i.state === 'blocked').length,
    awaitingApproval: items.filter((i) => i.state === 'awaiting-approval').length,
    awaitingDispatch: items.filter((i) => i.state === 'awaiting-dispatch').length,
    dispatchFailed: items.filter((i) => i.state === 'dispatch-failed').length,
    escalated: items.filter((i) => i.state === 'escalated').length,
    awaitingAck: items.filter((i) => i.state === 'awaiting-ack').length,
    acknowledged: items.filter((i) => i.state === 'acknowledged').length,
  };
  const passed = config.enabled && items.length > 0 && items.every((i) => i.blockReasons.length === 0);

  return {
    kind: 'meaning-engine-doors-send-packet-notification',
    passed,
    items,
    counts,
    awaitingApproval: items.filter((i) => i.state === 'awaiting-approval').map((i) => i.notificationCaseId),
    awaitingDispatch: items.filter((i) => i.state === 'awaiting-dispatch').map((i) => i.notificationCaseId),
    dispatchFailed: items.filter((i) => i.state === 'dispatch-failed').map((i) => i.notificationCaseId),
    escalated: items.filter((i) => i.state === 'escalated').map((i) => i.notificationCaseId),
    awaitingAck: items.filter((i) => i.state === 'awaiting-ack').map((i) => i.notificationCaseId),
    acknowledgedNotifications: config.enabled
      ? items.filter((i) => i.notificationAcknowledged).map((i) => i.notificationCaseId)
      : [],
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketNotificationAcknowledged(
  cases: SendPacketNotificationCase[],
  nowIso: string,
  config: SendPacketNotificationConfig = DEFAULT_SEND_PACKET_NOTIFICATION_CONFIG,
): SendPacketNotificationVerdict {
  const verdict = evaluateSendPacketNotification(cases, nowIso, config);
  if (!verdict.passed) {
    const reasons = verdict.items.flatMap((i) => i.blockReasons.map((r) => `${i.notificationCaseId}:${r}`));
    throw new Error(
      `send packet notification not acknowledged: ${reasons.length ? reasons.join(', ') : 'empty-or-disabled'}`,
    );
  }
  return verdict;
}
