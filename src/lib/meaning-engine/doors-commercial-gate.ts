// 意义引擎商用门判定口径 · 新功能片(liudi-new-s4w95-1225 · 2026-12-25)
//
// 背景:许可审计(s4w94)把商用/署名/未核三账分列,但「可商用」
// 不等于「可售卖」:涉付费许可须停报掌舵人,定价保留域未定
// (price=null),会员开关默认关。本片建商用门判定:逐门判候选/
// 阻断/停报,只判读点名,不售卖、不定价、不碰 D1、不推仓。
// 候选≠可售卖≠已开通≠已送达≠闭环≠验收。
//
// 口径:
// - 候选门:许可已核+证据在+商用=true+付费许可=false+署名结论
//   已知,才列 sellableCandidateDoors;候选只是过许可门,售卖仍
//   恒关(sellingEnabled=false、price=null),assertSellable 恒抛,
//   开售须掌舵人定价+会员开关另账,本片永不放行售卖。
// - 付费停报:paidLicenseRequired=true 逐门列 stopReportPaidDoors,
//   即使商用=true 也不进候选,停报掌舵人裁,不自购不自开。
//   付费未知(null)列 paidUnknownDoors 恒不通过,不垫免费。
// - 商用阻断:commercialUse=false 列 blockedNonCommercialDoors,
//   如实点名;商用未知列 commercialUnknownDoors 恒不通过。
// - 未核/矛盾:licenseChecked=false 列 uncheckedDoors;未核却自报
//   任一结论列 inconsistentDoors 不采信;已核缺证据列
//   missingEvidenceDoors;署名未知列 attributionUnknownDoors,
//   候选不收署名未知门(保守须署名,义务未清不进候选)。
// - 署名义务:候选内须署名门单列 candidateAttributionDoors,
//   售卖面须带署名,不因进候选免除。
// - 计数对账:门数须等于期望门数(锚点 208 可注入),差额如实报;
//   重复门直接抛不双计;空集恒不通过。
// - 默认关 fail-closed:enabled 默认 false,关着判读/断言直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export interface DoorCommercialRecord {
  doorId: string;
  licenseChecked: boolean;
  /** 商用权限:true/false/null 未知。 */
  commercialUse: boolean | null;
  /** 是否须付费许可:true 停报掌舵人 / false 无须付费 / null 未知。 */
  paidLicenseRequired: boolean | null;
  attributionRequired: boolean | null;
  evidenceRef: string;
}

export interface CommercialGateOptions {
  expectedDoors?: number;
}

export interface CommercialGateVerdict {
  /** 无未核/未知/缺证据/矛盾且门数对平才 true;停报/阻断如实点名不算判定失败。 */
  passed: boolean;
  doors: number;
  expectedDoors: number;
  doorDelta: number;
  sellableCandidateDoors: string[];
  candidateAttributionDoors: string[];
  stopReportPaidDoors: string[];
  blockedNonCommercialDoors: string[];
  uncheckedDoors: string[];
  commercialUnknownDoors: string[];
  paidUnknownDoors: string[];
  attributionUnknownDoors: string[];
  missingEvidenceDoors: string[];
  inconsistentDoors: string[];
  /** 售卖恒关:定价保留域 price=null,本片永不放行。 */
  sellingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface CommercialGate {
  enabled: boolean;
  sellingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const COMMERCIAL_GATE_SNAPSHOT = {
  at: '2026-12-25T17:07:00+08:00',
  overviewDoors: 208,
  sellingEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createCommercialGate(enabled = false): CommercialGate {
  return {
    enabled,
    sellingEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function assertEnabled(gate: CommercialGate): void {
  if (!gate.enabled) throw new Error('doors-commercial-gate-disabled');
}

function validateTriState(value: boolean | null, doorId: string, label: string): void {
  if (value !== true && value !== false && value !== null) {
    throw new Error(`doors-commercial-gate-bad-${label}:${doorId}:${String(value)}`);
  }
}

export function judgeCommercialGate(
  gate: CommercialGate,
  doors: readonly DoorCommercialRecord[],
  options: CommercialGateOptions = {},
): CommercialGateVerdict {
  assertEnabled(gate);
  const expectedDoors = options.expectedDoors ?? COMMERCIAL_GATE_SNAPSHOT.overviewDoors;
  if (!Number.isInteger(expectedDoors) || expectedDoors < 0) {
    throw new Error(`doors-commercial-gate-bad-expected:doors:${expectedDoors}`);
  }
  const seen = new Set<string>();
  const lists = {
    sellableCandidateDoors: [] as string[],
    candidateAttributionDoors: [] as string[],
    stopReportPaidDoors: [] as string[],
    blockedNonCommercialDoors: [] as string[],
    uncheckedDoors: [] as string[],
    commercialUnknownDoors: [] as string[],
    paidUnknownDoors: [] as string[],
    attributionUnknownDoors: [] as string[],
    missingEvidenceDoors: [] as string[],
    inconsistentDoors: [] as string[],
  };

  for (const door of doors) {
    if (!door.doorId.trim()) throw new Error('doors-commercial-gate-empty-door');
    if (seen.has(door.doorId)) {
      throw new Error(`doors-commercial-gate-duplicate-door:${door.doorId}`);
    }
    seen.add(door.doorId);
    if (typeof door.licenseChecked !== 'boolean') {
      throw new Error(
        `doors-commercial-gate-bad-license-checked:${door.doorId}:${String(door.licenseChecked)}`,
      );
    }
    validateTriState(door.commercialUse, door.doorId, 'commercial-use');
    validateTriState(door.paidLicenseRequired, door.doorId, 'paid-license-required');
    validateTriState(door.attributionRequired, door.doorId, 'attribution-required');

    if (!door.licenseChecked) {
      lists.uncheckedDoors.push(door.doorId);
      if (
        door.commercialUse !== null ||
        door.paidLicenseRequired !== null ||
        door.attributionRequired !== null
      ) {
        lists.inconsistentDoors.push(door.doorId);
      }
      continue;
    }
    const hasEvidence = door.evidenceRef.trim().length > 0;
    if (!hasEvidence) lists.missingEvidenceDoors.push(door.doorId);
    if (door.commercialUse === null) lists.commercialUnknownDoors.push(door.doorId);
    if (door.paidLicenseRequired === null) lists.paidUnknownDoors.push(door.doorId);
    if (door.attributionRequired === null) lists.attributionUnknownDoors.push(door.doorId);
    if (door.paidLicenseRequired === true) lists.stopReportPaidDoors.push(door.doorId);
    if (door.commercialUse === false) lists.blockedNonCommercialDoors.push(door.doorId);

    const candidate =
      hasEvidence &&
      door.commercialUse === true &&
      door.paidLicenseRequired === false &&
      door.attributionRequired !== null;
    if (candidate) {
      lists.sellableCandidateDoors.push(door.doorId);
      if (door.attributionRequired === true) {
        lists.candidateAttributionDoors.push(door.doorId);
      }
    }
  }
  for (const list of Object.values(lists)) list.sort();

  const passed =
    doors.length > 0 &&
    doors.length === expectedDoors &&
    lists.uncheckedDoors.length === 0 &&
    lists.commercialUnknownDoors.length === 0 &&
    lists.paidUnknownDoors.length === 0 &&
    lists.attributionUnknownDoors.length === 0 &&
    lists.missingEvidenceDoors.length === 0 &&
    lists.inconsistentDoors.length === 0;

  return {
    passed,
    doors: doors.length,
    expectedDoors,
    doorDelta: doors.length - expectedDoors,
    ...lists,
    sellingEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 判定断言:不过抛并点名首件问题与停报数。 */
export function assertCommercialGateClean(
  gate: CommercialGate,
  doors: readonly DoorCommercialRecord[],
  options: CommercialGateOptions = {},
): CommercialGateVerdict {
  const verdict = judgeCommercialGate(gate, doors, options);
  if (!verdict.passed) {
    const first =
      verdict.uncheckedDoors[0] ??
      verdict.commercialUnknownDoors[0] ??
      verdict.paidUnknownDoors[0] ??
      verdict.attributionUnknownDoors[0] ??
      verdict.missingEvidenceDoors[0] ??
      verdict.inconsistentDoors[0] ??
      'count';
    throw new Error(
      `doors-commercial-gate-not-clean:${first}:doors=${verdict.doors}/${verdict.expectedDoors}` +
        `:stopReportPaid=${verdict.stopReportPaidDoors.length}` +
        `:blocked=${verdict.blockedNonCommercialDoors.length}` +
        `:candidates=${verdict.sellableCandidateDoors.length}`,
    );
  }
  return verdict;
}

/**
 * 售卖断言恒抛:候选过许可门≠可售卖。定价保留域 price=null,
 * 开售须掌舵人定价+会员开关另账,本片永不放行。
 */
export function assertSellable(gate: CommercialGate, doorId: string): never {
  assertEnabled(gate);
  throw new Error(`doors-commercial-gate-selling-disabled:price=null:${doorId}`);
}
