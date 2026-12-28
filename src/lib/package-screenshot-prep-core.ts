// Cockpit package screenshot acceptance prep (套餐区截图验收准备,
// 掌舵人 2026-12-23): deterministic shot manifest only — which
// anchors, viewports, wait selectors and expected/forbidden texts
// a screenshot run must check. Prep never shoots, never deploys,
// never opens payment: screenshot_taken=false, price=null,
// purchasable=false until 掌舵人定价/部署. Commands reuse the
// existing ux-shot harness (scripts/ux-shot.mjs), no new tooling.

export interface PackageScreenshotPrepInput {
  viewport?: "desktop" | "mobile";
  theme?: "light" | "dark";
}

const VIEWPORTS = ["desktop", "mobile"] as const;
const THEMES = ["light", "dark"] as const;

export function planPackageScreenshotPrep(input: PackageScreenshotPrepInput = {}) {
  if (input.viewport !== undefined && !VIEWPORTS.includes(input.viewport))
    throw new Error(`bad_viewport:${String(input.viewport)}`);
  if (input.theme !== undefined && !THEMES.includes(input.theme))
    throw new Error(`bad_theme:${String(input.theme)}`);
  const theme = input.theme ?? "light";
  const wait = '[data-screenshot="membership-package-page"][data-screenshot-ready="true"]';
  const base = [
    {
      slug: "membership-package-page-desktop",
      viewport: "desktop" as const,
      anchor_id: "cockpit-membership-package-page",
      caption_zh: "套餐页三卡桌面",
      expected_texts: ["套餐", "4 MB", "1 GB", "10 GB", "付10用12", "价格待定", "另外收费"],
    },
    {
      slug: "membership-package-page-mobile",
      viewport: "mobile" as const,
      anchor_id: "cockpit-membership-package-page",
      caption_zh: "套餐页三卡手机",
      expected_texts: ["套餐", "4 MB", "1 GB", "10 GB", "价格待定"],
    },
    {
      slug: "membership-package-area-desktop",
      viewport: "desktop" as const,
      anchor_id: "cockpit-membership-packages-wrap",
      caption_zh: "会员套餐区导航与子面桌面",
      expected_texts: ["会员套餐", "套餐总览", "套餐页", "价格待定"],
    },
  ];
  const shots = base
    .filter((s) => input.viewport === undefined || s.viewport === input.viewport)
    .map((s) => ({
      ...s,
      theme,
      wait_selector: wait,
      scroll_script: `document.getElementById('${s.anchor_id}').scrollIntoView()`,
      forbidden_texts: ["立即购买", "立即支付", "开通会员"],
      command:
        `node scripts/ux-shot.mjs --name=${s.slug} --caption="${s.caption_zh}" ` +
        `--viewport=${s.viewport} --theme=${theme} --wait='${wait}' ` +
        `--script="document.getElementById('${s.anchor_id}').scrollIntoView()"`,
      price: null,
      sellable: 0 as const,
      purchasable: false as const,
    }));
  return {
    ok: true as const,
    state: "prep_only" as const,
    shots,
    auto_shoot: false as const,
    screenshot_taken: false as const,
    deployed: false as const,
    price: null,
    sellable: 0 as const,
    purchasable: false as const,
  };
}
