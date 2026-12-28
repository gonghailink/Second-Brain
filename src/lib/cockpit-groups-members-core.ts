// Cockpit internal groups members canonical core — 两群成员正本核
// (2026-12-28 夜 S1, 承成员真源准备 2de94847 A路): 正本
// config/internal-groups-members.json 单一真源, 本核纯校验零IO:
// 重复id/未知group/空成员/字段非法一律 fail-closed 具名拒,
// 不回写死名单冒充真源。军师/掌舵人 mentionable 照现状 false,
// 定版待指挥官, 不擅自开通@回话。facade_ready=false、sellable=0、
// charging=false 不变, 未接接口/UI/route, 未部署不冒充已通。
export const GROUP_IDS = ["daily", "dev"] as const;
export type GroupId = (typeof GROUP_IDS)[number];
export const REPLY_POLICIES = ["on_mention", "view_only"] as const;
export type ReplyPolicy = (typeof REPLY_POLICIES)[number];

export interface GroupMember {
  id: string;
  label: string;
  role: string;
  mentionable: boolean;
  reply_policy: ReplyPolicy;
}
export type GroupsMembers = Record<GroupId, { members: GroupMember[] }>;

export type ValidateResult =
  | { ok: true; groups: GroupsMembers; sellable: 0; charging: false; facade_ready: false }
  | { ok: false; defect: string; sellable: 0; charging: false; facade_ready: false };

const fail = (defect: string): ValidateResult =>
  ({ ok: false, defect, sellable: 0, charging: false, facade_ready: false });

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function validateGroupsMembers(input: unknown): ValidateResult {
  if (!isPlainObject(input) || !isPlainObject(input.groups)) return fail("groups_missing");
  for (const key of Object.keys(input.groups)) {
    if (!(GROUP_IDS as readonly string[]).includes(key)) return fail(`unknown_group:${key}`);
  }
  const groups = {} as GroupsMembers;
  for (const gid of GROUP_IDS) {
    const g = input.groups[gid];
    if (!isPlainObject(g) || !Array.isArray(g.members) || g.members.length === 0) {
      return fail(`empty_members:${gid}`);
    }
    const seen = new Set<string>();
    const members: GroupMember[] = [];
    for (const m of g.members) {
      if (!isPlainObject(m)) return fail(`member_not_object:${gid}`);
      const { id, label, role, mentionable, reply_policy } = m;
      if (typeof id !== "string" || !/^[a-z][a-z0-9_-]*$/.test(id)) return fail(`bad_id:${gid}`);
      if (seen.has(id)) return fail(`duplicate_id:${gid}:${id}`);
      seen.add(id);
      if (typeof label !== "string" || label.trim() === "") return fail(`bad_label:${gid}:${id}`);
      if (typeof role !== "string" || role.trim() === "") return fail(`bad_role:${gid}:${id}`);
      if (typeof mentionable !== "boolean") return fail(`bad_mentionable:${gid}:${id}`);
      if (!(REPLY_POLICIES as readonly string[]).includes(reply_policy as string)) {
        return fail(`bad_reply_policy:${gid}:${id}`);
      }
      if (mentionable && reply_policy !== "on_mention") return fail(`mentionable_policy_mismatch:${gid}:${id}`);
      members.push({ id, label, role, mentionable, reply_policy: reply_policy as ReplyPolicy });
    }
    groups[gid] = { members };
  }
  return { ok: true, groups, sellable: 0, charging: false, facade_ready: false };
}

export function mentionableMembers(groups: GroupsMembers, gid: GroupId): GroupMember[] {
  return groups[gid].members.filter((m) => m.mentionable);
}

/** @校验: mention 须为该群 mentionable 成员的 label 或 id, 否则具名拒。 */
export function checkMention(
  groups: GroupsMembers, gid: GroupId, mention: string,
): { ok: true; member: GroupMember } | { ok: false; defect: "mention_not_member" } {
  const member = mentionableMembers(groups, gid)
    .find((m) => m.label === mention || m.id === mention);
  return member ? { ok: true, member } : { ok: false, defect: "mention_not_member" };
}
