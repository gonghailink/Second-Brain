// 接口卡五栏
// 归件: 器官backup | 唯一操作人: liudi-s5 | 输入: 本地backups/包清单(只读)+既有四证证据在册
// 输出: 台账落仓施工包(文件格式/更新节奏/回读验收清单)+dry-run台账草案+校验器
// 边界: 只读本地,不真写仓,不改workflow,不碰凭证值,不部署,不自销账;草案≠已落仓≠四证齐
import {readdirSync,statSync,readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

export const LEDGER_SPEC={
  repo:'gonghailink/Second-Brain',
  path:'backups/LEDGER.jsonl',
  format:'JSONL append-only, one line per event, UTF-8, LF, sorted by seq',
  headerLine:{kind:'header',schema:'backup-ledger/v1',note:'append-only; never rewrite history lines; corrections are new correction events'},
  eventKinds:['pack-landed','pack-missing','netdisk-synced','decrypt-reverified','restore-drilled','alert-raised','correction'],
  packFields:['seq','kind','date','file','bytes','sha256','source','prevHash','hash'],
  forbiddenFields:['passphrase','secret','token','plaintext','password','key'],
  hashRule:'hash=sha256(prevHash+JSON.stringify(event without hash)); genesis prevHash=64 zeros',
};
export const UPDATE_RHYTHM=[
  {when:'each pack commit (workflow schedule 21:30UTC / manual dispatch)',do:'append one pack-landed line in same commit as the pack; no pack without ledger line'},
  {when:'daily 06:00 CST check',do:'if yesterday pack absent, append pack-missing line + alert; missing is recorded, never silently skipped'},
  {when:'netdisk sync / decrypt reverify / restore drill completes',do:'append matching event line with evidence ref in same change'},
  {when:'any correction',do:'append correction event referencing seq; never edit or delete prior lines'},
  {when:'weekly',do:'readback audit: recompute chain + compare ledger vs backups/ dir, report drift by name'},
];
export const READBACK_CHECKLIST=[
  {id:'RB1',check:'ledger file exists at backups/LEDGER.jsonl in repo, header schema=backup-ledger/v1',ruler:'commander'},
  {id:'RB2',check:'every pack in backups/ has exactly one pack-landed line; counts equal, drift named',ruler:'commander'},
  {id:'RB3',check:'each line bytes+sha256 recomputed from pack file match ledger (name+bytes+sha256 triple)',ruler:'commander'},
  {id:'RB4',check:'hash chain recomputes end-to-end; tampered line named by seq',ruler:'commander'},
  {id:'RB5',check:'missing days each have pack-missing line (no silent gaps)',ruler:'commander'},
  {id:'RB6',check:'no forbidden credential/plaintext fields anywhere in ledger',ruler:'commander'},
  {id:'RB7',check:'new pack commit includes its ledger line in same commit (2 consecutive days)',ruler:'commander'},
  {id:'RB8',check:'workflow change to append ledger + repo secret needs James nod (retained domain)',ruler:'james'},
];
const sha=s=>createHash('sha256').update(s).digest('hex');
const GENESIS='0'.repeat(64);

export function scanBackups(dir){
  return readdirSync(dir).filter(f=>/^brain-\d{4}-\d{2}-\d{2}\.json\.gpg$/.test(f)).sort().map(f=>{
    const p=join(dir,f),buf=readFileSync(p);
    return {file:f,date:f.slice(6,16),bytes:statSync(p).size,sha256:sha(buf)};
  });
}
export function buildDraftLedger(entries,{today='2026-12-23'}={}){
  if(!Array.isArray(entries)||!entries.length) throw new Error('entries-empty');
  const seen=new Set();
  for(const e of entries){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(e.date)||!(e.bytes>0)||!/^[0-9a-f]{64}$/.test(e.sha256||'')) throw new Error('bad-entry:'+e.date);
    if(seen.has(e.date)) throw new Error('duplicate-date:'+e.date); seen.add(e.date);
  }
  const sorted=[...entries].sort((a,b)=>a.date.localeCompare(b.date));
  const lines=[{...LEDGER_SPEC.headerLine}];
  let prevHash=GENESIS,seq=0;
  const push=ev=>{seq++;const base={seq,...ev,prevHash};const hash=sha(prevHash+JSON.stringify(base));
    lines.push({...base,hash});prevHash=hash;};
  // missing days inside span get explicit lines (no silent gaps)
  const DAY=86400000,start=new Date(sorted[0].date+'T00:00:00Z'),end=new Date(today+'T00:00:00Z');
  const byDate=new Map(sorted.map(e=>[e.date,e]));
  for(let t=start.getTime();t<=end.getTime();t+=DAY){
    const date=new Date(t).toISOString().slice(0,10),e=byDate.get(date);
    if(e) push({kind:'pack-landed',date,file:e.file,bytes:e.bytes,sha256:e.sha256,source:'local-scan-draft'});
    else push({kind:'pack-missing',date,file:null,bytes:null,sha256:null,source:'local-scan-draft'});
  }
  return {spec:LEDGER_SPEC,rhythm:UPDATE_RHYTHM,checklist:READBACK_CHECKLIST,lines,
    summary:{packs:sorted.length,events:seq,missing:seq-sorted.length,
      latest:sorted[sorted.length-1].date,chainHead:prevHash},
    boundaries:{executed:false,repoWritten:false,workflowChanged:false,credentialsTouched:false,
      deployed:false,accepted:false,fourEvidenceComplete:false}};
}
export function validateLedger(pkg){
  const errs=[];
  if(!pkg||!Array.isArray(pkg.lines)||pkg.lines.length<2) return {valid:false,errs:['lines-missing']};
  const [header,...events]=pkg.lines;
  if(header.kind!=='header'||header.schema!=='backup-ledger/v1') errs.push('bad-header');
  let prevHash=GENESIS;
  events.forEach((ev,i)=>{
    if(ev.seq!==i+1) errs.push('seq-gap:'+ev.seq);
    if(!LEDGER_SPEC.eventKinds.includes(ev.kind)) errs.push('bad-kind:'+ev.seq);
    for(const f of LEDGER_SPEC.forbiddenFields) if(f in ev) errs.push('forbidden-field:'+f+'@'+ev.seq);
    if(ev.prevHash!==prevHash) errs.push('chain-break:'+ev.seq);
    const {hash,...base}=ev;
    if(sha(ev.prevHash+JSON.stringify(base))!==hash) errs.push('hash-mismatch:'+ev.seq);
    if(ev.kind==='pack-landed'&&(!(ev.bytes>0)||!/^[0-9a-f]{64}$/.test(ev.sha256||''))) errs.push('bad-pack-line:'+ev.seq);
    prevHash=ev.hash;
  });
  if(pkg.boundaries?.repoWritten!==false) errs.push('repoWritten-not-false');
  if(pkg.boundaries?.executed!==false) errs.push('executed-not-false');
  return {valid:errs.length===0,errs};
}
export function crossCheck(pkg,entries){
  const landed=pkg.lines.filter(l=>l.kind==='pack-landed');
  const drift=[];
  const byFile=new Map(landed.map(l=>[l.file,l]));
  for(const e of entries){const l=byFile.get(e.file);
    if(!l) drift.push('in-dir-not-ledger:'+e.file);
    else if(l.bytes!==e.bytes||l.sha256!==e.sha256) drift.push('triple-mismatch:'+e.file);}
  const dirFiles=new Set(entries.map(e=>e.file));
  for(const l of landed) if(!dirFiles.has(l.file)) drift.push('in-ledger-not-dir:'+l.file);
  return {drift,landedCount:landed.length,dirCount:entries.length};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  if(process.argv.includes('--execute')){console.error('refused: dry-run only, repo write needs commander release + James for secret');process.exit(2);}
  const here=dirname(fileURLToPath(import.meta.url));
  const dir=join(here,'../../repos/Second-Brain/backups');
  const entries=scanBackups(dir);
  const pkg=buildDraftLedger(entries);
  const v=validateLedger(pkg),x=crossCheck(pkg,entries);
  console.log(JSON.stringify({summary:pkg.summary,valid:v.valid,errs:v.errs,drift:x.drift,
    specPath:LEDGER_SPEC.path,rhythmSteps:UPDATE_RHYTHM.length,checklist:READBACK_CHECKLIST.length,
    boundaries:pkg.boundaries},null,2));
}
