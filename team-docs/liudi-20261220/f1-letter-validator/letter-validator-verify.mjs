import {validateLetter,docsGate} from "./letter-validator-core.mjs";
import {readFileSync} from "node:fs";
let p=0,f=0;const t=(n,c)=>{c?p++:(f++,console.log("FAIL",n))};
const good=JSON.parse(readFileSync(new URL("./letter-template.json",import.meta.url),"utf8"));
t("template-ok",validateLetter(good).ok);
for(const k of ["ts_bj","reply_to","evidence","ledger_hint","switch_word","slot"]){const b={...good};delete b[k];t("missing-"+k,!validateLetter(b).ok);}
t("bad-switch",!validateLetter({...good,switch_word:"闲聊"}).ok);
t("bad-id",!validateLetter({...good,id:"LIUDI123"}).ok);
t("cred-field",!validateLetter({...good,api_key:"x"}).ok);
t("docs-evidence",!validateLetter({...good,evidence:"docs/x.md"}).ok);
t("docs-gate-1",docsGate(["docs/dashboard-architecture.md"]).ok);
t("docs-gate-2",!docsGate(["a","b"]).ok);
console.log(`${p} pass / ${f} fail`);process.exit(f?1:0);
