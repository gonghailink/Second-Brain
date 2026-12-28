// Works shelf cockpit face (作品架 2026-12-23): user works
// in one place — documents / spreadsheets / presentations /
// PDFs / images — shelved by kind from the entries single
// source (user workspaces). Creation center mixes work
// orders/channels and only knew doc/page/image; the shelf
// classifies file works by tags + source extension, groups
// five shelves with counts, kind filter, title line only
// (no body leaves). Free basic latest 20, paid/admin full.
// price=null, sellable=0, purchasable=false.
import { planAccountRecordFace } from "./membership-account-record-face-core";
import { hasLoneSurrogate, sliceWholeChars } from "../text/chunk";
import {
  parseStoredTags, validStoredCreatedAt,
} from "./membership-stored-payload-core";
type Db={prepare(sql:string):{bind(...a:unknown[]):{all<T>():Promise<{results?:T[]}>}}};
export const WORKS_FREE_LIMIT=20;
const FULL_LIMIT=200;
const KIND_ZH={document:"文档",spreadsheet:"表格",presentation:"演示",pdf:"PDF",image:"图片"} as const;
export type WorkKind=keyof typeof KIND_ZH;
const KINDS=Object.keys(KIND_ZH) as WorkKind[];
const TAG_KIND:Record<string,WorkKind>={
 doc:"document",document:"document","文档":"document",docx:"document",md:"document",markdown:"document",txt:"document",
 spreadsheet:"spreadsheet",sheet:"spreadsheet",xlsx:"spreadsheet",xls:"spreadsheet",csv:"spreadsheet","表格":"spreadsheet",
 presentation:"presentation",slides:"presentation",pptx:"presentation",ppt:"presentation","演示":"presentation","幻灯片":"presentation",
 pdf:"pdf",image:"image",img:"image",png:"image",jpg:"image",jpeg:"image",webp:"image",svg:"image","图片":"image",
};
// Own-enumerable snapshot, read once: an inherited
// role:"admin" / userId must not impersonate an admin
// session nobody authenticated, accessor properties are
// never invoked (a flipping getter could pass the gate
// and vanish at render), and the target is a bounded
// clean code, never unbounded raw text downstream.
function ownData(obj:unknown,key:string):unknown{
 if(!obj||typeof obj!=="object"||Array.isArray(obj))return undefined;
 const d=Object.getOwnPropertyDescriptor(obj,key);
 return d&&d.enumerable&&"value" in d?d.value:undefined;
}
function cleanCode(v:unknown,max:number):string|null{
 return typeof v==="string"&&v.length>=1&&v.length<=max
  &&!hasLoneSurrogate(v)&&!/[\u0000-\u001f\u007f]/.test(v)?v:null;
}
export function classifyWork(tagsJson:string,source:string):WorkKind{
 for(const t of parseStoredTags(tagsJson)){const key=t.toLowerCase();if(Object.hasOwn(TAG_KIND,key))return TAG_KIND[key];}
 const src=typeof source==="string"&&source.length<=2048?source:"";
 const ext=src.toLowerCase().match(/\.([a-z0-9]+)(?:$|[?#])/);
 if(ext&&Object.hasOwn(TAG_KIND,ext[1]))return TAG_KIND[ext[1]];
 return "document";
}
function titleLine(content:unknown):string{
 // Only the title line leaves; scan a bounded prefix so a
 // polluted huge body is never split whole for 80 chars.
 const head=typeof content==="string"?content.slice(0,8192):"";
 const line=head.split("\n").map(s=>s.trim()).find(s=>s.length>0)??"";
 const t=line.replace(/^#+\s*/,"");
 return (hasLoneSurrogate(t)?"":sliceWholeChars(t,80))||"未命名作品";
}
export async function planWorksShelfFace(db:Db,session:{userId:string;role:string},targetUserId?:string,filterKind?:string,nowMs:number=Date.now()){
 if(filterKind!==undefined&&!(KINDS as string[]).includes(filterKind))
  return {ok:false as const,reason:"unknown_work_kind",price:null,sellable:0,purchasable:false};
 const snap={
  userId:cleanCode(ownData(session,"userId"),128),
  role:cleanCode(ownData(session,"role"),32),
 };
 const target=cleanCode(targetUserId,128);
 if(targetUserId&&!target)
  return {ok:false as const,reason:"cannot_read_other_user",price:null,sellable:0,purchasable:false};
 const accountId=target||snap.userId;
 if(!accountId||(snap.role!=="admin"&&accountId!==snap.userId))
  return {ok:false as const,reason:"cannot_read_other_user",price:null,sellable:0,purchasable:false};
 const now=typeof nowMs==="number"&&Number.isSafeInteger(nowMs)&&nowMs>0
  ?nowMs:Date.now();
 const ceiling=now+60_000;
 const entries=(await db.prepare(
  // validity: current: valid_until filter; stored-face
  // window + length guards so future/text-time polluted
  // rows cannot top ORDER BY ... DESC and eat the LIMIT
  // hiding real works (JS filtering after cannot recover).
  `SELECT e.id,e.content,e.tags,e.source,e.created_at FROM entries e
   JOIN memberships m ON m.workspace_id=e.workspace_id
   WHERE m.user_id=?
     AND (e.valid_until IS NULL
       OR (typeof(e.valid_until) IN ('integer','real')
         AND e.valid_until>?))
     AND e.created_at>0 AND e.created_at<=?
     AND length(e.id) BETWEEN 1 AND 128
     AND length(e.content)<=1048576
     AND length(e.tags)<=16384
     AND length(e.source)<=2048
   ORDER BY e.created_at DESC LIMIT 400`).bind(accountId,now,ceiling)
  .all<Record<string,unknown>>()).results??[];
 type Item={kind:WorkKind;kind_zh:string;id:string;title:string;created_at:number};
 const all:Item[]=[];
 for(const row of entries){
  const id=cleanCode(ownData(row,"id"),128);
  const createdAt=ownData(row,"created_at");
  if(!id||!validStoredCreatedAt(createdAt,now))continue;
  const tags=ownData(row,"tags");
  const source=ownData(row,"source");
  const kind=classifyWork(
   typeof tags==="string"?tags:"",
   typeof source==="string"?source:"");
  all.push({kind,kind_zh:KIND_ZH[kind],id,
   title:titleLine(ownData(row,"content")),created_at:createdAt});
 }
 all.sort((a,b)=>b.created_at-a.created_at);
 const counts={document:0,spreadsheet:0,presentation:0,pdf:0,image:0} as Record<WorkKind,number>;
 for(const i of all)counts[i.kind]++;
 const record:any=await planAccountRecordFace(
  db as never,
  {userId:snap.userId??"",role:snap.role??""},
  target??undefined,new Date(now).toISOString());
 const summary=record.ok?record.summary:null;
 const tier=summary?(summary.tier_effective_now??summary.tier):null;
 const isAdmin=snap.role==="admin";
 const canViewFull=isAdmin?true:tier===null?null:tier!=="free";
 const limit=canViewFull?FULL_LIMIT:WORKS_FREE_LIMIT;
 const filtered=filterKind?all.filter(i=>i.kind===filterKind):all;
 const shown=filtered.slice(0,limit);
 const shelves=KINDS.map(kind=>({kind,kind_zh:KIND_ZH[kind],count:counts[kind],
  items:shown.filter(i=>i.kind===kind)}));
 return {ok:true as const,account_id:accountId,
  scope:isAdmin&&accountId!==snap.userId?"admin_panel":"session_user",
  current_tier:tier,current_tier_zh:record.ok?record.current_tier_zh:"档位未知",
  can_view_full:canViewFull,filter_kind:filterKind??null,
  items:shown,shelves,counts,total_count:all.length,
  filtered_count:filtered.length,truncated:shown.length<filtered.length,
  summary_zh:`作品架共${all.length}件（文档${counts.document} · 表格${counts.spreadsheet} · 演示${counts.presentation} · PDF${counts.pdf} · 图片${counts.image}）`+(canViewFull?"":` · 免费基础版只看最近${WORKS_FREE_LIMIT}件，升级会员看全部`),
  price:null,sellable:0,purchasable:false};
}
