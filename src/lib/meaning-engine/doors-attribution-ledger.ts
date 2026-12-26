// 意义引擎署名义务台账口径 · 新功能片(liudi-new-s4w96-1225 · 2026-12-25)
//
// 背景:许可审计(s4w94)分列署名须/无须/未知,商用门(s4w95)
// 把候选内须署名门单列,但「须署名」不等于「已署名」:署名文本
// 缺失、展示面没落、履行无证据,义务都还没清。本片建署名义务
// 台账:逐门登记义务结论/署名文本/履行状态/履行证据,只判读点名,
// 不售卖、不定价、不碰 D1、不推仓。台账清≠可售卖≠已送达
// gw/阿拉丁≠闭环≠验收,售卖仍恒关 price=null。
//
// 口径:
// - 义务分账:attributionRequired=true 列 requiredDoors、=false 列
//   notRequiredDoors、=null 列 unknownDoors(未知恒不通过,保守按
//   须署名对待,不冒充无须署名,也不进已履行账)。
// - 未核/矛盾:licenseChecked=false 列 uncheckedDoors;未核却自报
//   署名结论或自报已履行列 inconsistentDoors 不采信;已核缺许可
//   证据列 missingEvidenceDoors。
// - 文本必填:须署名门 attributionText 为空列 missingTextDoors
//   恒不通过——知道要署名却没登记署什么,义务落不了地。
// - 履行清账:须署名门 fulfilled=true 且 fulfillmentEvidenceRef
//   非空才列 fulfilledDoors;未履行列 pendingDoors;自报已履行
//   却无履行证据列 missingFulfillmentEvidenceDoors 不采信。
//   无须署名门自报履行不算功劳,列 inconsistentDoors 防垫账。
// - 计数对账:门数须等于期望门数(锚点 208 可注入),差额如实
//   报 doorDelta 不凑平;重复门直接抛不双计;空集恒不通过。
// - 默认关 fail-closed:enabled 默认 false,关着判读/断言直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export interface DoorAttributionRecord {
  doorId: string;
  licenseChecked: boolean;
  /** 署名要求:true 须署名 / false 无须署名 / null 未知(保守须署名)。 */
  attributionRequired: boolean | null;
  /** 署名文本:须署名门必填,登记到底署什么。 */
  attributionText: string;
  /** 许可证据指针;已核门必填。 */
  evidenceRef: string;
  /** 是否已在展示面落署名;须履行证据才采信。 */
  fulfilled: boolean;
  /** 履行证据指针(展示面截图/页面引用等);fulfilled=true 必填。 */
  fulfillmentEvidenceRef: string;
}

export interface AttributionLedgerOptions {
  expectedDoors?: number;
}

export interface AttributionLedgerVerdict {
  /** 门数对平且未知/未核/缺文本/缺证据/矛盾/未履行全零才 true。 */
  passed: boolean;
  doors: number;
  expectedDoors: number;
  doorDelta: number;
  requiredDoors: string[];
  notRequiredDoors: string[];
  unknownDoors: string[];
  uncheckedDoors: string[];
  inconsistentDoors: string[];
  missingTextDoors: string[];
  missingEvidenceDoors: string[];
  fulfilledDoors: string[];
  pendingDoors: string[];
  missingFulfillmentEvidenceDoors: string[];
  /** 售卖恒关:台账清≠可售卖,定价保留域 price=null。 */
  sellingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AttributionLedger {
  enabled: boolean;
  sellingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const ATTRIBUTION_LEDGER_SNAPSHOT = {
  at: '2026-12-25T17:08:00+08:00',
  overviewDoors: 208,
  sellingEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createAttributionLedger(enabled = false): AttributionLedger {
  return {
    enabled,
    sellingEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function assertEnabled(ledger: AttributionLedger): void {
  if (!ledger.enabled) throw new Error('doors-attribution-ledger-disabled');
}

export function judgeAttributionLedger(
  ledger: AttributionLedger,
  doors: readonly DoorAttributionRecord[],
  options: AttributionLedgerOptions = {},
): AttributionLedgerVerdict {
  assertEnabled(ledger);
  const expectedDoors = options.expectedDoors ?? ATTRIBUTION_LEDGER_SNAPSHOT.overviewDoors;
  if (!Number.isInteger(expectedDoors) || expectedDoors < 0) {
    throw new Error(`doors-attribution-ledger-bad-expected:doors:${expectedDoors}`);
  }
  const seen = new Set<string>();
  const lists = {
    requiredDoors: [] as string[],
    notRequiredDoors: [] as string[],
    unknownDoors: [] as string[],
    uncheckedDoors: [] as string[],
    inconsistentDoors: [] as string[],
    missingTextDoors: [] as string[],
    missingEvidenceDoors: [] as string[],
    fulfilledDoors: [] as string[],
    pendingDoors: [] as string[],
    missingFulfillmentEvidenceDoors: [] as string[],
  };

  for (const door of doors) {
    if (!door.doorId.trim()) throw new Error('doors-attribution-ledger-empty-door');
    if (seen.has(door.doorId)) {
      throw new Error(`doors-attribution-ledger-duplicate-door:${door.doorId}`);
    }
    seen.add(door.doorId);
    if (typeof door.licenseChecked !== 'boolean') {
      throw new Error(
        `doors-attribution-ledger-bad-license-checked:${door.doorId}:${String(door.licenseChecked)}`,
      );
    }
    if (
      door.attributionRequired !== true &&
      door.attributionRequired !== false &&
      door.attributionRequired !== null
    ) {
      throw new Error(
        `doors-attribution-ledger-bad-attribution-required:${door.doorId}:${String(door.attributionRequired)}`,
      );
    }
    if (typeof door.fulfilled !== 'boolean') {
      throw new Error(
        `doors-attribution-ledger-bad-fulfilled:${door.doorId}:${String(door.fulfilled)}`,
      );
    }

    if (!door.licenseChecked) {
      lists.uncheckedDoors.push(door.doorId);
      if (door.attributionRequired !== null || door.fulfilled) {
        lists.inconsistentDoors.push(door.doorId);
      }
      continue;
    }
    if (!door.evidenceRef.trim()) lists.missingEvidenceDoors.push(door.doorId);

    if (door.attributionRequired === null) {
      lists.unknownDoors.push(door.doorId);
      // 未知保守须署名:自报已履行不采信,义务未清不进已履行账。
      if (door.fulfilled) lists.inconsistentDoors.push(door.doorId);
      continue;
    }
    if (door.attributionRequired === false) {
      lists.notRequiredDoors.push(door.doorId);
      // 无须署名自报履行是垫账,不算功劳。
      if (door.fulfilled) lists.inconsistentDoors.push(door.doorId);
      continue;
    }
    // 须署名:文本必填,履行须证据。
    lists.requiredDoors.push(door.doorId);
    if (!door.attributionText.trim()) lists.missingTextDoors.push(door.doorId);
    if (!door.fulfilled) {
      lists.pendingDoors.push(door.doorId);
    } else if (!door.fulfillmentEvidenceRef.trim()) {
      lists.missingFulfillmentEvidenceDoors.push(door.doorId);
      lists.pendingDoors.push(door.doorId);
    } else if (door.attributionText.trim()) {
      lists.fulfilledDoors.push(door.doorId);
    } else {
      // 有履行证据却没登记署名文本:履行的是什么说不清,不清账。
      lists.pendingDoors.push(door.doorId);
    }
  }
  for (const list of Object.values(lists)) list.sort();

  const passed =
    doors.length > 0 &&
    doors.length === expectedDoors &&
    lists.unknownDoors.length === 0 &&
    lists.uncheckedDoors.length === 0 &&
    lists.inconsistentDoors.length === 0 &&
    lists.missingTextDoors.length === 0 &&
    lists.missingEvidenceDoors.length === 0 &&
    lists.pendingDoors.length === 0 &&
    lists.missingFulfillmentEvidenceDoors.length === 0;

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

/** 台账断言:不过抛并点名首件问题与未履行数。 */
export function assertAttributionLedgerClean(
  ledger: AttributionLedger,
  doors: readonly DoorAttributionRecord[],
  options: AttributionLedgerOptions = {},
): AttributionLedgerVerdict {
  const verdict = judgeAttributionLedger(ledger, doors, options);
  if (!verdict.passed) {
    const first =
      verdict.uncheckedDoors[0] ??
      verdict.unknownDoors[0] ??
      verdict.missingTextDoors[0] ??
      verdict.pendingDoors[0] ??
      verdict.missingEvidenceDoors[0] ??
      verdict.inconsistentDoors[0] ??
      'count';
    throw new Error(
      `doors-attribution-ledger-not-clean:${first}:doors=${verdict.doors}/${verdict.expectedDoors}` +
        `:required=${verdict.requiredDoors.length}` +
        `:fulfilled=${verdict.fulfilledDoors.length}` +
        `:pending=${verdict.pendingDoors.length}` +
        `:unknown=${verdict.unknownDoors.length}`,
    );
  }
  return verdict;
}
