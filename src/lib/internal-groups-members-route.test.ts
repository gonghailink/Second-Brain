import { describe, expect, it } from "vitest";
import { judgeEndpoint } from "./cockpit-endpoint-guard-core";
import {
  handleInternalGroupsRoute,
  INTERNAL_GROUPS_MEMBERS_PATH,
} from "./internal-groups-route-core";

const admin = { userId: "u-admin", role: "admin" as const, exp: 9999999999 };
const member = { userId: "u-member", role: "member" as const, exp: 9999999999 };
const okLimiter = { check: () => true };
const url = new URL("https://cockpit.example" + INTERNAL_GROUPS_MEMBERS_PATH);
const get = () => new Request(url, { method: "GET" });

describe("internal groups members route", () => {
  it("admin 200: 日常4/开发3名单对版, 硬闸不变", async () => {
    const res = await handleInternalGroupsRoute(get(), url, admin, { limiter: okLimiter });
    expect(res?.status).toBe(200);
    const body = await res!.json() as any;
    expect(body.ok).toBe(true);
    expect(body.groups.daily.members.map((m: any) => m.id))
      .toEqual(["james", "commander", "liudi", "junshi"]);
    expect(body.groups.dev.members).toHaveLength(3);
    expect(body.sellable).toBe(0);
    expect(body.charging).toBe(false);
    expect(body.facade_ready).toBe(false);
  });
  it("非admin 403 internal_only 无名单", async () => {
    const res = await handleInternalGroupsRoute(get(), url, member, { limiter: okLimiter });
    expect(res?.status).toBe(403);
    const body = await res!.json() as any;
    expect(body.error).toBe("internal_only");
    expect(body.groups).toBeUndefined();
  });
  it("非GET 405", async () => {
    const req = new Request(url, { method: "POST" });
    const res = await handleInternalGroupsRoute(req, url, admin, { limiter: okLimiter });
    expect(res?.status).toBe(405);
  });
  it("正本故障 503 fail-closed 不回名单", async () => {
    const res = await handleInternalGroupsRoute(get(), url, admin, {
      limiter: okLimiter,
      loadMembers: () => ({ groups: { daily: { members: [] }, dev: { members: [] } } }),
    });
    expect(res?.status).toBe(503);
    const body = await res!.json() as any;
    expect(body.error).toBe("groups_members_unavailable");
    expect(body.groups).toBeUndefined();
  });
  it("端点白名单含 members 路径", () => {
    expect(judgeEndpoint(INTERNAL_GROUPS_MEMBERS_PATH).ok).toBe(true);
  });
});
