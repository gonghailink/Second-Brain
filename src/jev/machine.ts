// Fork patch #5 (D7): which entries count as machine-sourced for the Jev gate.
//
// PLAN.md D7, stage 2: the hard gate may hold ONLY machine-sourced entries
// （机器来源／公司层／外采）; human entries are tagged forever, never held. The
// rule below is deliberately conservative — a source is machine only when it
// is positively identified as one, by writer identity OR by producing system:
//
//   - actor is one of the machine seats (Aladdin collector, Sentinel, the gw
//     gateway member), or the row has no actor at all (system jobs), or
//   - `source` names a machine producer (the Aladdin engine/watchdog, the
//     brain summarizer, system jobs) — whatever identity carried the token.
//     This matters in production: most aladdin-engine rows sit under the
//     Owner's actor id because the engine writes through the owner's token;
//     the producing system, not the token, is what makes them machine output.
//
// Everything else — the Owner, the steward seat (DeepRhys, the helmsman's
// representative), and ANY actor or source this rule does not know — is
// human-side: judged and tagged, never held. Unknown defaults to human on
// purpose: a false hold is a worse failure than a missed one.

/** Machine member seats (users table ids, Nexus Prime roster). */
export const MACHINE_ACTOR_IDS: ReadonlySet<string> = new Set([
  "usr-0b3d1042-f4c6-4243-8c54-b08730d09f7f", // 阿拉丁 (Aladdin collector)
  "usr-851769fb-be9c-479d-94ed-a9b16b14eb7a", // Sentinel 哨兵
  "usr-16b22174-eeb8-46cc-b3d3-a1245fa190fa", // gw 网关
]);

/** `source` values a machine producer writes under, whatever the token. */
export const MACHINE_SOURCES: ReadonlySet<string> = new Set([
  "aladdin-engine",
  "aladdin-watchdog",
  "brain-summarizer",
  "system",
]);

export function isMachineSource(actorId: string | null | undefined, source: string | null | undefined): boolean {
  const actor = (actorId ?? "").trim();
  if (actor === "") return true; // system rows: no human hand on the write
  if (MACHINE_ACTOR_IDS.has(actor)) return true;
  const src = (source ?? "").trim().toLowerCase();
  return MACHINE_SOURCES.has(src);
}
