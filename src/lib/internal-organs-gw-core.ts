// Internal organs true source via gw bus (bus blueprint).
// Audit organ reads the same gw mesh ledger the seats write
// (mesh_read, internal direct); backup/developer have no true
// source wired yet and throw so the route answers 503 honest,
// never fabricated rows. Token stays server-side (reused from
// the groups gw core); bus never self-judges membership.
import { listGwGroupMessages, type GroupsGwEnv } from "./internal-groups-gw-core";
import type { InternalOrgan, InternalOrganRow } from "./internal-organs-route-core";

export type InternalOrgansGwEnv = GroupsGwEnv;

type FetchFn = (url: string, init: RequestInit) => Promise<Response>;

/** Organs with a gw true source wired today. */
export const WIRED_INTERNAL_ORGANS: readonly InternalOrgan[] = ["audit"];

export async function listInternalOrganRows(
  env: InternalOrgansGwEnv,
  organ: InternalOrgan,
  fetchFn?: FetchFn,
): Promise<InternalOrganRow[]> {
  if (organ !== "audit") {
    throw new Error(`internal organs gw: ${organ} not connected`);
  }
  const messages = fetchFn
    ? await listGwGroupMessages(env, fetchFn)
    : await listGwGroupMessages(env);
  return messages.map((m) => ({
    id: m.id,
    title: m.title,
    status: m.from || undefined,
    ts: m.ts,
  }));
}
