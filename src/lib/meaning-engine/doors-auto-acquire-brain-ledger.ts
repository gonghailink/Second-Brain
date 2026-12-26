// 数据源自动化获取 · 大脑记账机器干活口径模型 · 自动化获取升级第十八片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官16:14 订正:自动化获取不是
//  新起炉灶,是把现役农场加引擎管线升级成总线触发、会员开关、偏差验收;
//  大脑记账、机器干活,台账每源一行先入账再点火,机器配置不进大脑
//  · liudi-auto-s1w35-1225)
//
// 本片只建「大脑记账机器干活」口径模型(纯内存状态机),不真写大脑、不碰 D1、不推仓:
// - 大脑只记台账:台账一行只收白名单字段(doorId/sourceName/audience/
//   ledgerRef/recordedAt/evidenceRef),每源一行,重复 doorId 直接抛不覆盖;
//   台账记的是「这源登记过、归哪道、证据在哪」,不是机器怎样跑。
// - 机器配置不进大脑:闹钟/端点/解析器/凭证引用等机器配置字段出现在台账行里
//   直接抛并逐项点名、记一条违规账供偏差验收,整行不入账,不静默剥字段
//   冒充干净;白名单外未知字段同样抛,不垫字段、不猜字段归属。
// - 机器干活配置住机器侧:机器配置另账登记(machineConfigs),只存配置引用
//   与证据,不回写台账行;台账行恒无机器配置字段,汇总分账可查。
// - 先入账再点火:未入台账不许登记机器配置、更不许点火断言;点火断言须
//   台账行与机器配置两齐,缺哪件逐项点名;本片不提供真点火/真写大脑函数。
// - 证据必填防刷账:台账行与机器配置都须带 evidenceRef,无证据抛;
//   重复入账/重复登记配置抛,不双计。
// - 默认关 fail-closed:enabled 默认 false;关着时入账/登记配置照常(登记是
//   维护动作,不点火不真写),但点火断言直接抛、可点火名单恒空。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type BrainLedgerAudience = 'self-use' | 'matrix' | 'dual-use';

/** 大脑台账白名单字段:只记账,不记机器怎样跑。 */
export const BRAIN_LEDGER_ALLOWED_FIELDS: readonly string[] = [
  'doorId',
  'sourceName',
  'audience',
  'ledgerRef',
  'recordedAt',
  'evidenceRef',
] as const;

/** 机器配置字段:出现即违规,机器配置不进大脑。 */
export const MACHINE_CONFIG_FIELDS: readonly string[] = [
  'schedule',
  'cron',
  'intervalMinutes',
  'endpoint',
  'url',
  'parser',
  'parserConfig',
  'fetchHeaders',
  'credentialRef',
  'tokenRef',
  'workerConfig',
  'machineConfig',
] as const;

export interface BrainLedgerLine {
  doorId: string;
  sourceName: string;
  audience: BrainLedgerAudience;
  /** 台账行引用(大脑侧账面位置),不是机器配置。 */
  ledgerRef: string;
  recordedAt: string;
  evidenceRef: string;
  status: 'ledgered';
  /** 入账不点火:恒 false,点火归总线触发/闹钟例程另账。 */
  ignited: false;
}

export interface MachineConfigRecord {
  doorId: string;
  /** 机器侧配置引用(闹钟/端点/解析器等住机器侧),只记引用不进大脑。 */
  configRef: string;
  registeredAt: string;
  evidenceRef: string;
}

export interface BrainLedgerViolation {
  doorId: string;
  /** 试图进大脑的机器配置/未知字段,逐项点名。 */
  fields: string[];
  at: string;
}

export interface BrainLedgerRegistry {
  enabled: boolean;
  /** 大脑侧:台账,每源一行。 */
  ledger: Map<string, BrainLedgerLine>;
  /** 机器侧:机器配置另账,永不回写台账行。 */
  machineConfigs: Map<string, MachineConfigRecord>;
  violations: BrainLedgerViolation[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export function createBrainLedgerRegistry(enabled = false): BrainLedgerRegistry {
  return {
    enabled,
    ledger: new Map(),
    machineConfigs: new Map(),
    violations: [],
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function requireText(value: unknown, field: string, doorId: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`brain-ledger: ${field} required for ${doorId || '(unknown door)'}`);
  }
  return value;
}

/**
 * 入台账一行:只收白名单字段;机器配置字段/未知字段整行拒绝并记违规账,
 * 不静默剥字段。重复 doorId 抛不覆盖(每源一行)。
 * 本函数只记口径账,不真写大脑。
 */
export function recordBrainLedgerLine(
  registry: BrainLedgerRegistry,
  input: Record<string, unknown>,
): BrainLedgerLine {
  const doorId = typeof input.doorId === 'string' ? input.doorId : '';
  const keys = Object.keys(input);
  const machineFields = keys.filter((k) => MACHINE_CONFIG_FIELDS.includes(k)).sort();
  const unknownFields = keys
    .filter((k) => !BRAIN_LEDGER_ALLOWED_FIELDS.includes(k) && !MACHINE_CONFIG_FIELDS.includes(k))
    .sort();
  if (machineFields.length > 0 || unknownFields.length > 0) {
    const fields = [...machineFields, ...unknownFields];
    registry.violations.push({
      doorId: doorId || '(unknown door)',
      fields,
      at: typeof input.recordedAt === 'string' ? input.recordedAt : '',
    });
    throw new Error(
      `brain-ledger: fields ${fields.join(',')} rejected for ${doorId || '(unknown door)'} ` +
        `(大脑只记台账,机器配置不进大脑,整行不入账)`,
    );
  }
  requireText(input.doorId, 'doorId', doorId);
  if (registry.ledger.has(doorId)) {
    throw new Error(`brain-ledger: duplicate door ${doorId} (台账每源一行,重复入账拒绝)`);
  }
  const audience = input.audience;
  if (audience !== 'self-use' && audience !== 'matrix' && audience !== 'dual-use') {
    throw new Error(`brain-ledger: audience invalid for ${doorId} (自用/矩阵/双用三道)`);
  }
  const line: BrainLedgerLine = {
    doorId,
    sourceName: requireText(input.sourceName, 'sourceName', doorId),
    audience,
    ledgerRef: requireText(input.ledgerRef, 'ledgerRef', doorId),
    recordedAt: requireText(input.recordedAt, 'recordedAt', doorId),
    evidenceRef: requireText(input.evidenceRef, 'evidenceRef', doorId),
    status: 'ledgered',
    ignited: false,
  };
  registry.ledger.set(doorId, line);
  return line;
}

/**
 * 登记机器配置(机器侧另账):先入账再干活——未入台账直接抛;
 * 配置只存引用与证据,永不回写台账行。重复登记抛防刷账。
 */
export function registerMachineConfig(
  registry: BrainLedgerRegistry,
  record: MachineConfigRecord,
): MachineConfigRecord {
  if (!registry.ledger.has(record.doorId)) {
    throw new Error(
      `brain-ledger: unknown door ${record.doorId} (先入账再干活,未入台账不登记机器配置)`,
    );
  }
  requireText(record.configRef, 'configRef', record.doorId);
  requireText(record.registeredAt, 'registeredAt', record.doorId);
  requireText(record.evidenceRef, 'evidenceRef', record.doorId);
  if (registry.machineConfigs.has(record.doorId)) {
    throw new Error(
      `brain-ledger: machine config already registered for ${record.doorId} (重复登记拒绝防刷账)`,
    );
  }
  const stored = { ...record };
  registry.machineConfigs.set(record.doorId, stored);
  return stored;
}

/** 台账行干净断言:台账行恒无机器配置字段,有则抛并点名。 */
export function assertBrainLedgerLineClean(line: BrainLedgerLine): void {
  const dirty = Object.keys(line)
    .filter((k) => MACHINE_CONFIG_FIELDS.includes(k))
    .sort();
  if (dirty.length > 0) {
    throw new Error(
      `brain-ledger: ledger line ${line.doorId} carries machine config ${dirty.join(',')} (机器配置不进大脑)`,
    );
  }
}

/** 缺件点名:点火须台账行与机器配置两齐,逐项列缺。 */
export function brainLedgerIgnitionMissing(
  registry: BrainLedgerRegistry,
  doorId: string,
): string[] {
  const missing: string[] = [];
  if (!registry.ledger.has(doorId)) missing.push('brain-ledger-line');
  if (!registry.machineConfigs.has(doorId)) missing.push('machine-config');
  return missing;
}

/**
 * 点火前断言(先入账再点火):默认关直接抛;台账/机器配置缺件抛并逐项点名。
 * 本片不提供真点火函数。
 */
export function assertBrainLedgerIgnitionAllowed(
  registry: BrainLedgerRegistry,
  doorId: string,
): void {
  if (!registry.enabled) {
    throw new Error('brain-ledger: registry disabled (fail-closed), no ignition');
  }
  const missing = brainLedgerIgnitionMissing(registry, doorId);
  if (missing.length > 0) {
    throw new Error(
      `brain-ledger: ${doorId} missing ${missing.join(',')} (先入账再点火,大脑记账机器干活)`,
    );
  }
}

/** 可点火名单:默认关恒空;开闸也只列台账与机器配置两齐的源。 */
export function brainLedgerIgnitableDoorIds(registry: BrainLedgerRegistry): string[] {
  if (!registry.enabled) return [];
  return [...registry.ledger.keys()]
    .filter((doorId) => registry.machineConfigs.has(doorId))
    .sort();
}

/** 已入账未配机器名单:供偏差验收,不双计。 */
export function brainLedgerAwaitingMachineDoorIds(registry: BrainLedgerRegistry): string[] {
  return [...registry.ledger.keys()]
    .filter((doorId) => !registry.machineConfigs.has(doorId))
    .sort();
}

export interface BrainLedgerSummary {
  ledgerLines: number;
  machineConfigs: number;
  awaitingMachine: number;
  violations: number;
  ignited: 0;
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 汇总分账:大脑台账/机器配置/待配机器/违规逐项计数,真数未翻。 */
export function brainLedgerSummary(registry: BrainLedgerRegistry): BrainLedgerSummary {
  return {
    ledgerLines: registry.ledger.size,
    machineConfigs: registry.machineConfigs.size,
    awaitingMachine: brainLedgerAwaitingMachineDoorIds(registry).length,
    violations: registry.violations.length,
    ignited: 0,
    enabled: registry.enabled,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export const BRAIN_LEDGER_SNAPSHOT = {
  division: 'brain-keeps-ledger-machine-does-work',
  ledgerRule: 'one-line-per-source-whitelist-fields-only',
  machineConfigRule: 'machine-config-never-enters-brain-violation-logged-line-rejected',
  ignitionRule: 'ledger-first-no-ignition-before-ledger-and-machine-config',
  evidenceRule: 'evidence-required-duplicate-rejected',
  defaultEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;
