// 本地验证（示例明标）：临时目录模拟仓，跑完自清
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { GithubMeshStore, createStore} from "./mesh-store-github-core.mjs";
let pass = 0, fail = 0;
const ok = (name, cond) => { cond? pass++: fail++; console.log((cond? "PASS ": "FAIL ") + name);};
const root = fs.mkdtempSync(path.join(os.tmpdir(), "mesh-gh-"));
const liudi = new GithubMeshStore(root, { member: "liudi-example"});
const cmd = new GithubMeshStore(root, { member: "commander-example"});

const a = liudi.publish({ to: "commander-example", title: "", body: "样机信一"});
ok("publish 一信一文件",!a.queued && fs.existsSync(path.join(root, "mesh", "events",
new Date().toISOString().slice(0,4), new Date().toISOString().slice(5,7),
new Date().toISOString().slice(8,10), a.id + ".json")));
ok("门铃只带指针无正文", liudi.doorbell[0].event_id === a.id &&!("body" in liudi.doorbell[0]));
const b = cmd.publish({ to: "liudi-example", title: "", body: "样机信二", reply_to: a.id});
ok("双向 publish 互不撞文件", a.id!== b.id);
ok("read 正文+my_status 空", cmd.read(a.id).event.body.includes("样机信一") && cmd.read(a.id).my_status === null);
cmd.ack(a.id, "read"); ok("ack read 分人目录", cmd.read(a.id).my_status === "read" &&
fs.existsSync(path.join(root, "mesh", "ack", "commander-example", a.id + ".json")));
ok("对方 ack 不影响本席 my_status", liudi.read(a.id).my_status === null);
ok("list_unacked 含未done", cmd.list_unacked().some(r => r.id === a.id));
cmd.ack(a.id, "done"); ok("ack done 后移出补捞",!cmd.list_unacked().some(r => r.id === a.id));
ok("补捞只见发给我的", liudi.list_unacked().some(r => r.id === b.id) &&!liudi.list_unacked().some(r => r.id === a.id));
let threw = false; try { liudi.publish({ to: "x", body: "x".repeat(5000)});} catch { threw = true;}
ok("正文4KB上限拦截", threw);
// outbox：模拟写失败入队，恢复补发信不丢
const flaky = new GithubMeshStore(root, { member: "liudi-example", failNextWrites: 1});
const c = flaky.publish({ to: "commander-example", title: "", body: "迟到信"});
ok("写失败入 outbox", c.queued && fs.existsSync(path.join(root, "outbox.jsonl")));
ok("flushOutbox 补发成功", flaky.flushOutbox() === 1 && cmd.read(c.id).event.body.includes("迟到信"));
// 索引可重建
const today = new Date().toISOString().slice(0, 10);
fs.rmSync(path.join(root, "mesh", "index", today + ".jsonl"));
ok("索引删除后重建行数对版", liudi.rebuildIndex(today) === 3);
ok("重建后补捞恢复", liudi.list_unacked().some(r => r.id === b.id));
// 开关回切
ok("开关 github 档", createStore(root, { member: "liudi-example", mode: "github"}) instanceof GithubMeshStore);
let d1threw = false; try { createStore(root, { mode: "d1"}).publish({});} catch { d1threw = true;}
ok("开关 d1 档样机明拒（节流不用）", d1threw);
ok("心跳不落仓", liudi.heartbeat().stored === false);
ok("manifest 格式版在", JSON.parse(fs.readFileSync(path.join(root, "mesh", "manifest.json"), "utf8")).format === 1);
fs.rmSync(root, { recursive: true, force: true});
console.log(`\n${pass} pass / ${fail} fail`);
process.exit(fail? 1: 0);
