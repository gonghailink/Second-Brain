import { describe, it, expect } from "vitest";
import { enrichWithAsOf } from "../../src/recall/as-of";
import { insertVersion } from "../helpers/as-of-fixtures";
import { makeSqliteD1, type SqliteD1 } from "../helpers/sqlite-d1";
import { makeTestEnv } from "../helpers/make-env";
import { initializeDatabase, resetDatabaseInit } from "../../src/db/init";
import type { Env } from "../../src/env";
import type { RecallMatch } from "../../src/recall/types";
const DAY=86400000, NOW=Date.now();
async function run(tags:string[]){
  const sqlite:SqliteD1=makeSqliteD1(); resetDatabaseInit();
  await initializeDatabase({DB:sqlite.db as unknown as Env["DB"]} as unknown as Env);
  sqlite.seed({id:"e1",content:"new text",createdAt:NOW-40*DAY});
  insertVersion(sqlite,{entryId:"e1",seq:1,content:"old text",tags,createdAt:NOW-10*DAY});
  const match={id:"e1",content:"new text",score:1,createdAt:NOW-40*DAY,updatedAt:NOW-40*DAY,tags:[],source:"api",isUpdate:false,hop:0,validFrom:NOW-40*DAY,validFromStated:false,validUntil:null,validityState:"current",supersededBy:null,retractedSource:false} as RecallMatch;
  try{ return (await enrichWithAsOf([match],[],NOW-20*DAY,makeTestEnv(undefined,{DB:sqlite.db as unknown as Env["DB"]}),undefined)).trueMatches[0]; }
  finally{ sqlite.close(); }
}
describe("brain189 as-of tags stored face",()=>{
  it("clean astral tags retained, text shown",async()=>{
    const m=await run(["kind:episodic","star:\u{1F600}"]);
    expect(m.tags).toEqual(["kind:episodic","star:\u{1F600}"]); expect(m.content).toBe("old text");
  });
  it("oversized/lone-surrogate padded tags read absent and held-redacted",async()=>{
    for(const tags of [["x".repeat(600)],["bad\ud800"],["kind:episodic",123 as unknown as string]]){
      const m=await run(tags); expect(m.tags).toEqual([]); expect(m.content).toBe(""); expect(JSON.stringify(m)).not.toContain("\ufffd");
    }
  });
});
