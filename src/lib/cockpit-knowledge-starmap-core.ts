// Knowledge starmap face (知识库星图 2026-12-23, CMD075):
// the sparkling stars ARE the user's own knowledge graph,
// not decoration. Each star = one knowledge entry (entries
// single source, own workspace only); shared tags draw
// constellation edges; brightness grows with recency +
// connections + substance, so the map gets brighter and
// denser the more the user accumulates. Touching a star
// opens that knowledge entry. Empty map = nebula guide.
// price=null, purchasable=false.
import{hasLoneSurrogate,sliceWholeChars}from"../text/chunk";
type Db={prepare(sql:string):{bind(...a:unknown[]):{all<T>():Promise<{results?:T[]}>}}};
export const KB_STAR_CAP=300;
const EDGE_CAP=1500;
export const KB_WEB_EDGE_CAP=900;
export const KB_TINTS=["#22d3ee","#f59e0b","#a78bfa","#34d399","#f472b6","#93c5fd","#e879f9","#2dd4bf","#fb7185","#facc15"];
function seedHash(s:string):number{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function rng(seed:string){let s=seedHash(seed)||1;return()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return(s>>>0)/4294967296;};}
function stripLone(v:string):string{let out="";for(let i=0;i<v.length;i++){const c=v.charCodeAt(i);
 if(c>=0xd800&&c<=0xdbff){const n=v.charCodeAt(i+1);
  if(n>=0xdc00&&n<=0xdfff){out+=v[i]+v[i+1];i++;}}
 else if(!(c>=0xdc00&&c<=0xdfff))out+=v[i];}return out;}
function titleLine(content:string):string{
 const line=sliceWholeChars(content||"",8192).split("\n").map(s=>s.trim()).find(s=>s.length>0)??"";
 return sliceWholeChars(stripLone(line.replace(/^#+\s*/,"")),80)||"未命名知识";
}
// Stored-row rebuild: unbounded parse + String(x) casts turned
// polluted tag elements (null/object/number) into fake shared
// tags ("null") drawing constellation edges between unrelated
// stars. Only bounded producer-shape string elements count.
function parseTags(raw:unknown):string[]{
 if(typeof raw!=="string"||raw.length>16_384)return[];
 try{const t=JSON.parse(raw)as unknown;
  if(!Array.isArray(t))return[];
  return t.filter((x):x is string=>typeof x==="string")
   .map(x=>x.trim().toLowerCase())
   .filter(x=>x.length>0&&x.length<=64&&!hasLoneSurrogate(x)).slice(0,12);}
 catch{return[];}
}
// Future/NaN/string created_at made polluted rows the brightest
// star forever (recency 1) or NaN brightness; unverifiable rows
// are not stars. Non-string content crashed titleLine outright.
function storedRow(e:{id:unknown;content:unknown;created_at:unknown},now:number,seen:Set<string>):boolean{
 if(typeof e?.id!=="string"||!e.id||e.id.length>128||hasLoneSurrogate(e.id))return false;
 if(seen.has(e.id))return false;
 if(typeof e.content!=="string")return false;
 const t=e.created_at;
 if(typeof t!=="number"||!Number.isFinite(t)||t<=0||t>now+60_000)return false;
 seen.add(e.id);return true;
}
export function densityLevel(count:number){
 if(count===0)return{level:"empty",level_zh:"星云待点亮",level_en:"Nebula awaiting light",hint_zh:"你的知识星图还是一片星云——记下第一条知识，点亮第一颗星",hint_en:"Your knowledge starmap is still a nebula — record your first note to light the first star"};
 if(count<10)return{level:"sprout",level_zh:"萌芽",level_en:"Sprouting",hint_zh:"星星开始亮了，继续积累，星图会越用越亮越密",hint_en:"Stars are lighting up; keep adding and the map grows brighter and denser"};
 if(count<50)return{level:"growing",level_zh:"生长",level_en:"Growing",hint_zh:"星座正在成形，同类知识会自动连成星群",hint_en:"Constellations are forming; related knowledge links itself into clusters"};
 if(count<150)return{level:"dense",level_zh:"繁盛",level_en:"Thriving",hint_zh:"知识星图繁盛，摸任意一颗星直达那条知识",hint_en:"Your starmap is thriving; touch any star to reach that knowledge"};
 return{level:"galaxy",level_zh:"星系",level_en:"Galaxy",hint_zh:"已成星系——这是你越用越亮的知识资产",hint_en:"A galaxy of knowledge — an asset that brightens the more you use it"};
}
export async function planKnowledgeStarmapFace(
 db:Db,session:{userId:string;role:string},targetUserId?:string,
 motion?:boolean,reducedMotion?:boolean,nowMs:number=Date.now()){
 if(motion!==undefined&&typeof motion!=="boolean")
  return{ok:false as const,reason:"motion_must_be_boolean",price:null};
 if(reducedMotion!==undefined&&typeof reducedMotion!=="boolean")
  return{ok:false as const,reason:"reduced_motion_must_be_boolean",price:null};
 const accountId=targetUserId||session.userId;
 if(session.role!=="admin"&&accountId!==session.userId)
  return{ok:false as const,reason:"cannot_read_other_user",price:null};
 const now=Number.isFinite(nowMs)&&nowMs>0?nowMs:Date.now();
 // SQL window (batch5/6/7/8/9/10/11/base same shape): duplicate
 // membership rows doubled entries into the LIMIT 400 window (JS
 // dedup ran after), 400 future-dated rows topped ORDER BY and
 // hid every real star, and a text valid_until sorts above every
 // integer in SQLite type order so a polluted row never expired.
 const rows=(await db.prepare(
  // validity: current: valid_until filter
  `SELECT DISTINCT e.id,e.content,e.tags,e.created_at FROM entries e
   JOIN memberships m ON m.workspace_id=e.workspace_id
   WHERE m.user_id=? AND e.created_at>0 AND e.created_at<=?
     AND (e.valid_until IS NULL
       OR (typeof(e.valid_until) IN ('integer','real') AND e.valid_until>?))
   ORDER BY e.created_at DESC LIMIT 400`).bind(accountId,now+60_000,now)
  .all<{id:string;content:string;tags:string;created_at:number}>()).results??[];
 const seenIds=new Set<string>();
 const valid=rows.filter(e=>storedRow(e,now,seenIds));
 const shown=valid.slice(0,KB_STAR_CAP);
 const tagSets=shown.map(e=>new Set(parseTags(e.tags)));
 const degree=new Array(shown.length).fill(0);
 const edges:{a:number;b:number;weight:number;kind:string;tint:string;shared_tags:string[];alpha:number;width:number}[]=[];
 for(let i=0;i<shown.length&&edges.length<EDGE_CAP;i++)
  for(let j=i+1;j<shown.length&&edges.length<EDGE_CAP;j++){
   const sharedTags=[...tagSets[i]].filter(t=>tagSets[j].has(t));
   if(sharedTags.length>0&&degree[i]<3&&degree[j]<3){const w=sharedTags.length;
    edges.push({a:i,b:j,weight:w,kind:"tag",
     tint:KB_TINTS[seedHash(sharedTags[0])%KB_TINTS.length],
     shared_tags:sharedTags.slice(0,4),
     alpha:+Math.min(0.62,0.3+w*0.12).toFixed(2),width:+(0.8+w*0.4).toFixed(2)});
    degree[i]++;degree[j]++;}
  }
 const DAY=86400000;
 const stars=shown.map((e,i)=>{
  const rand=rng("kb-star:"+e.id);
  const ageDays=Math.max(0,(now-e.created_at)/DAY);
  const recency=Math.exp(-ageDays/30);
  const substance=Math.min(1,Math.min(e.content.length,131_072)/2000);
  const brightness=Math.min(1,0.3+0.35*recency+0.08*Math.min(degree[i],5)+0.15*substance);
  const firstTag=[...tagSets[i]][0];
  // Graph layout around the brain (03:14, Google-AI cockpit
  // reference): stars orbit the center in a wide ring so
  // association lines read as a knowledge graph hugging the
  // brain, not points scattered to the corners.
  const ang=rand()*Math.PI*2, rad=0.15+rand()*0.23;
  return{entry_id:e.id,title:titleLine(e.content),
   x:+Math.min(0.96,Math.max(0.04,0.5+Math.cos(ang)*rad*1.22)).toFixed(4),
   y:+Math.min(0.94,Math.max(0.06,0.5+Math.sin(ang)*rad*0.95)).toFixed(4),
   r:+(1+brightness*2.4).toFixed(2),brightness:+brightness.toFixed(3),
   degree:degree[i],tags:[...tagSets[i]].slice(0,6),
   tint:firstTag?KB_TINTS[seedHash(firstTag)%KB_TINTS.length]:"#cfe4ff",
   twinkle:+(0.4+rand()*1.6).toFixed(2),phase:+(rand()*Math.PI*2).toFixed(3),
   created_at:e.created_at,
   open:{entry_id:e.id,title:titleLine(e.content),action:"open_knowledge_entry"}};
 });
 // Colorful star-net densify (多彩星网入镜): nearest-neighbour web
 // edges so the facade reads as a dense multicolour knowledge net
 // even when shared-tag edges are sparse. Honest kind:"web" (proximity
 // weave, not a claimed semantic link); gradient tint endpoints.
 const webEdges:{a:number;b:number;kind:string;tint_a:string;tint_b:string;dist:number;alpha:number}[]=[];
 const seenWeb=new Set<string>();
 for(let i=0;i<stars.length&&webEdges.length<KB_WEB_EDGE_CAP;i++){
  const near=stars.map((t,j)=>({j,d:Math.hypot(t.x-stars[i].x,t.y-stars[i].y)}))
   .filter(o=>o.j!==i).sort((p,q)=>p.d-q.d).slice(0,3);
  for(const o of near){
   if(webEdges.length>=KB_WEB_EDGE_CAP)break;
   const key=Math.min(i,o.j)+"-"+Math.max(i,o.j);
   if(seenWeb.has(key))continue;seenWeb.add(key);
   webEdges.push({a:i,b:o.j,kind:"web",tint_a:stars[i].tint,tint_b:stars[o.j].tint,
    dist:+o.d.toFixed(3),alpha:+Math.max(0.16,0.44-o.d*0.4).toFixed(2)});
  }
 }
 const edgeTints=[...new Set(edges.map(e=>e.tint))];
 const dens=densityLevel(valid.length);
 const brightest=stars.length?[...stars].sort((a,b)=>b.brightness-a.brightness)[0]:null;
 const motionEnabled=(motion??true)&&!(reducedMotion??false);
 return{ok:true as const,account_id:accountId,
  scope:session.role==="admin"&&accountId!==session.userId?"admin_panel":"session_user",
  stars,star_count:stars.length,total_count:valid.length,
  truncated:valid.length>stars.length,edges,edge_count:edges.length,
  web_edges:webEdges,web_edge_count:webEdges.length,
  edge_tints:edgeTints,colorful_net:true,
  // Auto-connect (helmsman 2026-12-24 03:14): knowledge
  // points join point-to-point by association — shared-tag
  // edges are the real links, proximity web completes the
  // net; thin holographic lines, no rings around points
  // (03:11 金圈删), never stealing the brain.
  auto_connect:{enabled:true,kinds:["tag","web"],
   line:"thin_hologram",rings:false,
   tag_edge_count:edges.length,web_edge_count:webEdges.length},
  density_level:dens.level,density_level_zh:dens.level_zh,density_level_en:dens.level_en,growth_hint_zh:dens.hint_zh,growth_hint_en:dens.hint_en,
  brightest_title:brightest?brightest.title:null,
  motion_enabled:motionEnabled,
  // Touch-a-star lights the knowledge (触摸星星互动）: tap/hover
  // brightens that star, its constellation neighbours and edges
  // light with it, the rest dim, title label shows, ripple ring
  // pulses from the touch point; selection persists until the
  // next star. Works still under reduced motion (no ripple).
  touch:{enabled:true,event:"knowledge-star-open",
   hit_radius_px:32,hover_light:true,brighten:2.2,
   neighbor_light:true,dim_others:0.35,label:true,
   ripple_ms:motionEnabled?900:0,persist_selected:true,
   // Ripple quality: three staggered rings easing out from the
   // touched star (fast birth, gentle settle), width tapering,
   // tint glow + white core flash; alpha capped so the wash
   // stack budget holds. Reduced motion: ripple_ms=0, no rings.
   ripple:{rings:3,easing:"ease_out_cubic",max_radius_px:104,
    alpha_peak:0.8,ring_delay_ms:110,width_start:2.6,width_end:0.6,
    glow_px:14,core_flash:true,tint_from_star:true}},
  // Auto-twinkle (掌舵人 2026-12-24): hologram + auto-generated
  // knowledge graph, stars breathing-blink on their own phase.
  auto_twinkle:{auto:true,enabled:motionEnabled,mode:"breathing",
   alpha_floor:0.42,alpha_peak:1,radius_amp:0.38,halo_amp:0.65,
   edge_pulse:true,sparkle_core:true,reduced_motion_static:true},
  summary_zh:valid.length===0?dens.hint_zh:
   `知识库星图 · ${valid.length} 颗知识星 · ${edges.length} 条星座连线 · ${dens.level_zh}——星星就是你的知识库，越用越亮越密，摸星直达知识`,
  summary_en:valid.length===0?dens.hint_en:
   `Knowledge starmap · ${valid.length} knowledge stars · ${edges.length} constellation links · ${dens.level_en} — the stars are your knowledge base, brighter and denser with use; touch a star to reach it`,
  price:null,purchasable:false};
}
