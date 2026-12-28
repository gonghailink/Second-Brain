// Works shelf cockpit face (作品架 2026-12-23): user works
// in one place — documents / spreadsheets / presentations /
// PDFs / images — shelved by kind from the entries single
// source (user workspaces). Creation center mixes work
// orders/channels and only knew doc/page/image; the shelf
// classifies file works by tags + source extension, groups
// five shelves with counts, kind filter, title line only
// (no body leaves). Free basic latest 20, paid/admin full.
// price=null, purchasable=false.
import { planAccountRecordFace } from "./membership-account-record-face-core";
import { hasLoneSurrogate, sliceWholeChars } from "../text/chunk";
import { parseStoredTags } from "./membership-stored-payload-core";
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
export function classifyWork(tagsJson:string,source:string):WorkKind{
 for(const t of parseStoredTags(tagsJson)){const key=t.toLowerCase();if(Object.hasOwn(TAG_KIND,key))return TAG_KIND[key];}
 const ext=(typeof source==="string"?source:"").toLowerCase().match(/\.([a-z0-9]+)(?:$|[?#])/);
 if(ext&&Object.hasOwn(TAG_KIND,ext[1]))return TAG_KIND[ext[1]];
 return "document";
}
function titleLine(content:string):string{
 const line=content.split("\n").map(s=>s.trim()).find(s=>s.length>0)??"";
 const t=line.replace(/^#+\s*/,"");
 return (hasLoneSurrogate(t)?"":sliceWholeChars(t,80))||"未命名作品";
}
export async function planWorksShelfFace(db:Db,session:{userId:string;role:string},targetUserId?:string,filterKind?:string,nowMs:number=Date.now()){
 if(filterKind!==undefined&&!(KINDS as string[]).includes(filterKind))
  return {ok:false as const,reason:"unknown_work_kind",price:null};
 const accountId=targetUserId||session.userId;
 if(session.role!=="admin"&&accountId!==session.userId)
  return {ok:false as const,reason:"cannot_read_other_user",price:null};
 const entries=(await db.prepare(
  // validity: current: valid_until filter
  `SELECT e.id,e.content,e.tags,e.source,e.created_at FROM entries e
   JOIN memberships m ON m.workspace_id=e.workspace_id
   WHERE m.user_id=? AND (e.valid_until IS NULL OR e.valid_until>?)
   ORDER BY e.created_at DESC LIMIT 400`).bind(accountId,nowMs)
  .all<{id:string;content:string;tags:string;source:string;created_at:number}>()).results??[];
 type Item={kind:WorkKind;kind_zh:string;id:string;title:string;created_at:number};
 const all:Item[]=entries.map(e=>{const kind=classifyWork(e.tags,e.source);
  return {kind,kind_zh:KIND_ZH[kind],id:e.id,title:titleLine(e.content),created_at:e.created_at};});
 all.sort((a,b)=>b.created_at-a.created_at);
 const counts={document:0,spreadsheet:0,presentation:0,pdf:0,image:0} as Record<WorkKind,number>;
 for(const i of all)counts[i.kind]++;
 const record:any=await planAccountRecordFace(db as never,session,targetUserId,new Date(nowMs).toISOString());
 const summary=record.ok?record.summary:null;
 const tier=summary?(summary.tier_effective_now??summary.tier):null;
 const isAdmin=session.role==="admin";
 const canViewFull=isAdmin?true:tier===null?null:tier!=="free";
 const limit=canViewFull?FULL_LIMIT:WORKS_FREE_LIMIT;
 const filtered=filterKind?all.filter(i=>i.kind===filterKind):all;
 const shown=filtered.slice(0,limit);
 const shelves=KINDS.map(kind=>({kind,kind_zh:KIND_ZH[kind],count:counts[kind],
  items:shown.filter(i=>i.kind===kind)}));
 return {ok:true as const,account_id:accountId,
  scope:isAdmin&&accountId!==session.userId?"admin_panel":"session_user",
  current_tier:tier,current_tier_zh:record.ok?record.current_tier_zh:"档位未知",
  can_view_full:canViewFull,filter_kind:filterKind??null,
  items:shown,shelves,counts,total_count:all.length,
  filtered_count:filtered.length,truncated:shown.length<filtered.length,
  summary_zh:`作品架共${all.length}件（文档${counts.document} · 表格${counts.spreadsheet} · 演示${counts.presentation} · PDF${counts.pdf} · 图片${counts.image}）`+(canViewFull?"":` · 免费基础版只看最近${WORKS_FREE_LIMIT}件，升级会员看全部`),
  price:null,purchasable:false};
}
