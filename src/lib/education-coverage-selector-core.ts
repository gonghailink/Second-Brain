// CMD20261228018/019 教育P0补源 + 知识教学国家×年级×科目选择器（设计骨架，灰显占位）
// 硬闸：sellable=0、price=null、purchasable=false、supply_ready=false、栏目 OFF_RESERVED 灰显（含管理员）。
// 三源深挖落行设计：指标级切片卡（slice card）桥 education 行；源台账 127 不重复计数，
// 原卡（worldbank 主类经济财政 / unicef 主类人口社会）不动不双算；次类只暴露不授权。
// 覆盖实数带出处标签（官方目录亲核 2026-12-28），缺失具名 gap 不垫数；样本≠全量入库。

export const EDUCATION_SUBJECTS = [
  "语文", "数学", "科学", "外语", "历史", "地理", "艺术", "体育", "计算机",
] as const;
export type EducationSubject = (typeof EDUCATION_SUBJECTS)[number];

export const EDUCATION_GRADE_BANDS = [
  "学前", "小学", "初中", "高中", "大学", "成人",
] as const;
export type EducationGradeBand = (typeof EDUCATION_GRADE_BANDS)[number];

export interface EducationSourceSlice {
  source_id: string;
  slice_id: string;
  tier_row: "education";
  category_primary: "教育科研";
  geo_code: "GLOBAL";
  level: "indicator";
  licence_zh: string;
  caliber_zh: string;
  indicators: readonly { code: string; label_zh: string }[];
  coverage_note_zh: string;
}

// 指标代码以官方目录亲核为准（2026-12-28 查）：
// World Bank Indicators API v2 SE.* 系（源头多为 UIS 年调）；UNICEF SDMX EDUCATION/EDUCATION_UIS_SDG；UIS SDG4。
export const EDUCATION_SOURCE_SLICES: readonly EducationSourceSlice[] = [
  {
    source_id: "worldbank",
    slice_id: "worldbank-education-slice",
    tier_row: "education",
    category_primary: "教育科研",
    geo_code: "GLOBAL",
    level: "indicator",
    licence_zh: "CC-BY-4.0（卡面登记；可采/可供待三锁，可卖恒假）",
    caliber_zh: "全人口/学龄人口口径，行政年调为主，源头多为 UIS",
    indicators: [
      { code: "SE.PRE.ENRR", label_zh: "学前毛入学率" },
      { code: "SE.PRM.ENRR", label_zh: "小学毛入学率" },
      { code: "SE.SEC.ENRR", label_zh: "中学毛入学率" },
      { code: "SE.TER.ENRR", label_zh: "高等教育毛入学率" },
      { code: "SE.PRM.CMPT.ZS", label_zh: "小学完成率" },
      { code: "SE.SEC.CMPT.LO.ZS", label_zh: "初中完成率" },
      { code: "SE.ADT.LITR.ZS", label_zh: "成人识字率(15+)" },
      { code: "SE.ADT.1524.LT.ZS", label_zh: "青年识字率(15-24)" },
      { code: "SE.PRM.UNER.ZS", label_zh: "小学失学儿童占比" },
      { code: "SE.PRM.TCAQ.ZS", label_zh: "小学受训教师占比" },
    ],
    coverage_note_zh: "覆盖国家数/最新年份待官方 API 样本抓取亲核，不冒充已覆盖",
  },
  {
    source_id: "unicef",
    slice_id: "unicef-education-slice",
    tier_row: "education",
    category_primary: "教育科研",
    geo_code: "GLOBAL",
    level: "indicator",
    licence_zh: "逐数据集条件许可（卡面登记；许可未清不进可售面）",
    caliber_zh: "儿童口径（住户调查 DHS/MICS + UIS 模型估计），与世行全人口口径差异具名不混算",
    indicators: [
      { code: "ED_CR_L1_UIS_MOD", label_zh: "小学完成率(模型)" },
      { code: "ED_CR_L2_UIS_MOD", label_zh: "初中完成率(模型)" },
      { code: "ED_CR_L3_UIS_MOD", label_zh: "高中完成率(模型)" },
      { code: "ED_ROFST_L1_UIS_MOD", label_zh: "小学失学率(模型)" },
      { code: "ED_ROFST_L2_UIS_MOD", label_zh: "初中失学率(模型)" },
      { code: "ED_ROFST_L3_UIS_MOD", label_zh: "高中失学率(模型)" },
      { code: "ED_ROFST_L02", label_zh: "学前失学率" },
      { code: "ED_ANAR_L01", label_zh: "幼儿教育净入学率" },
    ],
    coverage_note_zh: "UNICEF 教育管线 16 指标源自 48 个 UIS 代码（官方 DW 手册）；覆盖实数待 SDMX 样本亲核",
  },
  {
    source_id: "unesco-uis",
    slice_id: "unesco-uis-education-slice",
    tier_row: "education",
    category_primary: "教育科研",
    geo_code: "GLOBAL",
    level: "indicator",
    licence_zh: "CC BY-SA 4.0（卡面登记；署名-相同方式共享）",
    caliber_zh: "SDG4 口径锚：正式教育行政统计，按层级/性别拆分",
    indicators: [
      { code: "SDG4.1.1", label_zh: "学习成果达最低熟练度" },
      { code: "SDG4.1.2", label_zh: "完成率" },
      { code: "SDG4.1.3", label_zh: "末年级毛入学比" },
      { code: "SDG4.1.4", label_zh: "失学率" },
      { code: "SDG4.2.2", label_zh: "学前参与率" },
      { code: "SDG4.6.1", label_zh: "识字率" },
      { code: "SDG4.c.1", label_zh: "受训教师占比" },
    ],
    coverage_note_zh: "UIS 2025-02 刷新：4.1.4 报 219 国/地区(1970-2024)、4.1.3 报 214、4.1.1 报 148(1995-2023)、4.7.3 首报 110",
  },
];

// 口径对照：同名指标冲突具名不静默合并
export const EDUCATION_CALIBER_CONFLICTS = [
  { topic_zh: "完成率", note_zh: "世行 SE.PRM.CMPT.ZS 行政口径 vs UNICEF ED_CR_L1_UIS_MOD 模型估计 vs UIS SDG4.1.2，三者具名并列不合并" },
  { topic_zh: "失学率", note_zh: "世行 SE.PRM.UNER.ZS vs UNICEF ED_ROFST_*_UIS_MOD vs UIS SDG4.1.4，儿童年龄带口径差异具名" },
  { topic_zh: "入学率", note_zh: "世行毛入学率可超100%（超龄在学），与净入学/净出勤不可混算" },
] as const;

export interface SelectorCountry { iso: string; name_zh: string; region_zh: string; income_zh: string }
export interface SchoolSystemMap { iso: string; entry_age: number | null; band_years: Partial<Record<EducationGradeBand, number>>; mapped: boolean }
export interface CellSupply { iso: string; band: string; subject: string; source_zh: string; freshness_zh: string; language: string }

function ownSnapshot(input: unknown): Record<string, unknown> | null {
  if (typeof input !== "object" || input === null || Array.isArray(input)) return null;
  const out: Record<string, unknown> = {};
  for (const key of Reflect.ownKeys(input)) {
    if (typeof key !== "string") return null;
    const d = Object.getOwnPropertyDescriptor(input, key);
    if (!d || !d.enumerable || !("value" in d)) return null;
    out[key] = d.value;
  }
  return out;
}

export interface SelectorVerdict {
  ok: boolean;
  defects: string[];
  column_state: "OFF_RESERVED";
  admin_same_grey: true;
  sellable: 0;
  price: null;
  purchasable: false;
  supply_ready: false;
  total_cells: number;
  bright_cells: number;
  grey_cells: number;
  cells: { iso: string; band: string; subject: string; bright: boolean; gap_zh: string | null; source_zh: string | null; freshness_zh: string | null; language: string | null }[];
}

// 国家清单配置驱动（调用方传全球清单）；年级学制映射不到具名 unmapped；无数据灰格具名 gap。
export function buildEducationSelector(input: unknown): SelectorVerdict {
  const base = { column_state: "OFF_RESERVED" as const, admin_same_grey: true as const, sellable: 0 as const, price: null, purchasable: false as const, supply_ready: false as const };
  const snap = ownSnapshot(input);
  if (!snap) return { ok: false, defects: ["dirty-input"], ...base, total_cells: 0, bright_cells: 0, grey_cells: 0, cells: [] };
  const defects: string[] = [];
  if (snap.sellable !== 0) defects.push("sellable-claimed");
  if (snap.column_state !== undefined && snap.column_state !== "OFF_RESERVED") defects.push("column-flip-rejected");
  const countries = Array.isArray(snap.countries) ? snap.countries : [];
  const systems = new Map<string, SchoolSystemMap>();
  if (Array.isArray(snap.systems)) for (const s of snap.systems as SchoolSystemMap[]) if (s && typeof s.iso === "string") systems.set(s.iso, s);
  const supplies = new Map<string, CellSupply>();
  if (Array.isArray(snap.supplies)) for (const s of snap.supplies as CellSupply[]) {
    if (!s) continue;
    if (!(EDUCATION_SUBJECTS as readonly string[]).includes(s.subject)) { defects.push(`unknown-subject:${String(s.subject)}`); continue; }
    if (!(EDUCATION_GRADE_BANDS as readonly string[]).includes(s.band)) { defects.push(`unknown-band:${String(s.band)}`); continue; }
    supplies.set(`${s.iso}|${s.band}|${s.subject}`, s);
  }
  const cells: SelectorVerdict["cells"] = [];
  for (const c of countries as SelectorCountry[]) {
    if (!c || typeof c.iso !== "string" || !/^[A-Z]{2,3}$/.test(c.iso)) { defects.push(`unknown-country:${String((c as SelectorCountry)?.iso)}`); continue; }
    const sys = systems.get(c.iso);
    for (const band of EDUCATION_GRADE_BANDS) {
      for (const subject of EDUCATION_SUBJECTS) {
        const sup = supplies.get(`${c.iso}|${band}|${subject}`);
        if (!sys || !sys.mapped) {
          cells.push({ iso: c.iso, band, subject, bright: false, gap_zh: "unmapped:学制未映射", source_zh: null, freshness_zh: null, language: null });
        } else if (sup && sup.source_zh && sup.freshness_zh && sup.language) {
          cells.push({ iso: c.iso, band, subject, bright: true, gap_zh: null, source_zh: sup.source_zh, freshness_zh: sup.freshness_zh, language: sup.language });
        } else {
          cells.push({ iso: c.iso, band, subject, bright: false, gap_zh: "gap:缺源/缺年级粒度/缺科目拆分", source_zh: null, freshness_zh: null, language: null });
        }
      }
    }
  }
  const bright = cells.filter((x) => x.bright).length;
  return { ok: defects.length === 0, defects, ...base, total_cells: cells.length, bright_cells: bright, grey_cells: cells.length - bright, cells };
}
