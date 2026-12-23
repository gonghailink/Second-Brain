// One email, one account (掌舵人: free-tier abuse gate, alias
// variants included). Canonical form is what gets stored, so the
// existing idx_users_email unique index enforces the race too:
// case folds, "+tag" sub-addressing strips on every domain, and
// Gmail's dot-insensitivity + googlemail twin fold to gmail.com.
// Dots stay significant elsewhere (Outlook etc.) — folding them
// would merge distinct real mailboxes.
export function canonicalEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const email = raw.trim().toLowerCase();
  const at = email.lastIndexOf("@");
  if (at <= 0 || at === email.length - 1) return null;
  let local = email.slice(0, at);
  let domain = email.slice(at + 1);
  if (/\s/.test(email) || local.includes("@") || !domain.includes(".")) return null;
  const plus = local.indexOf("+");
  if (plus === 0) return null;
  if (plus > 0) local = local.slice(0, plus);
  if (!local) return null;
  if (domain === "gmail.com" || domain === "googlemail.com") {
    local = local.replace(/\./g, "");
    domain = "gmail.com";
    if (!local) return null;
  }
  return `${local}@${domain}`;
}

export function sameAccountEmail(a: unknown, b: unknown): boolean {
  const ca = canonicalEmail(a);
  return ca !== null && ca === canonicalEmail(b);
}
