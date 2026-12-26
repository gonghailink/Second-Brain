// 数据源自动化获取队列解析器兼容 · 自动化获取升级第七片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收,增源只改队列不再逐源手工派单,
//  指挥官只验收偏差;16:14 订正:不是新起炉灶,是现役农场加引擎管线升级成
//  总线触发、会员开关、偏差验收 · liudi-auto-s1w24-1225)
//
// 本片只建队列解析器兼容模型(纯内存),不真抓取、不碰 D1、不推仓:
// - 旧字段/新字段双读:新字段(doorId/sourceName/gateKind/licenseChecked/
//   intervalMinutes/catalogCardRef/priority)与旧字段(id|door_id、name|source、
//   gate|gate_kind、license_checked、interval_minutes|interval、
//   catalog_card|catalogCard、prio)都能读,统一归一成队列登记入参。
// - 坏行进偏差不吞:非对象行、缺门 id、门形非法、间隔非正整数、许可非布尔、
//   新旧字段同行冲突,一律进偏差清单(kind=parser-compat)并拒绝该行,
//   不静默丢弃、不垫默认值冒充解析成功;好行照常归一。
// - 兼容判定带证据:每批解析与兼容判定都必须带 evidenceRef(队列文件/台账
//   读回指针),无证据直接抛;判定只看坏行计数,坏行未清零不判兼容。
// - 解析≠登记≠抓取:本片只归一入参,登记仍走队列片唯一入口。
// - 默认关 fail-closed:解析器 enabled 默认 false,关着时解析/判定直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

import type { AutoAcquireDoorInput, AutoAcquireGateKind } from './doors-auto-acquire-queue';

export type AutoAcquireRowVersion = 'new' | 'old' | 'mixed';

export interface AutoAcquireParsedRow {
  input: AutoAcquireDoorInput;
  /** 该行字段来源:全是新字段/全是旧字段/新旧混用。 */
  version: AutoAcquireRowVersion;
  rowIndex: number;
}

export interface AutoAcquireParserDeviation {
  doorId: string;
  kind: 'parser-compat';
  detail: string;
  evidenceRef: string;
  rowIndex: number;
  at: string;
}

export interface AutoAcquireParserCompat {
  enabled: boolean;
  deviations: AutoAcquireParserDeviation[];
  parsedNew: number;
  parsedOld: number;
  parsedMixed: number;
  rejectedRows: number;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireCompatVerdict {
  compatible: boolean;
  parsedNew: number;
  parsedOld: number;
  parsedMixed: number;
  rejectedRows: number;
  openDeviations: number;
  evidenceRef: string;
}

const GATE_KINDS: readonly AutoAcquireGateKind[] = ['official', 'licensed', 'public', 'unknown'];

/** 新字段 -> 旧字段别名(双读口径,增别名只改这张表)。 */
const FIELD_ALIASES = {
  doorId: ['id', 'door_id'],
  sourceName: ['name', 'source'],
  gateKind: ['gate', 'gate_kind'],
  licenseChecked: ['license_checked'],
  intervalMinutes: ['interval_minutes', 'interval'],
  catalogCardRef: ['catalog_card', 'catalogCard'],
  priority: ['prio'],
} as const;

type CanonicalField = keyof typeof FIELD_ALIASES;

export function createAutoAcquireParserCompat(enabled = false): AutoAcquireParserCompat {
  return {
    enabled,
    deviations: [],
    parsedNew: 0,
    parsedOld: 0,
    parsedMixed: 0,
    rejectedRows: 0,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function assertEnabled(parser: AutoAcquireParserCompat): void {
  if (!parser.enabled) {
    throw new Error('auto-acquire-parser-compat-disabled');
  }
}

function assertEvidence(evidenceRef: string): void {
  if (!evidenceRef.trim()) {
    throw new Error('auto-acquire-parser-compat-evidence-required');
  }
}

interface FieldRead {
  value: unknown;
  present: boolean;
  fromOld: boolean;
  conflict: boolean;
}

/** 双读一字段:新字段优先;新旧同在且值不同即冲突,不猜哪个对。 */
function readField(row: Record<string, unknown>, field: CanonicalField): FieldRead {
  const hasNew = field in row;
  const oldKey = FIELD_ALIASES[field].find((k) => k in row);
  if (hasNew && oldKey !== undefined) {
    return {
      value: row[field],
      present: true,
      fromOld: false,
      conflict: row[field] !== row[oldKey],
    };
  }
  if (hasNew) return { value: row[field], present: true, fromOld: false, conflict: false };
  if (oldKey !== undefined) {
    return { value: row[oldKey], present: true, fromOld: true, conflict: false };
  }
  return { value: undefined, present: false, fromOld: false, conflict: false };
}

/**
 * 批量解析队列行:好行归一成登记入参(标注新/旧/混用),
 * 坏行逐行进偏差清单并拒绝,不吞行、不垫数。证据必填。
 */
export function parseAutoAcquireQueueRows(
  parser: AutoAcquireParserCompat,
  rows: readonly unknown[],
  evidenceRef: string,
  at: string,
): AutoAcquireParsedRow[] {
  assertEnabled(parser);
  assertEvidence(evidenceRef);
  const parsed: AutoAcquireParsedRow[] = [];

  const reject = (doorId: string, rowIndex: number, detail: string): void => {
    parser.rejectedRows += 1;
    parser.deviations.push({
      doorId, kind: 'parser-compat', detail, evidenceRef, rowIndex, at,
    });
  };

  rows.forEach((raw, rowIndex) => {
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
      reject(`row-${rowIndex}`, rowIndex, '队列行非对象,进偏差不吞');
      return;
    }
    const row = raw as Record<string, unknown>;
    const fields = Object.fromEntries(
      (Object.keys(FIELD_ALIASES) as CanonicalField[]).map((f) => [f, readField(row, f)]),
    ) as Record<CanonicalField, FieldRead>;

    const doorIdRaw = fields.doorId.value;
    const doorId = typeof doorIdRaw === 'string' && doorIdRaw.trim()
      ? doorIdRaw
      : `row-${rowIndex}`;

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
    if (typeof fields.sourceName.value !== 'string' || !fields.sourceName.value.trim()) {
      reject(doorId, rowIndex, '缺源名(sourceName/name/source 均无或非字符串)');
      return;
    }
    if (!GATE_KINDS.includes(fields.gateKind.value as AutoAcquireGateKind)) {
      reject(doorId, rowIndex, `门形非法:${String(fields.gateKind.value)},不垫 unknown 冒充`);
      return;
    }
    if (typeof fields.licenseChecked.value !== 'boolean') {
      reject(doorId, rowIndex, '许可标记非布尔(licenseChecked/license_checked),不猜已核未核');
      return;
    }
    const interval = fields.intervalMinutes.value;
    if (!Number.isInteger(interval) || (interval as number) <= 0) {
      reject(doorId, rowIndex, '闹钟间隔非正整数(intervalMinutes/interval_minutes/interval)');
      return;
    }
    const catalog = fields.catalogCardRef.present ? fields.catalogCardRef.value : null;
    if (catalog !== null && typeof catalog !== 'string') {
      reject(doorId, rowIndex, '目录卡引用非字符串非 null(catalogCardRef/catalog_card)');
      return;
    }
    const priority = fields.priority.present ? fields.priority.value : undefined;
    if (priority !== undefined && !Number.isInteger(priority)) {
      reject(doorId, rowIndex, '优先级非整数(priority/prio)');
      return;
    }

    const usedOld = (Object.values(fields) as FieldRead[]).some((f) => f.present && f.fromOld);
    const usedNew = (Object.values(fields) as FieldRead[]).some((f) => f.present && !f.fromOld);
    const version: AutoAcquireRowVersion = usedOld && usedNew ? 'mixed' : usedOld ? 'old' : 'new';
    if (version === 'new') parser.parsedNew += 1;
    else if (version === 'old') parser.parsedOld += 1;
    else parser.parsedMixed += 1;

    parsed.push({
      rowIndex,
      version,
      input: {
        doorId: doorIdRaw,
        sourceName: fields.sourceName.value,
        gateKind: fields.gateKind.value as AutoAcquireGateKind,
        licenseChecked: fields.licenseChecked.value,
        intervalMinutes: interval as number,
        catalogCardRef: catalog as string | null,
        ...(priority !== undefined ? { priority: priority as number } : {}),
      },
    });
  });

  return parsed;
}

/**
 * 兼容判定:带证据才判;坏行/未销偏差未清零恒判不兼容,
 * 不因好行多就垫过。空解析(从未解析)不算兼容。
 */
export function assessAutoAcquireParserCompat(
  parser: AutoAcquireParserCompat,
  evidenceRef: string,
): AutoAcquireCompatVerdict {
  assertEnabled(parser);
  assertEvidence(evidenceRef);
  const parsedTotal = parser.parsedNew + parser.parsedOld + parser.parsedMixed;
  return {
    compatible: parsedTotal > 0 && parser.rejectedRows === 0 && parser.deviations.length === 0,
    parsedNew: parser.parsedNew,
    parsedOld: parser.parsedOld,
    parsedMixed: parser.parsedMixed,
    rejectedRows: parser.rejectedRows,
    openDeviations: parser.deviations.length,
    evidenceRef,
  };
}

/** 偏差清单:验收只看这张清单逐项销;返回副本防外部改账。 */
export function autoAcquireParserDeviations(
  parser: AutoAcquireParserCompat,
): readonly AutoAcquireParserDeviation[] {
  return parser.deviations.map((d) => ({ ...d }));
}

export const AUTO_ACQUIRE_PARSER_COMPAT_SNAPSHOT = {
  dualRead: 'new-fields+old-aliases-normalized-to-queue-input',
  badRowRule: 'deviation-listed-rejected-not-swallowed-no-default-padding',
  conflictRule: 'new-old-same-row-conflict-rejected-not-guessed',
  verdictRule: 'evidence-required-bad-rows-must-be-zero-empty-not-compatible',
  defaultEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;
