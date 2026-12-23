import { describe, expect, it } from "vitest";
import { makeSqliteD1 } from "../helpers/sqlite-d1";
import { makeTestEnv } from "../helpers/make-env";
import { D1Mock } from "../helpers/d1-mock";
import { initializeDatabase, resetDatabaseInit } from "../../src/db/init";
import { ensureTenantBootstrap } from "../../src/lib/tenancy";
import { createMember, setMemberProfile } from "../../src/lib/team-admin";
import { canonicalEmail } from "../../src/lib/email-alias-core";

async function makeEnv() {
  const d1 = makeSqliteD1();
  const env = makeTestEnv(d1.db as unknown as D1Mock);
  resetDatabaseInit();
  await initializeDatabase(env);
  await ensureTenantBootstrap(env);
  return env;
}

describe("one email one account alias gate", () => {
  it("canonicalizes case, plus-tag, gmail dots and googlemail", () => {
    expect(canonicalEmail("  Foo.Bar+promo@GoogleMail.com ")).toBe("foobar@gmail.com");
    expect(canonicalEmail("Ada+work@Co.IO")).toBe("ada@co.io");
    expect(canonicalEmail("a.b@outlook.com")).toBe("a.b@outlook.com");
    expect(canonicalEmail("+tag@gmail.com")).toBeNull();
    expect(canonicalEmail("not-an-email")).toBeNull();
  });

  it("register gate rejects alias of existing account, stores canonical", async () => {
    const env = await makeEnv();
    const { member } = await createMember(env, { name: "A", email: "Foo.Bar+1@googlemail.com" });
    expect(member.email).toBe("foobar@gmail.com");
    await expect(createMember(env, { name: "B", email: "foobar+2@gmail.com" }))
      .rejects.toMatchObject({ status: 409 });
    await expect(createMember(env, { name: "C", email: "FOOBAR@GMAIL.COM" }))
      .rejects.toMatchObject({ status: 409 });
  });

  it("legacy non-canonical row still blocks alias registration", async () => {
    const env = await makeEnv();
    const { member } = await createMember(env, { name: "A", email: "legacy@co.io" });
    await env.DB.prepare(`UPDATE users SET email = ? WHERE id = ?`)
      .bind("Legacy+old@CO.io", member.userId).run();
    await expect(createMember(env, { name: "B", email: "legacy@co.io" }))
      .rejects.toMatchObject({ status: 409 });
  });

  it("profile email change cannot take another account's alias", async () => {
    const env = await makeEnv();
    await createMember(env, { name: "A", email: "ada@co.io" });
    const { member } = await createMember(env, { name: "B", email: "bob@co.io" });
    await expect(setMemberProfile(env, member.userId, { email: "Ada+free@co.io" }))
      .rejects.toMatchObject({ status: 409 });
    await expect(setMemberProfile(env, member.userId, { email: "Bob+self@co.io" }))
      .resolves.toBeUndefined();
  });
});
