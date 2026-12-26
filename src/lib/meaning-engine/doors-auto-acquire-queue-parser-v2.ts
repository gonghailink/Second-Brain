// 数据源自动化获取队列解析器兼容二版 · 自动化获取升级第二十二片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收,增源只改队列不再逐源手工派单,
//  指挥官只验收偏差;16:14 订正:不是新起炉灶,是现役农场加引擎管线升级成
//  总线触发、会员开关、偏差验收 · liudi-auto-s1w39-1225)
//
// 本片在一版解析器兼容(doors-auto-acquire-parser-compat,新旧字段双读)之上
// 只建二版口径模型(纯内存),不真跑、不碰 D1、不推仓:
// - 版本钉:解析器钉死队列 schema 当前版=2、支持版=[1,2];每行可带
//   schemaVersion/schema_version/v 版本钉,无钉按一版旧行处理并记迁移,
//   版本非整数/低于 1/高于当前版一律进偏差拒绝,不猜降级、不垫当前版;
//   批级声明版与行钉不一致同样进偏差,不混批蒙混。
// - 旧字段迁移映射:一版旧字段名(id|door_id、name|source、gate|gate_kind、
//   license_checked、interval_minutes|interval、catalog_card|catalogCard、
//   prio)经显式映射表迁到二版规范字段,逐行留迁移记录(from->to);
//   一版字符串型值做确定性迁移(间隔 "360"->360、许可 "true"/"false"->布尔、
//   门形大小写归一),含糊值("yes"/"1"/空串)不猜,进偏差拒绝。
// - 坏行偏差收紧:非对象行、缺门 id、门形非法、间隔非正整数、许可非布尔、
//   新旧同行冲突照一版进偏差;二版新增——未知字段(拼错字段名静默丢的
//   温床)进偏差拒绝、同批重复门 id 后到行进偏差拒绝,好行照常归一。
// - 判定分两档:compatible 只看坏行/未销偏差清零且非空解析;
//   migratedClean 另要求旧行与迁移记录清零(全二版规范行),迁移未完
//   不冒充已迁完;判定带证据,无证据直接抛。
// - 解析≠登记≠抓取:本片只归一入参,登记仍走队列片唯一入口。
// - 默认关 fail-closed:enabled 默认 false,关着时解析/判定直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

import type { AutoAcquireDoorInput, AutoAcquireGateKind } from './doors-auto-acquire-queue';

/** 版本钉:当前队列 schema 版与支持版,升版只改这两处并补迁移映射。 */
export const AUTO_ACQUIRE_QUEUE_SCHEMA_CURRENT = 2;
export const AUTO_ACQUIRE_QUEUE_SCHEMA_SUPPORTED: readonly number[] = [1, 2];

export interface AutoAcquireFieldMigration {
  from: string;
  to: string;
  kind: 'field-name' | 'value-type' | 'version-default';
}

export interface AutoAcquireParsedRowV2 {
  input: AutoAcquireDoorInput;
  /** 行版本钉解析结果:1=一版旧行(无钉或钉 1),2=二版规范行。 */
  schemaVersion: 1 | 2;
  migrations: AutoAcquireFieldMigration[];
  rowIndex: number;
}

export interface AutoAcquireParserDeviationV2 {
  doorId: string;
  kind: 'parser-compat-v2';
  detail: string;
  evidenceRef: string;
  rowIndex: number;
  at: string;
}

export interface AutoAcquireQueueParserV2 {
  enabled: boolean;
  deviations: AutoAcquireParserDeviationV2[];
  parsedV1: number;
  parsedV2: number;
  migratedRows: number;
  migrationRecords: number;
  rejectedRows: number;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireCompatVerdictV2 {
  compatible: boolean;
  migratedClean: boolean;
  parsedV1: number;
  parsedV2: number;
  migratedRows: number;
  migrationRecords: number;
  rejectedRows: number;
  openDeviations: number;
  evidenceRef: string;
}

const GATE_KINDS: readonly AutoAcquireGateKind[] = ['official', 'licensed', 'public', 'unknown'];

/** 旧字段迁移映射表:二版规范字段 -> 一版旧字段名(增映射只改这张表)。 */
export const AUTO_ACQUIRE_FIELD_MIGRATION_MAP = {
  doorId: ['id', 'door_id'],
  sourceName: ['name', 'source'],
  gateKind: ['gate', 'gate_kind'],
  licenseChecked: ['license_checked'],
  intervalMinutes: ['interval_minutes', 'interval'],
  catalogCardRef: ['catalog_card', 'catalogCard'],
  priority: ['prio'],
} as const;

type CanonicalField = keyof typeof AUTO_ACQUIRE_FIELD_MIGRATION_MAP;

const VERSION_KEYS = ['schemaVersion', 'schema_version', 'v'] as const;

const KNOWN_KEYS: ReadonlySet<string> = new Set([
  ...VERSION_KEYS,
  ...(Object.keys(AUTO_ACQUIRE_FIELD_MIGRATION_MAP) as CanonicalField[]),
  ...Object.values(AUTO_ACQUIRE_FIELD_MIGRATION_MAP).flat(),
]);

export function createAutoAcquireQueueParserV2(enabled = false): AutoAcquireQueueParserV2 {
  return {
    enabled,
    deviations: [],
    parsedV1: 0,
    parsedV2: 0,
    migratedRows: 0,
    migrationRecords: 0,
    rejectedRows: 0,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function assertEnabled(parser: AutoAcquireQueueParserV2): void {
  if (!parser.enabled) {
    throw new Error('auto-acquire-queue-parser-v2-disabled');
  }
}

function assertEvidence(evidenceRef: string): void {
  if (!evidenceRef.trim()) {
    throw new Error('auto-acquire-queue-parser-v2-evidence-required');
  }
}

interface FieldRead {
  value: unknown;
  present: boolean;
  oldKey: string | null;
  conflict: boolean;
}

/** 读一字段:规范字段优先;规范与旧名同在且值不同即冲突,不猜哪个对。 */
function readField(row: Record<string, unknown>, field: CanonicalField): FieldRead {
  const hasNew = field in row;
  const oldKey = AUTO_ACQUIRE_FIELD_MIGRATION_MAP[field].find((k) => k in row) ?? null;
  if (hasNew && oldKey !== null) {
    return { value: row[field], present: true, oldKey, conflict: row[field] !== row[oldKey] };
  }
  if (hasNew) return { value: row[field], present: true, oldKey: null, conflict: false };
  if (oldKey !== null) return { value: row[oldKey], present: true, oldKey, conflict: false };
  return { value: undefined, present: false, oldKey: null, conflict: false };
}

/** 确定性值迁移:只认无歧义写法,含糊值返回 null 表示不可迁。 */
function migrateInteger(value: unknown): { value: number; migrated: boolean } | null {
  if (Number.isInteger(value)) return { value: value as number, migrated: false };
  if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) {
    return { value: Number.parseInt(value.trim(), 10), migrated: true };
  }
  return null;
}

function migrateBoolean(value: unknown): { value: boolean; migrated: boolean } | null {
  if (typeof value === 'boolean') return { value, migrated: false };
  if (value === 'true') return { value: true, migrated: true };
  if (value === 'false') return { value: false, migrated: true };
  return null;
}

function migrateGateKind(
  value: unknown,
): { value: AutoAcquireGateKind; migrated: boolean } | null {
  if (GATE_KINDS.includes(value as AutoAcquireGateKind)) {
    return { value: value as AutoAcquireGateKind, migrated: false };
  }
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase();
    if (GATE_KINDS.includes(lower as AutoAcquireGateKind)) {
      return { value: lower as AutoAcquireGateKind, migrated: true };
    }
  }
  return null;
}

/**
 * 批量解析队列行(二版口径):版本钉先行,旧字段/旧值经映射迁移并留记录,
 * 坏行逐行进偏差清单并拒绝,不吞行、不垫数。批级声明版可选:
 * 给了就与每行版本钉对版,不一致进偏差。证据必填。
 */
export function parseAutoAcquireQueueRowsV2(
  parser: AutoAcquireQueueParserV2,
  rows: readonly unknown[],
  evidenceRef: string,
  at: string,
  declaredBatchVersion?: number,
): AutoAcquireParsedRowV2[] {
  assertEnabled(parser);
  assertEvidence(evidenceRef);
  if (declaredBatchVersion !== undefined
    && !AUTO_ACQUIRE_QUEUE_SCHEMA_SUPPORTED.includes(declaredBatchVersion)) {
    throw new Error(
      `auto-acquire-queue-parser-v2-unsupported-batch-version:${declaredBatchVersion}`,
    );
  }
  const parsed: AutoAcquireParsedRowV2[] = [];
  const seenDoorIds = new Set<string>();

  const reject = (doorId: string, rowIndex: number, detail: string): void => {
    parser.rejectedRows += 1;
    parser.deviations.push({
      doorId, kind: 'parser-compat-v2', detail, evidenceRef, rowIndex, at,
    });
  };

  rows.forEach((raw, rowIndex) => {
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
      reject(`row-${rowIndex}`, rowIndex, '队列行非对象,进偏差不吞');
      return;
    }
    const row = raw as Record<string, unknown>;
    const fields = Object.fromEntries(
      (Object.keys(AUTO_ACQUIRE_FIELD_MIGRATION_MAP) as CanonicalField[])
        .map((f) => [f, readField(row, f)]),
    ) as Record<CanonicalField, FieldRead>;

    const doorIdRaw = fields.doorId.value;
    const doorId = typeof doorIdRaw === 'string' && doorIdRaw.trim()
      ? doorIdRaw
      : `row-${rowIndex}`;

    // 版本钉:多钉同在须一致;无钉按一版旧行并记迁移,不垫当前版。
    const migrations: AutoAcquireFieldMigration[] = [];
    const pins = VERSION_KEYS.filter((k) => k in row).map((k) => row[k]);
    if (pins.some((p) => p !== pins[0])) {
      reject(doorId, rowIndex, '版本钉多键不一致(schemaVersion/schema_version/v),不猜哪个对');
      return;
    }
    let schemaVersion: 1 | 2;
    if (pins.length === 0) {
      schemaVersion = 1;
      migrations.push({ from: '(no-version-pin)', to: 'schemaVersion=1', kind: 'version-default' });
    } else if (!Number.isInteger(pins[0])
      || !AUTO_ACQUIRE_QUEUE_SCHEMA_SUPPORTED.includes(pins[0] as number)) {
      reject(
        doorId, rowIndex,
        `版本钉不支持:${String(pins[0])}(支持 ${AUTO_ACQUIRE_QUEUE_SCHEMA_SUPPORTED.join('/')},当前 ${AUTO_ACQUIRE_QUEUE_SCHEMA_CURRENT}),不猜降级`,
      );
      return;
    } else {
      schemaVersion = pins[0] as 1 | 2;
    }
    if (declaredBatchVersion !== undefined && declaredBatchVersion !== schemaVersion) {
      reject(
        doorId, rowIndex,
        `批级声明版 ${declaredBatchVersion} 与行版本钉 ${schemaVersion} 不一致,不混批蒙混`,
      );
      return;
    }

    const unknownKeys = Object.keys(row).filter((k) => !KNOWN_KEYS.has(k));
    if (unknownKeys.length > 0) {
      reject(doorId, rowIndex, `未知字段:${unknownKeys.join(',')},防拼错字段名静默丢`);
      return;
    }
    const conflicted = (Object.keys(fields) as CanonicalField[])
      .filter((f) => fields[f].conflict);
    if (conflicted.length > 0) {
      reject(doorId, rowIndex, `新旧字段同行冲突:${conflicted.join(',')},不猜哪个对`);
      return;
    }
    if (typeof doorIdRaw !== 'string' || !doorIdRaw.trim()) {
      reject(doorId, rowIndex, '缺门 id(doorId/id/door_id 均无或非字符串)');
      return;
    }
    if (seenDoorIds.has(doorIdRaw)) {
      reject(doorId, rowIndex, '同批重复门 id,后到行拒绝不覆盖先到行');
      return;
    }
    if (typeof fields.sourceName.value !== 'string' || !fields.sourceName.value.trim()) {
      reject(doorId, rowIndex, '缺源名(sourceName/name/source 均无或非字符串)');
      return;
    }
    const gate = migrateGateKind(fields.gateKind.value);
    if (gate === null) {
      reject(doorId, rowIndex, `门形非法:${String(fields.gateKind.value)},不垫 unknown 冒充`);
      return;
    }
    const license = migrateBoolean(fields.licenseChecked.value);
    if (license === null) {
      reject(doorId, rowIndex, '许可标记不可迁(只认布尔或 "true"/"false"),不猜已核未核');
      return;
    }
    const interval = migrateInteger(fields.intervalMinutes.value);
    if (interval === null || interval.value <= 0) {
      reject(doorId, rowIndex, '闹钟间隔非正整数(字符串整数可迁,余者拒绝)');
      return;
    }
    const catalog = fields.catalogCardRef.present ? fields.catalogCardRef.value : null;
    if (catalog !== null && typeof catalog !== 'string') {
      reject(doorId, rowIndex, '目录卡引用非字符串非 null(catalogCardRef/catalog_card)');
      return;
    }
    let priority: number | undefined;
    if (fields.priority.present) {
      const migratedPriority = migrateInteger(fields.priority.value);
      if (migratedPriority === null) {
        reject(doorId, rowIndex, '优先级非整数(priority/prio,字符串整数可迁)');
        return;
      }
      priority = migratedPriority.value;
      if (migratedPriority.migrated) {
        migrations.push({ from: 'priority:string', to: 'priority:number', kind: 'value-type' });
      }
    }

    // 迁移记录:旧字段名与旧值类型逐项留痕,验收可查迁了什么。
    (Object.keys(fields) as CanonicalField[]).forEach((f) => {
      const oldKey = fields[f].oldKey;
      if (oldKey !== null && !(f in row)) {
        migrations.push({ from: oldKey, to: f, kind: 'field-name' });
      }
    });
    if (gate.migrated) {
      migrations.push({ from: 'gateKind:case', to: 'gateKind:lowercase', kind: 'value-type' });
    }
    if (license.migrated) {
      migrations.push({ from: 'licenseChecked:string', to: 'licenseChecked:boolean', kind: 'value-type' });
    }
    if (interval.migrated) {
      migrations.push({ from: 'intervalMinutes:string', to: 'intervalMinutes:number', kind: 'value-type' });
    }

    seenDoorIds.add(doorIdRaw);
    if (schemaVersion === 1) parser.parsedV1 += 1;
    else parser.parsedV2 += 1;
    if (migrations.length > 0) parser.migratedRows += 1;
    parser.migrationRecords += migrations.length;

    parsed.push({
      rowIndex,
      schemaVersion,
      migrations,
      input: {
        doorId: doorIdRaw,
        sourceName: fields.sourceName.value,
        gateKind: gate.value,
        licenseChecked: license.value,
        intervalMinutes: interval.value,
        catalogCardRef: catalog as string | null,
        ...(priority !== undefined ? { priority } : {}),
      },
    });
  });

  return parsed;
}

/**
 * 二版兼容判定:带证据才判;坏行/未销偏差未清零恒判不兼容,空解析不算兼容。
 * migratedClean 另要求旧行与迁移记录清零,迁移未完不冒充已迁完。
 */
export function assessAutoAcquireQueueParserV2(
  parser: AutoAcquireQueueParserV2,
  evidenceRef: string,
): AutoAcquireCompatVerdictV2 {
  assertEnabled(parser);
  assertEvidence(evidenceRef);
  const parsedTotal = parser.parsedV1 + parser.parsedV2;
  const compatible = parsedTotal > 0
    && parser.rejectedRows === 0
    && parser.deviations.length === 0;
  return {
    compatible,
    migratedClean: compatible && parser.parsedV1 === 0 && parser.migrationRecords === 0,
    parsedV1: parser.parsedV1,
    parsedV2: parser.parsedV2,
    migratedRows: parser.migratedRows,
    migrationRecords: parser.migrationRecords,
    rejectedRows: parser.rejectedRows,
    openDeviations: parser.deviations.length,
    evidenceRef,
  };
}

/** 偏差清单:验收只看这张清单逐项销;返回副本防外部改账。 */
export function autoAcquireParserDeviationsV2(
  parser: AutoAcquireQueueParserV2,
): readonly AutoAcquireParserDeviationV2[] {
  return parser.deviations.map((d) => ({ ...d }));
}

export const AUTO_ACQUIRE_QUEUE_PARSER_V2_SNAPSHOT = {
  schemaCurrent: AUTO_ACQUIRE_QUEUE_SCHEMA_CURRENT,
  schemaSupported: AUTO_ACQUIRE_QUEUE_SCHEMA_SUPPORTED,
  versionPinRule: 'row-pin-required-or-legacy-v1-unsupported-rejected-no-guessed-downgrade',
  migrationRule: 'explicit-field-map+deterministic-value-migration-with-per-row-records',
  badRowRule: 'deviation-listed-rejected-unknown-field-and-duplicate-door-rejected',
  verdictRule: 'evidence-required-compatible-vs-migrated-clean-two-tier-empty-not-compatible',
  defaultEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;
