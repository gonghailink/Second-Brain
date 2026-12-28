import { describe, expect, it } from "vitest";
import canonical from "../../config/internal-groups-members.json";
import {
  checkMention, mentionableMembers, validateGroupsMembers,
} from "./cockpit-groups-members-core";

describe("cockpit groups members canonical core", () => {
  it("正本对版: 日常4/开发3, @按钮=mentionable数2/2, 硬闸不变", () => {
    const r = validateGroupsMembers(canonical);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.groups.daily.members).toHaveLength(4);
    expect(r.groups.dev.members).toHaveLength(3);
    expect(mentionableMembers(r.groups, "daily").map((m) => m.id))
      .toEqual(["commander", "liudi"]);
    expect(mentionableMembers(r.groups, "dev")).toHaveLength(2);
    expect(r.sellable).toBe(0);
    expect(r.charging).toBe(false);
    expect(r.facade_ready).toBe(false);
  });
  it("fail-closed: 重复id/未知group/空成员具名拒", () => {
    const dup = structuredClone(canonical) as any;
    dup.groups.dev.members.push({ ...dup.groups.dev.members[0] });
    expect(validateGroupsMembers(dup)).toMatchObject({ ok: false, defect: "duplicate_id:dev:commander" });
    const unk = structuredClone(canonical) as any;
    unk.groups.secret = unk.groups.dev;
    expect(validateGroupsMembers(unk)).toMatchObject({ ok: false, defect: "unknown_group:secret" });
    const empty = structuredClone(canonical) as any;
    empty.groups.daily.members = [];
    expect(validateGroupsMembers(empty)).toMatchObject({ ok: false, defect: "empty_members:daily" });
    expect(validateGroupsMembers(null)).toMatchObject({ ok: false, defect: "groups_missing" });
  });
  it("@校验: 在册mentionable过, 军师/掌舵人/不存在具名拒", () => {
    const r = validateGroupsMembers(canonical);
    if (!r.ok) throw new Error("canonical invalid");
    expect(checkMention(r.groups, "daily", "指挥官").ok).toBe(true);
    expect(checkMention(r.groups, "dev", "liudi").ok).toBe(true);
    expect(checkMention(r.groups, "daily", "军师引擎"))
      .toEqual({ ok: false, defect: "mention_not_member" });
    expect(checkMention(r.groups, "daily", "掌舵人").ok).toBe(false);
    expect(checkMention(r.groups, "dev", "不存在的人").ok).toBe(false);
  });
});
