// 意义引擎重复门裁定包 · 六重复槽证据清单/三选一裁定路由/无裁定不动
// (liudi-new-s2w86-1225 · 新功能片,停轮刷快照)
// 六重复槽 96/138/139/143/145/172(覆盖对账 excludedSlots duplicate):
// 138/139/143/145/172 各有 duplicate-verdict 判定件(同端点/同目录、
// 停正式化/真链);96 TVmaze 无判定件,仅草案与第九十五门
// tvmaze-shows-search 同端点(api.tvmaze.com/search/shows?q=climate)
// 证据,证据清单如实标 verdictArtifact 缺失,不垫造判定件。
// 每槽三选一裁定路由恒为合并入既有门/改号/换源,裁定权只在指挥官;
// 无裁定不动:删门恒禁,改号/合并/换源/正式化/真链在无裁定证据引用时
// 恒抛,开关打开也不放行自裁。默认关 fail-closed:enabled=false 时只出
// 裁定包供看,任何处置动作抛错。空包不算通过(empty-not-pass)。
// delivered=false accepted=false price=null chainClosed=false:
// 裁定包≠已裁定≠已合并/改号/换源≠已送达≠验收≠闭环,真数未翻
// (delivered=0,chainClosed=0),不删门、不碰 D1。
import { CROSSREF_WORKS_DUPLICATE_VERDICT } from './crossref-works-duplicate-verdict';
import { EUROPEPMC_SEARCH_DUPLICATE_VERDICT } from './europepmc-search-duplicate-verdict';
import { USGS_EARTHQUAKES_DUPLICATE_VERDICT } from './usgs-earthquakes-duplicate-verdict';
import { WORLDBANK_COUNTRIES_DUPLICATE_VERDICT } from './worldbank-countries-duplicate-verdict';
import { JMA_TOKYO_FORECAST_DUPLICATE_VERDICT } from './jma-tokyo-forecast-duplicate-verdict';
import { TVMAZE_SEARCH_ENDPOINT } from './tvmaze-search-catalog-draft';
import { TVMAZE_SHOWS_SEARCH_ENDPOINT } from './tvmaze-shows-search-catalog-draft';
import { DOORS_WIRING_COVERAGE_AUDIT } from './doors-wiring-coverage-audit';

export type DuplicateRulingOption =
  | 'merge-into-existing-door'
  | 'renumber'
  | 'replace-source';

export const DUPLICATE_RULING_OPTIONS: DuplicateRulingOption[] = [
  'merge-into-existing-door',
  'renumber',
  'replace-source',
];

export interface DuplicateSlotEvidence {
  doorNumber: number;
  source: string;
  duplicateOfDoor: number;
  duplicateOfSource: string;
  /** 同端点/同目录实证;无实证不得入包冒充重复 */
  sameEndpointOrCatalogue: boolean;
  /** 判定件路径;96 无判定件为 null,如实标缺不垫造 */
  verdictArtifact: string | null;
  /** 正式化/真链已停(blocked-duplicate 或草案 pending 不续建) */
  blocked: boolean;
  evidenceNote: string;
}

export interface DuplicateRulingPackItem extends DuplicateSlotEvidence {
  rulingOptions: DuplicateRulingOption[];
  /** 裁定权只在指挥官,六弟不自裁 */
  rulingOwner: 'commander';
  /** 证据清单齐(同端点实证+判定件+已停)才算可裁;缺件先补证据 */
  evidenceComplete: boolean;
  missingEvidence: string[];
  /** 无裁定不动:恒 false,裁定包永不授权删门 */
  deleteAllowed: false;
  actionWithoutRuling: 'none-hold';
}

export interface DuplicateRulingPackResult {
  enabled: boolean;
  verdict: 'blocked-default-off' | 'awaiting-commander-ruling' | 'empty-not-pass';
  items: DuplicateRulingPackItem[];
  totals: {
    duplicateSlots: number;
    evidenceComplete: number;
    evidenceIncomplete: number;
    awaitingRuling: number;
    deleteAllowed: 0;
    delivered: 0;
    chainClosed: 0;
  };
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/**
 * 组裁定包:逐槽核证据清单,三选一路由恒定,缺证据槽点名缺件
 * 仍入包待补,不因缺件被悄悄剔除。重复槽号重复上报直接抛,不双计。
 */
export function buildDuplicateRulingPack(
  slots: DuplicateSlotEvidence[],
  options: { enabled?: boolean } = {},
): DuplicateRulingPackResult {
  const enabled = options.enabled ?? false;
  const seen = new Set<number>();
  const items: DuplicateRulingPackItem[] = slots.map((slot) => {
    if (seen.has(slot.doorNumber)) {
      throw new Error(`重复槽重复上报不双计: door-${slot.doorNumber}`);
    }
    seen.add(slot.doorNumber);
    const missingEvidence: string[] = [];
    if (!slot.sameEndpointOrCatalogue) missingEvidence.push('same-endpoint-or-catalogue-proof');
    if (!slot.verdictArtifact?.trim()) missingEvidence.push('duplicate-verdict-artifact');
    if (!slot.blocked) missingEvidence.push('blocked-state');
    if (!slot.evidenceNote?.trim()) missingEvidence.push('evidence-note');
    return {
      ...slot,
      rulingOptions: [...DUPLICATE_RULING_OPTIONS],
      rulingOwner: 'commander' as const,
      evidenceComplete: missingEvidence.length === 0,
      missingEvidence,
      deleteAllowed: false as const,
      actionWithoutRuling: 'none-hold' as const,
    };
  });
  return {
    enabled,
    verdict: !enabled
      ? 'blocked-default-off'
      : items.length === 0
        ? 'empty-not-pass'
        : 'awaiting-commander-ruling',
    items,
    totals: {
      duplicateSlots: items.length,
      evidenceComplete: items.filter((i) => i.evidenceComplete).length,
      evidenceIncomplete: items.filter((i) => !i.evidenceComplete).length,
      awaitingRuling: items.length,
      deleteAllowed: 0,
      delivered: 0,
      chainClosed: 0,
    },
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export type DuplicateSlotAction =
  | 'delete'
  | 'merge'
  | 'renumber'
  | 'replace-source'
  | 'formalize'
  | 'wire-true-chain';

/**
 * 无裁定不动闸:删门恒抛(裁定包永不授权删除,删除属保留域另行放行);
 * 默认关恒抛;其余处置须指挥官裁定证据引用,且裁定选项须与动作对应
 * (合并↔merge-into-existing-door、改号↔renumber、换源↔replace-source),
 * 正式化/真链在裁定前恒抛——裁定选了合并/改号/换源也不等于可续建重复核。
 */
export function assertDuplicateSlotActionAllowed(
  item: DuplicateRulingPackItem,
  action: DuplicateSlotAction,
  options: {
    enabled?: boolean;
    commanderRulingRef?: string;
    rulingOption?: DuplicateRulingOption;
  } = {},
): void {
  if (action === 'delete') {
    throw new Error(`裁定包不授权删门: door-${item.doorNumber}`);
  }
  if (!(options.enabled ?? false)) {
    throw new Error(`重复门裁定包默认关,处置被挡: door-${item.doorNumber}`);
  }
  if (action === 'formalize' || action === 'wire-true-chain') {
    throw new Error(`重复槽停正式化/真链,裁定前不续建: door-${item.doorNumber}`);
  }
  if (!options.commanderRulingRef?.trim()) {
    throw new Error(`无裁定不动,须指挥官裁定后才处置: door-${item.doorNumber}`);
  }
  const optionForAction: Record<string, DuplicateRulingOption> = {
    merge: 'merge-into-existing-door',
    renumber: 'renumber',
    'replace-source': 'replace-source',
  };
  if (options.rulingOption !== optionForAction[action]) {
    throw new Error(
      `裁定选项与动作不对应: door-${item.doorNumber} action=${action} ruling=${options.rulingOption ?? 'none'}`,
    );
  }
  if (!item.evidenceComplete) {
    throw new Error(
      `证据清单不齐先补证据再处置: door-${item.doorNumber} missing=${item.missingEvidence.join(',')}`,
    );
  }
}

export interface DoorsDuplicateRulingPack extends DuplicateRulingPackResult {
  kind: 'meaning-engine-doors-duplicate-ruling-pack';
  snapshotAt: string;
  enabled: false;
}

const auditDuplicateSlots = DOORS_WIRING_COVERAGE_AUDIT.excludedSlots
  .filter((s) => s.kind === 'duplicate')
  .map((s) => s.doorNumber);

const SLOT_EVIDENCE: DuplicateSlotEvidence[] = [
  {
    doorNumber: 96,
    source: 'tvmaze-search',
    duplicateOfDoor: 95,
    duplicateOfSource: 'tvmaze-shows-search',
    sameEndpointOrCatalogue: TVMAZE_SEARCH_ENDPOINT === TVMAZE_SHOWS_SEARCH_ENDPOINT,
    verdictArtifact: null,
    blocked: true,
    evidenceNote:
      '草案 tvmaze-search-catalog-draft 与第九十五门同端点 search/shows?q=climate;无 duplicate-verdict 判定件,证据缺件如实标;不删除不正式化待裁',
  },
  {
    doorNumber: CROSSREF_WORKS_DUPLICATE_VERDICT.doorNumber,
    source: CROSSREF_WORKS_DUPLICATE_VERDICT.source,
    duplicateOfDoor: CROSSREF_WORKS_DUPLICATE_VERDICT.duplicateOfDoor,
    duplicateOfSource: CROSSREF_WORKS_DUPLICATE_VERDICT.duplicateOfSource,
    sameEndpointOrCatalogue: CROSSREF_WORKS_DUPLICATE_VERDICT.sameEndpoint,
    verdictArtifact: 'src/lib/meaning-engine/crossref-works-duplicate-verdict.ts',
    blocked: CROSSREF_WORKS_DUPLICATE_VERDICT.trueChain === 'blocked-duplicate',
    evidenceNote: '与第二门 crossref 同一官方端点 api.crossref.org/works,仅查询不同;真链停',
  },
  {
    doorNumber: EUROPEPMC_SEARCH_DUPLICATE_VERDICT.doorNumber,
    source: EUROPEPMC_SEARCH_DUPLICATE_VERDICT.source,
    duplicateOfDoor: EUROPEPMC_SEARCH_DUPLICATE_VERDICT.duplicateOfDoor,
    duplicateOfSource: EUROPEPMC_SEARCH_DUPLICATE_VERDICT.duplicateOfSource,
    sameEndpointOrCatalogue: EUROPEPMC_SEARCH_DUPLICATE_VERDICT.sameEndpoint,
    verdictArtifact: 'src/lib/meaning-engine/europepmc-search-duplicate-verdict.ts',
    blocked: EUROPEPMC_SEARCH_DUPLICATE_VERDICT.formalization === 'blocked-duplicate',
    evidenceNote: '与第三门 europepmc 同一官方端点,仅查询词不同;正式化与送判停',
  },
  {
    doorNumber: USGS_EARTHQUAKES_DUPLICATE_VERDICT.doorNumber,
    source: USGS_EARTHQUAKES_DUPLICATE_VERDICT.source,
    duplicateOfDoor: USGS_EARTHQUAKES_DUPLICATE_VERDICT.duplicateOfDoor,
    duplicateOfSource: USGS_EARTHQUAKES_DUPLICATE_VERDICT.duplicateOfSource,
    sameEndpointOrCatalogue: USGS_EARTHQUAKES_DUPLICATE_VERDICT.sameEndpoint,
    verdictArtifact: 'src/lib/meaning-engine/usgs-earthquakes-duplicate-verdict.ts',
    blocked: USGS_EARTHQUAKES_DUPLICATE_VERDICT.formalization === 'blocked-duplicate',
    evidenceNote: '与第五门 usgs-earthquake 同一官方端点,仅查询参数不同;正式化与送判停',
  },
  {
    doorNumber: WORLDBANK_COUNTRIES_DUPLICATE_VERDICT.doorNumber,
    source: WORLDBANK_COUNTRIES_DUPLICATE_VERDICT.source,
    duplicateOfDoor: WORLDBANK_COUNTRIES_DUPLICATE_VERDICT.duplicateOfDoor,
    duplicateOfSource: WORLDBANK_COUNTRIES_DUPLICATE_VERDICT.duplicateOfSource,
    sameEndpointOrCatalogue: WORLDBANK_COUNTRIES_DUPLICATE_VERDICT.sameCatalogue,
    verdictArtifact: 'src/lib/meaning-engine/worldbank-countries-duplicate-verdict.ts',
    blocked: WORLDBANK_COUNTRIES_DUPLICATE_VERDICT.formalization === 'blocked-duplicate',
    evidenceNote: '与第四门 worldbank 同一国家/聚合体目录,样本前三条全等 total=296;正式化与送判停',
  },
  {
    doorNumber: JMA_TOKYO_FORECAST_DUPLICATE_VERDICT.doorNumber,
    source: JMA_TOKYO_FORECAST_DUPLICATE_VERDICT.source,
    duplicateOfDoor: JMA_TOKYO_FORECAST_DUPLICATE_VERDICT.duplicateOfDoor,
    duplicateOfSource: JMA_TOKYO_FORECAST_DUPLICATE_VERDICT.duplicateOfSource,
    sameEndpointOrCatalogue: JMA_TOKYO_FORECAST_DUPLICATE_VERDICT.sameEndpoint,
    verdictArtifact: 'src/lib/meaning-engine/jma-tokyo-forecast-duplicate-verdict.ts',
    blocked: JMA_TOKYO_FORECAST_DUPLICATE_VERDICT.formalization === 'blocked-duplicate',
    evidenceNote: '与第一百七十一门 jma-forecast 同一东京预报端点同样本;正式化/送判/真链停',
  },
];

// 包内槽号须与覆盖对账 duplicate 排除槽逐件相等,漂移即抛不冒充对平。
const packSlotNumbers = SLOT_EVIDENCE.map((s) => s.doorNumber).sort((a, b) => a - b);
const auditSlotNumbers = [...auditDuplicateSlots].sort((a, b) => a - b);
if (JSON.stringify(packSlotNumbers) !== JSON.stringify(auditSlotNumbers)) {
  throw new Error(
    `裁定包槽号与覆盖对账漂移: pack=${packSlotNumbers.join(',')} audit=${auditSlotNumbers.join(',')}`,
  );
}

export const DOORS_DUPLICATE_RULING_PACK: DoorsDuplicateRulingPack = {
  kind: 'meaning-engine-doors-duplicate-ruling-pack',
  snapshotAt: '2026-12-25T17:01:00+08:00',
  ...buildDuplicateRulingPack(SLOT_EVIDENCE),
  enabled: false,
};
