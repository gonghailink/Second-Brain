// Jarvis fusion cockpit v25 — local dev only, NOT deployed. Charging off.
// 定版: Jarvis x dynamic glass x living brain; centre never swapped; stars = knowledge points, no decorative rings.
// v8: media face, reminders, general settings, market!=store. v7: personal centre, user-added data sources (view-only), ERP internal. v6: 12 chart types x two sources (mother/user-added), BYO-Key one-input (user layer, masked, never to bus), admin superset check. v5: pinned stars, two groups, help, export. v4: star search/filter + relationship links, conversation (own brain first, private by default),
// membership same-origin panel, persisted skin/lang, Esc + "/" shortcuts, responsive.
const COCKPIT_LANGS=Object.freeze(['en','zh','ja','ko','de','fr','es','it','pt','nl','sv','pl']); // core_constant_alias_gate: exported constants frozen, no forged langs/tiers/stars/storage/features
function cockpitT(key){if(typeof t==='function'){const v=t('cockpit.'+key);if(v&&v!=='cockpit.'+key)return v;}return key;}
function cockpitDict(){return new Proxy({},{get:(_,k)=>cockpitT(k)});}
const TIERS=Object.freeze([{id:'free'},{id:'entry'},{id:'medium'},{id:'advanced'}].map(Object.freeze));
let cataloguePrices={};
function cleanCataloguePrices(d){ // catalogue_price_gate: whole payload honest or no prices shown
 const plain=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
 if(!plain(d)||!plain(d.catalogue))return null;
 for(const o of [d,d.catalogue]){
  if('sellable' in o&&o.sellable!==0)return null;
  if('purchasable' in o&&o.purchasable!==false)return null;
  if('charging' in o&&o.charging!==false&&o.charging!=='off')return null;}
 const tiers=d.catalogue.tiers;
 if(!Array.isArray(tiers)||tiers.length!==TIERS.length)return null;
 const out={};
 for(let i=0;i<TIERS.length;i++){const x=tiers[i];
  if(!plain(x)||x.tier!==TIERS[i].id)return null;
  if(x.price_cents===null||x.price_cents===undefined)continue;
  if(!Number.isSafeInteger(x.price_cents)||x.price_cents<0||x.price_cents>1000000000)return null;
  out[x.tier]=x.price_cents/100;}
 return out;}
async function loadCatalogue(){try{const r=await fetch('/cockpit/api/membership/catalogue',{credentials:'same-origin'});if(!r.ok)throw new Error('catalogue_unavailable');const d=await r.json();cataloguePrices=cleanCataloguePrices(d)||{};}catch(e){cataloguePrices={};}return Object.assign({},cataloguePrices);} // catalogue_alias_gate: loaded prices never handed out live, mutating the return cannot forge tier prices
function tierPrice(id){return TIERS.some(t=>t.id===id)&&cataloguePrices[id]!==undefined?cataloguePrices[id]:'—';}
function tierPriceLabel(id){const p=tierPrice(id);return typeof p==='number'?'$'+p:'—';}
const state={lang:'en',owner:'主人',mode:'meeting',previewTier:null,
 matrixSocial:{enabled:false,locked:true,visible:true,unlockHint:'Unlock in Store',dailyReminder:true},
 membership:{sameOrigin:'same-origin',charging:'off',exposedUrls:[],tiers:TIERS},
 brain:{centre:'living-brain',neverSwapped:true,starsAreKnowledgePoints:true,decorativeRings:false,privateByDefault:true},
 skin:{glass:60,light:60,rotation:true},selectedStar:null,chat:[],starQuery:'',pinned:[],
 chart:'line',chartSource:'mother',chartPref:{type:'line',source:'mother',remembered:'local'},
 byoKey:{set:false,masked:'',kind:null,model:null,layer:'user',sentToBus:false},
 talkTarget:'brain',groups:[{id:'office',members:['owner','DeepRhys','liudi'],visible:true},{id:'dev',members:['owner','DeepRhys','liudi'],visible:true}]};
const POINTS=[
 {id:'bawei',title:'八维',links:['junshi','guanshi']},
 {id:'aladdin',title:'Aladdin',links:['junshi','charts']},
 {id:'junshi',title:'军师',links:['guanshi']},
 {id:'guanshi',title:'观势',links:['charts']},
 {id:'membership',title:'Membership',links:['groups']},
 {id:'charts',title:'Charts',links:[]},
 {id:'groups',title:'Groups',links:['erp']},
 {id:'erp',title:'ERP',links:[]}];
POINTS.forEach(p=>{Object.freeze(p.links);Object.freeze(p);});Object.freeze(POINTS);
function starPos(i,n){const a=i/n*6.283185307,r=170+(i%3)*55;return{x:Math.cos(a)*r,y:Math.sin(a)*r*.62};}
function pointCopy(p){return{id:p.id,title:p.title,links:(p.links||[]).slice()};} // star_point_alias_gate: stars are knowledge points, never handed out live or forged
function filterPoints(query){if(query===undefined||query===null)query='';
 if(typeof query!=='string'||query.length>200||/[\u0000-\u001f\u007f]/.test(query))return[];
 const q=personTextKey(query);if(query.trim()&&!q)return[];state.starQuery=q; // query_variant_gate: invisible query never registers, zero-width/fullwidth dressing still finds the real star/command/group text, invisible brain question/answer/source never counts
 if(!q)return POINTS.map(pointCopy);
 return POINTS.filter(p=>personTextKey(p.id).includes(q)||personTextKey(p.title).includes(q)).map(pointCopy);}
function relationshipLinks(){const out=[];const idx={};POINTS.forEach((p,i)=>idx[p.id]=i);
 POINTS.forEach(p=>(p.links||[]).forEach(t=>{if(idx[t]!==undefined)out.push({from:p.id,to:t,fromPos:starPos(idx[p.id],POINTS.length),toPos:starPos(idx[t],POINTS.length)});}));
 return out;}
function evidenceTextBad(t){return /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(t);} // evidence_source_alias_gate: source text never control-forged, stored replies/sources never handed out live
function askBrain(text,answer){const q=typeof text==='string'?text.trim():'';if(!q||!personTextKey(q)||q.length>500||evidenceTextBad(q))return null; // query_variant_gate
 const hit=filterPoints(q)[0]||POINTS.find(p=>p.id===state.selectedStar)||null;
 const a=(answer&&typeof answer==='object'&&!Array.isArray(answer))?answer:null;
 const src=a&&typeof a.source==='string'?a.source.trim():'';
 const at=a&&typeof a.observed_at==='string'?a.observed_at.trim():'';
 const body=a&&typeof a.text==='string'?a.text.trim():'';
 const ok=!!(src&&personTextKey(src)&&src.length<=200&&!/[\u0000-\u001f\u007f]/.test(src)&&body&&personTextKey(body)&&body.length<=4000&&!evidenceTextBad(body)&&evidenceTimeGate(at)); // query_variant_gate
 const reply=ok?{role:'brain',private:true,status:'answered',text:body,source:src,observed_at:at,star:hit?hit.id:null}
  :{role:'brain',private:true,status:'pending',error:'brain_answer_source_required',text:'waiting for brain source',source:null,observed_at:null,star:hit?hit.id:null};
 state.chat.push({role:'owner',text:q},reply);if(state.chat.length>200)state.chat.splice(0,state.chat.length-200);return Object.assign({},reply);}

function neighbours(id){if(typeof id!=='string')return[];const p=POINTS.find(x=>x.id===id);if(!p)return[];
 const out=new Set(p.links||[]);POINTS.forEach(x=>{if((x.links||[]).includes(id))out.add(x.id);});
 return [...out].map(x=>POINTS.find(p2=>p2.id===x)).filter(Boolean).map(pointCopy);}
function setMode(mode){if(mode!=='meeting'&&mode!=='development')return null; // mode_switch_gate: only real meeting/development, junk never silently flips mode
 state.mode=mode;
if(typeof document!=='undefined'){document.getElementById('modeBtn').textContent=cockpitT(state.mode);
  document.body.dataset.mode=state.mode;}
 return state.mode;}
function previewTier(id){const t=TIERS.find(x=>x.id===id);if(!t)return null;
 state.previewTier=t.id;return {tier:t.id,price:tierPrice(t.id),charging:'off',previewOnly:true};}
function clearChat(){state.chat=[];if(typeof document!=='undefined')renderChat();return 0;}
function nextStar(dir){if(dir!==1&&dir!==-1)return null;const ids=filterPoints(state.starQuery||'').map(p=>p.id);
 if(!ids.length)return null;let i=ids.indexOf(state.selectedStar);
 i=(i+dir+ids.length)%ids.length;return selectStar(ids[i]);}
function togglePin(id){if(!POINTS.find(p=>p.id===id))return null;const i=state.pinned.indexOf(id);
 if(i>=0)state.pinned.splice(i,1);else state.pinned.push(id);
 if(typeof document!=='undefined')document.querySelectorAll('.star').forEach(el=>el.classList.toggle('pinned',state.pinned.includes(el.dataset.id)));
 return state.pinned.slice();}
const TALK_TARGETS=Object.freeze([{id:'brain',mode:null,locked:false},{id:'daily',mode:'meeting',locked:false},{id:'dev',mode:'development',locked:false},{id:'matrix',mode:null,locked:true}].map(Object.freeze));
function plusMenuItems(){return TALK_TARGETS.map(x=>({id:x.id,locked:x.locked,selected:state.talkTarget===x.id}));}
function selectTalkTarget(id){const t=TALK_TARGETS.find(x=>x.id===id);if(!t)return null;
 if(t.locked)return{ok:false,locked:true,target:state.talkTarget,matrixSocial:'Off · reserved 灰锁'};
 state.talkTarget=t.id;if(t.mode)setMode(t.mode);
 if(typeof document!=='undefined')document.querySelectorAll('[data-talk]').forEach(el=>el.classList.toggle('selected',el.dataset.talk===t.id));
 return{ok:true,target:t.id,mode:state.mode};}
function groupList(){return state.groups.map(g=>({id:g.id,members:g.members.slice(),visible:g.visible}));}
function exportChat(){return state.chat.map(m=>m.role+': '+m.text).join('\n');}
function helpText(){return cockpitT('help');}

const CHART_TYPES=Object.freeze([{id:'line',zh:'折线'},{id:'bar',zh:'柱状'},{id:'donut',zh:'环图'},{id:'scatter',zh:'散点'},{id:'heatmap',zh:'热力'},{id:'candlestick',zh:'K线'},{id:'bawei-radar',zh:'八维雷达'},{id:'sankey',zh:'桑基'},{id:'map-heat',zh:'地图热区'},{id:'network',zh:'关系网络'},{id:'calendar-heat',zh:'日历热力'},{id:'funnel',zh:'漏斗'}].map(Object.freeze));
function selectChart(id){const c=CHART_TYPES.find(x=>x.id===id);if(!c)return null;state.chart=c.id;state.chartPref={type:c.id,source:state.chartSource,remembered:'local'};
 if(typeof document!=='undefined')document.querySelectorAll('.chartBtn').forEach(el=>el.classList.toggle('selected',el.dataset.id===c.id));
 persist();return {chart:c.id,source:state.chartSource};}
function setChartSource(src){if(!['mother','user'].includes(src))return null;state.chartSource=src;state.chartPref={type:state.chart,source:src,remembered:'local'};persist();return state.chartSource;}
function dualprotoModels(config){const raw=config===undefined?(typeof globalThis!=='undefined'?globalThis.DUALPROTO_MODELS:null):config; // byo_key_variant_gate: zero-width/fullwidth dressing never forges a model id or a key, protocol kind never misread
 const c=(raw&&typeof raw==='object'&&!Array.isArray(raw))?raw:{};
 const pick=v=>{const out=[];if(!Array.isArray(v))return out;for(const x of v){if(typeof x!=='string')continue;const t=x.trim();if(!t||t.length>128||/[^\x21-\x7e]/.test(t)||out.includes(t))continue;out.push(t);if(out.length>=100)break;}return out;};
 return {claude:pick(c.claude),'openai-compatible':pick(c['openai-compatible'])};}
function setByoKey(raw,model,config){ // byo_key_gate: key/model only real strings, no coercion, bounded, no control chars
 if(typeof raw!=='string')return null;const k=raw.trim();
 if(k.length<16||k.length>512||/[^\x21-\x7e]/.test(k))return null; // byo_key_variant_gate
 const kind=k.startsWith('sk-ant-')?'claude':'openai-compatible';
 const models=dualprotoModels(config)[kind];
 const m=model===undefined||model===null||model==='' ? null : (typeof model==='string'?model.trim():'');
 if(m!==null&&!models.includes(m))
  return {error:'model_protocol_mismatch',set:false,kind:kind,model:null,modelsAvailable:models,layer:'user',sentToBus:false,persisted:false};
 state.byoKey={set:true,masked:'\u2022\u2022\u2022\u2022',kind:kind,model:m,layer:'user',sentToBus:false};
 return {set:true,masked:state.byoKey.masked,kind:kind,model:m,modelsAvailable:models,layer:'user',sentToBus:false,persisted:false};}
function clearByoKey(){state.byoKey={set:false,masked:'',kind:null,model:null,layer:'user',sentToBus:false};return false;}
const USER_FEATURES=Object.freeze(['brain','charts-mother','charts-user','groups','matrix-social','store','byo-key','settings']);
const ADMIN_EXTRAS=Object.freeze(['review','quota','audit','switches']);
function adminSuperset(){const admin=USER_FEATURES.concat(ADMIN_EXTRAS);
 const missing=USER_FEATURES.filter(f=>!admin.includes(f));
 return {superset:missing.length===0,missing:missing,user:USER_FEATURES.slice(),admin:admin};}
function renderCharts(){if(typeof document==='undefined')return;const box=document.getElementById('chartBox');box.innerHTML='';
 const src=document.createElement('div');
 [['mother',cockpitT('motherCharts')],['user',cockpitT('userCharts')]].forEach(pair=>{const b=document.createElement('button');b.textContent=pair[1];b.onclick=()=>{setChartSource(pair[0]);renderCharts();};if(state.chartSource===pair[0])b.className='selected';src.appendChild(b);});
 box.appendChild(src);
 CHART_TYPES.forEach(c=>{const b=document.createElement('button');b.className='chartBtn'+(state.chart===c.id?' selected':'');b.dataset.id=c.id;b.textContent=state.lang==='zh'?c.zh:c.id;b.onclick=()=>selectChart(c.id);box.appendChild(b);});}
function persist(storage){try{const s=storage||(typeof localStorage!=='undefined'?localStorage:null);if(!s)return false;
 s.setItem('nexus-cockpit',JSON.stringify({lang:state.lang,skin:state.skin,pinned:state.pinned,mode:state.mode,chart:state.chart,chartSource:state.chartSource,chartPref:{type:state.chart,source:state.chartSource},owner:state.owner,lastMatrixReminderDay:state.lastMatrixReminderDay||null}));return true;}catch(e){return false;}}
function cleanSkin(s,base){const b=base||{glass:60,light:60,rotation:true};const o=(s&&typeof s==='object'&&!Array.isArray(s))?s:{};
 const num=(v,d)=>typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.min(100,v)):d;
 return{glass:num(o.glass,b.glass),light:num(o.light,b.light),rotation:typeof o.rotation==='boolean'?o.rotation:b.rotation};}
function validDayKey(d){if(typeof d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d))return false;
 const t=new Date(d+'T00:00:00Z');return !Number.isNaN(t.getTime())&&t.toISOString().slice(0,10)===d;}
function restore(storage){try{const s=storage||(typeof localStorage!=='undefined'?localStorage:null);if(!s)return false;
 const raw=s.getItem('nexus-cockpit');if(!raw||typeof raw!=='string'||raw.length>65536)return false;const v=JSON.parse(raw);
 if(!v||typeof v!=='object'||Array.isArray(v))return false;
 if(COCKPIT_LANGS.includes(v.lang))state.lang=v.lang;state.skin=cleanSkin(v.skin,state.skin);if(Array.isArray(v.pinned))state.pinned=[...new Set(v.pinned.filter(id=>POINTS.find(p=>p.id===id)))];if(v.mode)state.mode=v.mode==='development'?'development':'meeting';if(CHART_TYPES.find(c=>c.id===v.chart))state.chart=v.chart;if(['mother','user'].includes(v.chartSource))state.chartSource=v.chartSource;if(v.chartPref&&typeof v.chartPref==='object'&&CHART_TYPES.find(c=>c.id===v.chartPref.type)&&['mother','user'].includes(v.chartPref.source)){state.chart=v.chartPref.type;state.chartSource=v.chartPref.source;}state.chartPref={type:state.chart,source:state.chartSource,remembered:'local'};if(validDayKey(v.lastMatrixReminderDay))state.lastMatrixReminderDay=v.lastMatrixReminderDay;const restoredOwner=cleanPersonText(v.owner,24);/*settings_restore_alias_gate: restored owner real bounded text only, settings never handed out live, no coercion*/if(restoredOwner){state.owner=restoredOwner;if(state.personal)state.personal.owner=state.owner;}return true;}catch(e){return false;}}
function applyLang(lang){state.lang=COCKPIT_LANGS.includes(lang)?lang:'en';if(typeof initI18n==='function')initI18n(state.lang);const t=cockpitDict();
 if(typeof document==='undefined')return t;
 document.documentElement.lang=state.lang==='zh'?'zh-CN':state.lang;const lb=document.getElementById('langBtn');const NAMES={en:'English',zh:'中文',ja:'日本語',ko:'한국어',de:'Deutsch',fr:'Français',es:'Español',it:'Italiano',pt:'Português',nl:'Nederlands',sv:'Svenska',pl:'Polski'};if(lb)lb.textContent='🌐 '+(NAMES[state.lang]||state.lang);document.querySelectorAll('#langMenu [data-lang]').forEach(b=>b.setAttribute('aria-checked',String(b.dataset.lang===state.lang)));
 document.getElementById('q').placeholder=t.ask;
 document.getElementById('starSearch').placeholder=t.search;
 const ki=document.getElementById('keyInput');if(ki)ki.placeholder=(t.keyPlaceholder&&t.keyPlaceholder!=='keyPlaceholder')?t.keyPlaceholder:(state.lang==='zh'?'粘贴模型 Key（OpenAI 兼容或 Claude 原生均可，自动识别）':'Paste your model key (OpenAI-compatible or Claude native, auto-detected)');
 document.getElementById('store').textContent=t.store;
 document.getElementById('send').textContent=t.send;
 document.getElementById('settingsBtn').textContent=t.settings;
 document.getElementById('panelClose').textContent=t.close;
 document.querySelectorAll('[data-i18n]').forEach(el=>{el.textContent=t[el.dataset.i18n]||el.textContent;});
 persist();return t;}
function showPanel(title,body,boxId){if(typeof document==='undefined')return;
 const panel=document.getElementById('panel');
 document.getElementById('panelTitle').textContent=title;
 document.getElementById('panelBody').textContent=body||'';
 ['settingsBox','membershipBox','groupsBox','teamBox','helpBox','chartBox','keyBox','meBox','sourcesBox','erpBox','mediaBox','remindBox','marketBox','workBox','meaningBox','junshiBox','statusBox','privacyBox','notifyBox','displayBox'].forEach(id=>document.getElementById(id).hidden=id!==boxId);
 panel.hidden=false;}
function selectStar(input){const id=typeof input==='string'?input:(input&&typeof input==='object'&&typeof input.id==='string'?input.id:null);
 const p=id?POINTS.find(x=>x.id===id):null;if(!p)return null;state.selectedStar=p.id;
if(typeof document!=='undefined'){showPanel(p.title,'Knowledge point: '+p.title,null);
  document.querySelectorAll('.star').forEach(el=>el.classList.toggle('selected',el.dataset.id===p.id));const nb=document.getElementById('neighbours');nb.innerHTML='';const h=document.createElement('p');h.textContent=cockpitT('neighbours');nb.appendChild(h);neighbours(p.id).forEach(n=>{const b=document.createElement('button');b.className='nb';b.textContent=n.title;b.onclick=()=>selectStar(n);nb.appendChild(b);});const pin=document.createElement('button');pin.textContent=state.pinned.includes(p.id)?cockpitT('unpin'):cockpitT('pin'); pin.onclick=()=>{togglePin(p.id);selectStar(p.id);};nb.appendChild(pin);}
 return pointCopy(p);}
function applySkin(s){state.skin=cleanSkin(s,state.skin);
if(typeof document!=='undefined'){const core=document.getElementById('core');
  core.style.boxShadow='0 0 '+(40+state.skin.light)+'px #3b82f666';
  core.style.animationPlayState=state.skin.rotation?'running':'paused';
  document.getElementById('panel').style.backdropFilter='blur('+(4+state.skin.glass/5)+'px)';
  document.getElementById('setGlass').value=state.skin.glass;
  document.getElementById('setLight').value=state.skin.light;
  document.getElementById('setRotation').checked=!!state.skin.rotation;}
 persist();return Object.assign({},state.skin);}
function renderChat(){if(typeof document==='undefined')return;const log=document.getElementById('chatlog');log.innerHTML='';
 state.chat.slice(-6).forEach(m=>{const d=document.createElement('div');d.className='msg'+(m.role==='owner'?' me':'');d.textContent=m.text;log.appendChild(d);});
 log.scrollTop=log.scrollHeight;}
function sendQuestion(){if(typeof document==='undefined')return null;const input=document.getElementById('q');
 const r=askBrain(input.value);if(r){input.value='';renderChat();}return r;}
function renderMembership(){if(typeof document==='undefined')return;const box=document.getElementById('membershipBox');box.innerHTML='';
 TIERS.forEach(t=>{const row=document.createElement('div');row.className='tier';
  const a=document.createElement('span');a.textContent=t.id;const b=document.createElement('span');
  b.textContent=tierPriceLabel(t.id);const pv=document.createElement('button');pv.textContent=cockpitT('preview');pv.onclick=()=>{const r=previewTier(t.id);document.getElementById('panelBody').textContent=r.tier+' '+tierPriceLabel(r.tier)+' — '+cockpitT('chargingOff');};row.append(a,b,pv);box.appendChild(row);});
 const note=document.createElement('p');note.textContent=cockpitT('chargingOff');box.appendChild(note);}
function renderGroups(){if(typeof document==='undefined')return;const box=document.getElementById('groupsBox');box.innerHTML='';
 groupList().forEach(g=>{const d=document.createElement('div');d.className='grp';d.textContent=(g.id==='office'?cockpitT('office'):cockpitT('devGroup'))+' · '+g.members.join(', ');box.appendChild(d);});}
if(typeof document!=='undefined'){
 restore();
 const b=document.getElementById('brain');const svg=document.getElementById('links');
 function drawLinks(){const r=b.getBoundingClientRect();svg.setAttribute('viewBox','0 0 '+r.width+' '+r.height);svg.innerHTML='';
  relationshipLinks().forEach(l=>{const line=document.createElementNS('http://www.w3.org/2000/svg','line');
   line.setAttribute('x1',r.width/2+l.fromPos.x);line.setAttribute('y1',r.height/2+l.fromPos.y);
   line.setAttribute('x2',r.width/2+l.toPos.x);line.setAttribute('y2',r.height/2+l.toPos.y);
   line.setAttribute('stroke','rgba(147,197,253,.35)');svg.appendChild(line);});}
 POINTS.forEach((p,i)=>{const s=document.createElement('button');s.className='star';s.title=p.title;
  s.dataset.id=p.id;s.setAttribute('aria-label',p.title);
  const pos=starPos(i,POINTS.length);
  s.style.left=`calc(50% + ${pos.x}px)`;s.style.top=`calc(50% + ${pos.y}px)`;
  s.onclick=()=>selectStar(p);b.appendChild(s);});
 const count=document.getElementById('starCount');
 function applyFilter(){const hits=filterPoints(document.getElementById('starSearch').value);
  const ids=new Set(hits.map(p=>p.id));
  document.querySelectorAll('.star').forEach(el=>el.hidden=!ids.has(el.dataset.id));
  count.textContent=hits.length+'/'+POINTS.length;}
 document.getElementById('starSearch').oninput=applyFilter;applyFilter();drawLinks();
 if(typeof addEventListener!=='undefined')addEventListener('resize',drawLinks);
 const tick=()=>{const now=new Date();document.getElementById('clock').textContent=now.toLocaleTimeString();
  document.getElementById('date').textContent=now.toLocaleDateString();};
 tick();setInterval(tick,1000);
 if(typeof renderWeather==='function')renderWeather();try{const wc=localStorage.getItem('sb-weather-city');if(wc&&typeof loadWeather==='function')loadWeather(wc);}catch(e){}
 document.getElementById('modeBtn').onclick=()=>setMode(state.mode==='meeting'?'development':'meeting');
 const langBtn=document.getElementById('langBtn'),langMenu=document.getElementById('langMenu');langBtn.onclick=()=>{langMenu.hidden=!langMenu.hidden;langBtn.setAttribute('aria-expanded',String(!langMenu.hidden));};langMenu.querySelectorAll('[data-lang]').forEach(b=>b.onclick=()=>{applyLang(b.dataset.lang);persist();langMenu.hidden=true;langBtn.setAttribute('aria-expanded','false');});
 const plusBtn=document.getElementById('plusBtn'),plusMenu=document.getElementById('plusMenu');
 plusBtn.onclick=()=>{plusMenu.hidden=!plusMenu.hidden;plusBtn.setAttribute('aria-expanded',String(!plusMenu.hidden));};
 plusMenu.querySelectorAll('[data-talk]').forEach(b=>b.onclick=()=>{const r=selectTalkTarget(b.dataset.talk);plusMenu.hidden=true;plusBtn.setAttribute('aria-expanded','false');if(r&&!r.ok)showPanel('👥',cockpitT('unlock')+' '+cockpitT('reminder'),null);});
 document.getElementById('store').onclick=async()=>{renderMembership();showPanel(cockpitT('membership'),cockpitT('chargingOff'),'membershipBox');await loadCatalogue();renderMembership();};
 document.getElementById('groupsBtn').onclick=()=>{renderGroups();showPanel(cockpitT('groups'),'','groupsBox');};
 document.getElementById('chartsBtn').onclick=()=>{renderCharts();showPanel(cockpitT('charts'),state.chartSource+' / '+state.chart,'chartBox');};
 document.getElementById('keyBtn').onclick=()=>showPanel(cockpitT('byoKey'),cockpitT('keyHint')+(state.byoKey.set?' '+state.byoKey.masked:''),'keyBox');
 document.getElementById('keySave').onclick=()=>{const sel=document.getElementById('keyModel');const r=setByoKey(document.getElementById('keyInput').value,sel?sel.value:'');document.getElementById('keyInput').value='';document.getElementById('panelBody').textContent=r&&r.set?cockpitT('keySaved')+' '+r.masked+' ('+r.kind+(r.model?' · '+r.model:'')+')':cockpitT('keyHint');};
 document.getElementById('keyClear').onclick=()=>{clearByoKey();document.getElementById('panelBody').textContent=cockpitT('keyCleared');};
 document.getElementById('meBtn').onclick=()=>{renderPersonal();showPanel('Me','','meBox');};
 document.getElementById('sourcesBtn').onclick=()=>{renderSources();showPanel('Sources','','sourcesBox');};
 document.getElementById('erpBtn').onclick=()=>{renderErp();showPanel('ERP','','erpBox');};
 document.getElementById('mediaBtn').onclick=()=>{renderMedia();showPanel('Media','','mediaBox');};
 document.getElementById('remindBtn').onclick=()=>{renderReminders();showPanel('Reminders','','remindBox');};
 document.getElementById('teamBtn').onclick=()=>{renderTeam();showPanel('Team','','teamBox');};
 document.getElementById('marketBtn').onclick=()=>{renderMarket();showPanel('Market','','marketBox');};
 document.getElementById('helpBtn').onclick=()=>showPanel('?',helpText(),null);
 document.getElementById('settingsBtn').onclick=()=>showPanel(cockpitT('settings'),'','settingsBox');
 document.getElementById('panelClose').onclick=()=>document.getElementById('panel').hidden=true;
 document.getElementById('send').onclick=sendQuestion;
 document.getElementById('q').onkeydown=e=>{if(e.key==='Enter')sendQuestion();};
 document.getElementById('voice').onclick=()=>showPanel('🎙',cockpitT('voice'),null);
 document.getElementById('setGlass').oninput=e=>applySkin({glass:+e.target.value});
 document.getElementById('setLight').oninput=e=>applySkin({light:+e.target.value});
 document.getElementById('setRotation').onchange=e=>applySkin({rotation:e.target.checked});
 document.onkeydown=e=>{if(e.key==='Escape')document.getElementById('panel').hidden=true;
  if(e.key==='ArrowRight')nextStar(1);if(e.key==='ArrowLeft')nextStar(-1);
  if(e.key==='/'&&document.activeElement.tagName!=='INPUT'){e.preventDefault();document.getElementById('starSearch').focus();}};
 applyLang(state.lang);applySkin({});setMode(state.mode);document.querySelectorAll('.star').forEach(el=>el.classList.toggle('pinned',state.pinned.includes(el.dataset.id)));
}

// v7 personal centre / user data sources / ERP internal
const STORAGE=Object.freeze({free:'4M',entry:'300M',medium:'1G',advanced:'10G'});
state.personal={owner:state.owner,tier:'free',storage:STORAGE.free,plan:'free',tierSource:null,tierObservedAt:null};
state.dataSources=[]; // user-added, view/analyse only, keys user-layer
state.erp={internalOnly:true,visibleTo:['office','dev'],workorder:null,source:null,observedAt:null};
function cleanPersonText(v,max){ // personal_source_gate: real strings only, no coercion/control/overlong; invisible_text_gate: zero-width/format-only text never registers as owner/reminder/notify/memory/source
 if(typeof v!=='string')return null;const n=v.trim();
 if(!n||n.length>max||/[\u0000-\u001f\u007f]/.test(n)||!personTextKey(n))return null;return n;}
function personTextKey(v){return v.normalize('NFKC').replace(/[\u00ad\u034f\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]/g,'').trim().replace(/\s+/g,' ').toLowerCase();} // identity_variant_gate: zero-width/fullwidth/case dressing never forges a reserved role or duplicates a data source, invisible names never register
function setOwnerName(name){const n=cleanPersonText(name,24);if(!n)return null;
 state.owner=n;state.personal.owner=n;
 if(typeof document!=='undefined')document.getElementById('owner').textContent=n;return n;}
function personalCentre(){return {owner:state.personal.owner,tier:state.personal.tier,
 storage:Object.prototype.hasOwnProperty.call(STORAGE,state.personal.tier)?STORAGE[state.personal.tier]:STORAGE.free,charging:'off',sellable:0,
 tierSource:state.personal.tierSource||null,tierObservedAt:state.personal.tierObservedAt||null,
 keys:{byoKeySet:state.byoKey.set,layer:'user'},accounts:'same-origin'};}
function setPersonalTier(id,verdict){if(typeof id!=='string'||!Object.prototype.hasOwnProperty.call(STORAGE,id))return null;
 if(id!=='free'){const v=(verdict&&typeof verdict==='object'&&!Array.isArray(verdict))?verdict:{};
  if(v.source!=='membership'||v.tier!==id||!evidenceTimeGate(v.observed_at))
   return {error:'membership_verdict_required',tier:state.personal.tier,charging:'off',sellable:0};
  state.personal.tierSource='membership';state.personal.tierObservedAt=String(v.observed_at).trim();
 }else{state.personal.tierSource=null;state.personal.tierObservedAt=null;}
 state.personal.tier=id;state.personal.plan=id;
 state.personal.storage=STORAGE[id];return personalCentre();}
function addDataSource(name,kind,key){const n=cleanPersonText(name,40);if(!n||!personTextKey(n))return null;
 if(!['stablecoin','crypto','other'].includes(kind))
  return {error:'unknown_source_kind',name:n,keySet:false,keyMasked:'',layer:'user',sentToBus:false,viewOnly:true,trading:false};
 if(state.dataSources.some(s=>personTextKey(s.name)===personTextKey(n)))return null;
 if(state.dataSources.length>=50)
  return {error:'source_limit',name:n,kind:kind,keySet:false,keyMasked:'',layer:'user',sentToBus:false,viewOnly:true,trading:false};
 const raw=(key===undefined||key===null||key==='')?'':key;
 if(raw&&(typeof raw!=='string'||raw.length<8||raw.length>512||/[^\x21-\x7e]/.test(raw))) // source_key_variant_gate: zero-width/fullwidth/format dressing never forges a data-source key as set
  return {error:'source_key_invalid',name:n,kind:kind,keySet:false,keyMasked:'',layer:'user',sentToBus:false,viewOnly:true,trading:false};
 const src={name:n,kind:kind,layer:'user',sentToBus:false,viewOnly:true,trading:false,
  keySet:!!raw,keyMasked:raw?'••••':''};
 state.dataSources.push(src);return Object.assign({},src);}
function removeDataSource(name){const k=typeof name==='string'?personTextKey(name):'';if(!k)return false;const i=state.dataSources.findIndex(s=>personTextKey(s.name)===k);
 if(i<0)return false;state.dataSources.splice(i,1);return true;}
function erpPanel(groupId,snapshot){if(!state.erp.visibleTo.includes(groupId))return null;
 const tiers=['auto','semi-auto','manual'];const v=(snapshot&&typeof snapshot==='object'&&!Array.isArray(snapshot))?snapshot:{};
 const erpSrc=cleanPersonText(v.source,200); // evidence_source_variant_gate: invisible/format-only source never wires ERP/media/market, invisible artifact/event type never counts as evidence
 if(tiers.includes(v.workorder)&&erpSrc&&evidenceTimeGate(v.observed_at)){
  state.erp.workorder=v.workorder;state.erp.source=erpSrc;state.erp.observedAt=String(v.observed_at).trim();}
 const wired=tiers.includes(state.erp.workorder)&&!!state.erp.source&&!!state.erp.observedAt;
 return {internalOnly:true,group:groupId,status:wired?'wired':'pending',
  workorder:wired?state.erp.workorder:null,source:wired?state.erp.source:null,
  observedAt:wired?state.erp.observedAt:null,error:wired?null:'erp_source_required',
  tiers:tiers,note:'ERP visualisation internal only'};}
function renderPersonal(){const b=document.getElementById('meBox');const p=personalCentre();
 b.innerHTML='';const d=document.createElement('div');d.className='grp';
 d.textContent=p.owner+' · '+p.tier+' · '+p.storage+' · charging off';b.appendChild(d);}
function renderSources(){const b=document.getElementById('sourcesBox');b.innerHTML='';
 state.dataSources.forEach(s=>{const d=document.createElement('div');d.className='grp';
 d.textContent=s.name+' ('+s.kind+') view-only '+(s.keyMasked||'');b.appendChild(d);});
 if(!state.dataSources.length)b.textContent='No data source yet.';}
function renderErp(){const b=document.getElementById('erpBox');const e=erpPanel('office');
 b.textContent=e?(e.status==='wired'?('ERP internal · '+e.workorder+' · '+e.source):'ERP internal · waiting for ERP source'):'';}


// v8 media face / reminders / general settings / market distinct from store
state.media={kind:'music',playing:false,previewOnly:true,externalUrls:[],sourceUrl:null,source:null,observedAt:null};
state.reminders=[];state.lastMatrixReminderDay=state.lastMatrixReminderDay||null;
state.market={open:false,commissionPct:null,freezeDays:null,configSource:null,distinctFromStore:true,charging:'off'};
const MEDIA_KINDS=Object.freeze(['music','video','map','voice']);
function selectMedia(kind){if(!MEDIA_KINDS.includes(kind))return null;
 state.media={kind:kind,playing:false,previewOnly:true,externalUrls:[],sourceUrl:null,source:null,observedAt:null};
 return {kind:kind,previewOnly:true,externalUrls:[],playing:false,status:'pending',source:null,observed_at:null};}
function mediaHostPublic(host){const h=String(host||'').toLowerCase().replace(/\.$/,'').replace(/^\[|\]$/g,''); // media_host_gate: private/loopback/link-local/metadata/intranet host never registers as external media playing
 if(!h||h==='localhost'||h.endsWith('.localhost')||h.endsWith('.local')||h.endsWith('.internal')||h.endsWith('.home.arpa'))return false;
 if(h.includes(':')){if(h==='::1'||h==='::'||h.startsWith('fe8')||h.startsWith('fe9')||h.startsWith('fea')||h.startsWith('feb')||h.startsWith('fc')||h.startsWith('fd')||h.startsWith('ff')||h.startsWith('2001:db8:')||h.startsWith('::ffff:'))return false;return true;}
 const m=h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
 if(m){const a=+m[1],b=+m[2];if(a===0||a===10||a===127||a>=224||(a===169&&b===254)||(a===172&&b>=16&&b<=31)||(a===192&&b===168)||(a===100&&b>=64&&b<=127)||(a===198&&(b===18||b===19))||(a===192&&b===0)||(a===198&&b===51)||(a===203&&b===0))return false;return true;}
 return h.includes('.');}
function mediaUrlCredentialFree(u){ // media_url_credential_gate: credential-bearing/signed URL or non-443 port never registers secret in externalUrls as playing
 if(u.port&&u.port!=='443')return false;
 const bad=new Set(['token','accesstoken','refreshtoken','idtoken','apikey','secret','password','passwd','pwd','auth','authorization','signature','sig','xamzsignature','xamzcredential','keypairid','policy','session','sessionid','cookie','credential','credentials','privatekey','clientsecret']);
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 for(const k of u.searchParams.keys())if(bad.has(norm(k)))return false;
 let raw='';try{raw=decodeURIComponent((u.search||'')+'&'+String(u.hash||'').replace(/^#/,'')).toLowerCase();}catch(e){return false;}
 return !/(?:^|[?&#;])(?:[a-z0-9_-]*(?:token|api[_-]?key|secret|password|passwd|authorization|signature|credential|private[_-]?key)[a-z0-9_-]*)\s*=/.test(raw);}
function mediaUrlPathHonest(u,rawUrl){if(/%2e|%5c|%00/i.test(rawUrl||''))return false; // media_url_path_gate: credential/traversal/executable path never registers as playing media
 let path='';try{path=decodeURIComponent(u.pathname||'');path=decodeURIComponent(path);}catch(e){return false;}
 const low=path.toLowerCase();
 if(/[\u0000-\u0020\u007f\\]/.test(path)||low.includes(';'))return false;
 const segs=low.split('/').filter(Boolean);
 const cred=new Set(['token','accesstoken','refreshtoken','apikey','secret','password','passwd','auth','authorization','signature','session','sessionid','credential','credentials','privatekey','clientsecret']);
 const norm=k=>String(k).replace(/[^a-z0-9]/g,'');
 const badExt=new Set(['exe','dll','so','dylib','sh','bat','cmd','ps1','msi','dmg','pkg','deb','rpm','apk','html','htm','xhtml','js','mjs','php','jsp','asp','aspx','svg','jar','com','scr']);
 for(let i=0;i<segs.length;i++){const seg=segs[i];
  if(seg==='.'||seg==='..')return false;
  const kv=seg.split('=');if(kv.length>1&&cred.has(norm(kv[0])))return false;
  if(cred.has(norm(seg))&&i<segs.length-1)return false;
  const dot=seg.lastIndexOf('.');if(dot>0&&badExt.has(seg.slice(dot+1)))return false;}
 return true;}
function mediaUrlQueryHonest(u){ // media_url_query_gate: redirect/proxy/scheme-bearing query or fragment never registers as playing media
 const redir=new Set(['url','uri','redirect','redirecturl','next','return','returnurl','callback','proxy','fetch','src','href','target','dest','destination','continue','goto','link','file','path','ref','referrer','forward','bounce','out','exit']);
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const pairs=[];for(const [k,v] of u.searchParams)pairs.push([k,v]);
 const hash=String(u.hash||'').replace(/^#/,'');
 if(hash.startsWith('/')||hash.includes('://'))return false;
 if(hash.includes('='))for(const part of hash.split(/[&;]/)){const i=part.indexOf('=');if(i>0)pairs.push([part.slice(0,i),part.slice(i+1)]);}
 for(let [k,v] of pairs){try{v=decodeURIComponent(String(v));v=decodeURIComponent(v);}catch(e){return false;}
  const low=v.toLowerCase().trim();
  if(/[\u0000-\u0020\u007f\\]/.test(v))return false;
  if(low.includes('://')||low.startsWith('//')||/^(?:javascript|data|file|blob|vbscript):/.test(low))return false;
  if(redir.has(norm(k))&&(low.includes('/')||low.includes('.')||low.startsWith('..')))return false;}
 return true;}
function mediaKindExtHonest(u,kind){ // media_kind_ext_gate: container extension must match selected media kind, image/pdf/archive/other-kind file never registers as playing
 const exts={music:['mp3','wav','ogg','oga','m4a','aac','flac','opus','weba'],voice:['mp3','wav','ogg','oga','m4a','aac','flac','opus','weba'],video:['mp4','webm','mov','m4v','mkv','ogv'],map:['png','jpg','jpeg','webp','gif','avif']};
 const allowed=exts[kind];if(!allowed)return false;
 let path='';try{path=decodeURIComponent(u.pathname||'');}catch(e){return false;}
 const seg=path.toLowerCase().split('/').filter(Boolean).pop()||'';
 const dot=seg.lastIndexOf('.');if(dot<=0)return true;
 return allowed.includes(seg.slice(dot+1));}
function mediaHostIdentityHonest(u,rawUrl){ // media_host_identity_gate: punycode/homograph host never registers as a named external media source
 const authority=String(rawUrl||'').replace(/^https:\/\//i,'').split(/[\/?#]/)[0];
 if(/[^\x21-\x7e]/.test(authority))return false;
 const h=String(u.hostname||'').toLowerCase();
 if(!h||/[^a-z0-9.\-]/.test(h))return false;
 return !h.split('.').some(label=>label.startsWith('xn--')||label.startsWith('-')||label.endsWith('-')||label.includes('--'));}
function mediaClaimHonest(m,kind){ // media_claim_gate: declared error/unavailable/wrong-type media never registers as playing
 const exts={music:['mp3','wav','ogg','oga','m4a','aac','flac','opus','weba'],voice:['mp3','wav','ogg','oga','m4a','aac','flac','opus','weba'],video:['mp4','webm','mov','m4v','mkv','ogv'],map:['png','jpg','jpeg','webp','gif','avif']};
 const mimePrefix={music:'audio/',voice:'audio/',video:'video/',map:'image/'};
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badStatus=new Set(['error','failed','failure','unavailable','offline','down','broken','invalid','rejected','denied','blocked','expired','deleted','missing','notfound','pending','loading','buffering']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['status','state','health','availability'].includes(nk)&&typeof v==='string'&&badStatus.has(norm(v)))return false;
   if(['available','playable','ready','online','accessible','valid'].includes(nk)&&v===false)return false;
   if(['error','errors','failure','unavailable','offline','broken'].includes(nk)&&v)return false;
   if(['contenttype','mime','mimetype'].includes(nk)){if(typeof v!=='string'||!v.toLowerCase().startsWith(mimePrefix[kind]||''))return false;}
   if(['format','container','extension','ext'].includes(nk)){if(typeof v!=='string'||!(exts[kind]||[]).includes(v.toLowerCase().replace(/^\./,'')))return false;}}}
 return true;}
function mediaRightsHonest(m){ // media_rights_gate: expired/unlicensed/DRM/region-or-age-restricted media never registers as playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badRight=new Set(['expired','revoked','denied','blocked','unlicensed','nolicense','norights','restricted','forbidden','suspended','terminated']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','rights','license','licence'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['expiresat','expiry','expiration','validuntil','validto','licenseexpiresat'].includes(nk)){if(typeof v!=='string'||!Number.isFinite(Date.parse(v))||Date.parse(v)<=Date.now())return false;}
   if(['ttlseconds','ttl','remainingseconds','validforseconds'].includes(nk)){if(typeof v!=='number'||!Number.isFinite(v)||v<=0)return false;}
   if(['licensestatus','licencestatus','rightsstatus','rightstatus','license','licence','rights','permission','entitlement'].includes(nk)&&typeof v==='string'&&badRight.has(norm(v)))return false;
   if(['drm','drmprotected','protected','copyprotected','regionrestricted','georestricted','regionblocked','geoblocked','agerestricted','agegated'].includes(nk)&&v===true)return false;
   if(['regionallowed','geoallowed','licensed','entitled','rightsgranted'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaMeasureHonest(m){ // media_measure_gate: declared empty/impossible media measure never registers as playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const positive=new Set(['durationseconds','duration','durationms','sizebytes','filesize','contentlength','bytes','bitrate','bitratekbps','width','height','samplerate','channels','framerate','fps']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','measure','measures'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;let dur=null,pos=null;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(positive.has(nk)&&(typeof v!=='number'||!Number.isFinite(v)||v<=0))return false;
   if(nk==='durationseconds'||nk==='duration')dur=v;
   if(['positionseconds','currenttime','position','elapsedseconds'].includes(nk)){if(typeof v!=='number'||!Number.isFinite(v)||v<0)return false;pos=v;}
   if(['progresspercent','percentcomplete','progresspct'].includes(nk)&&(typeof v!=='number'||!Number.isFinite(v)||v<0||v>=100))return false;}
  if(dur!==null&&pos!==null&&pos>dur)return false;}
 return true;}
function mediaPlaybackHonest(m){ // media_playback_gate: declared ended/paused/stopped/not-playing media never registers as playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badState=new Set(['ended','finished','complete','completed','paused','stopped','halted','closed','cancelled','canceled','terminated','notplaying','idle']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','playback','player'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['status','state','playbackstate','playerstate','playbackstatus','streamstate'].includes(nk)&&typeof v==='string'&&badState.has(norm(v)))return false;
   if(['ended','finished','completed','complete','paused','ispaused','stopped','halted','liveended','streamended','broadcastended'].includes(nk)&&v===true)return false;
   if(['playing','isplaying','active','isactive','live','islive'].includes(nk)&&v===false&&nk!=='live'&&nk!=='islive')return false;
   if(['endedat','finishedat','completedat','stoppedat'].includes(nk)){if(typeof v!=='string'||!Number.isFinite(Date.parse(v))||Date.parse(v)<=Date.now())return false;}
   if(['startedat','startsat','scheduledat','beginat'].includes(nk)){if(typeof v!=='string'||!Number.isFinite(Date.parse(v))||Date.parse(v)>Date.now()+5*60*1000)return false;}}}
 return true;}
function mediaProvenanceHonest(m){ // media_provenance_gate: declared demo/mock/sample/test/preview/placeholder/synthetic media never registers as real playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['demo','mock','sample','test','testing','sandbox','staging','preview','trailer','placeholder','synthetic','fake','dummy','example','seed','fixture']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','provenance','origin'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['status','state','mode','environment','env','sourcetype','origin','provenance','mediatype','contentkind'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['isdemo','demo','ismock','mock','issample','sample','istest','testmode','ispreview','preview','istrailer','trailer','placeholder','isplaceholder','synthetic','issynthetic','fake','isfake','dummy','seeded'].includes(nk)&&v===true)return false;
   if(['isreal','real','isproduction','production','islive'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaSafetyHonest(m){ // media_safety_gate: declared flagged/quarantined/malware/unsafe/nsfw media never registers as playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['flagged','quarantined','infected','malware','malicious','unsafe','rejected','nsfw','explicit','adult','adultonly','virus','trojan','phishing','spam','abuse','harmful']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','safety','moderation','scan'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['status','state','moderationstatus','safetystatus','scanstatus','scanverdict','verdict','rating','contentrating','safetyrating'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['flagged','isflagged','quarantined','isquarantined','malware','hasmalware','infected','isinfected','malicious','unsafe','isunsafe','nsfw','isnsfw','explicit','isexplicit','adultonly','moderationflagged','scanfailed','virusdetected','phishing','spam'].includes(nk)&&v===true)return false;
   if(['safe','issafe','scanclean','clean','moderationapproved','safetypassed','scanpassed'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaAccessHonest(m){ // media_access_gate: declared login/paywall/subscription/members-only media never registers as playing without access
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['premium','members','membersonly','paid','paywalled','subscription','subscriber','private','unlisted','restricted','loginrequired','authrequired','ticketed','rental','purchase']);
 const badSub=new Set(['expired','cancelled','canceled','inactive','trialexpired','suspended','terminated','unpaid','pastdue']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','access','entitlement'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['accesslevel','accesstype','visibility','access','tierrequired','requiredtier'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['subscriptionstatus','membershipstatus','accountstatus'].includes(nk)&&typeof v==='string'&&badSub.has(norm(v)))return false;
   if(['requireslogin','loginrequired','requiresauth','authrequired','requiresaccount','accountrequired','paywalled','paywall','subscriptionrequired','requiresubscription','membersonly','memberonly','premiumonly','premium','paidonly','purchaserequired','requirespurchase','rentalrequired','ticketrequired','requiresmembership','membershiprequired'].includes(nk)&&v===true)return false;
   if(['public','ispublic','freeaccess','openaccess','accessiblewithoutlogin'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaIntegrityHonest(m){ // media_integrity_gate: declared corrupt/truncated/incomplete/checksum-failed media never registers as playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['corrupt','corrupted','truncated','incomplete','partial','damaged','brokenfile','checksumfailed','checksummismatch','integrityfailed','hashmismatch','unverified','failed','error']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','integrity','file','download'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['integritystatus','checksumstatus','hashstatus','downloadstatus','filestatus','completeness','integrity','checksum','verificationstatus'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['corrupt','iscorrupt','corrupted','truncated','istruncated','incomplete','isincomplete','partial','ispartial','damaged','checksumfailed','checksummismatch','hashmismatch','integrityfailed','downloadincomplete','filecorrupt'].includes(nk)&&v===true)return false;
   if(['complete','iscomplete','integrityverified','checksumverified','hashverified','verified','downloadcomplete'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaCodecHonest(m){ // media_codec_gate: declared unsupported-codec/transcoding/decode-failed/plugin-required media never registers as playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['unsupported','incompatible','unknown','unrecognized','unrecognised','pending','processing','transcoding','queued','failed','failure','error','undecodable','notsupported','pluginrequired','flashrequired']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','codec','encoding','transcode'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['codecstatus','encodingstatus','transcodestatus','decodestatus','compatibility','compatstatus','codec','encoding'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['unsupportedcodec','codecincompatible','incompatible','undecodable','decodefailed','decodeerror','transcodepending','transcoding','requiresplugin','pluginrequired','requiresflash','flashrequired','requirescodec','codecmissing'].includes(nk)&&v===true)return false;
   if(['browserplayable','playableinbrowser','codecsupported','supported','compatible','decodable'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaDeliveryHonest(m){ // media_delivery_gate: declared http-error/origin-down/cdn-unreachable/buffering/stalled media never registers as playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['down','offline','unreachable','origindown','cdnunreachable','failed','failure','error','timeout','timedout','buffering','stalled','stalling','unavailable','notfound','forbidden','servererror','gatewayerror','networkerror','fetchfailed','connectionfailed','disconnected']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','delivery','network','cdn','origin','fetch','stream'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['httpstatus','statuscode','responsecode','httpcode','fetchstatuscode'].includes(nk)){if(typeof v!=='number'||!Number.isFinite(v)||v<200||v>=300)return false;}
   if(['deliverystatus','cdnstatus','originstatus','fetchstatus','networkstatus','streamstatus','connectionstatus','transportstatus'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['buffering','isbuffering','stalled','isstalling','stalling','origindown','cdnunreachable','networkoffline','fetchfailed','connectionfailed','disconnected','timedout','timeout'].includes(nk)&&v===true)return false;
   if(['reachable','originreachable','cdnreachable','networkonline','connected','deliverable','streamable'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaReleaseHonest(m){ // media_release_gate: declared embargoed/not-yet-released/withdrawn/takedown media never registers as playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['embargoed','unreleased','notreleased','notyetreleased','scheduled','upcoming','premiere','premierescheduled','withdrawn','takedown','takendown','removed','copyrightclaim','dmca','held','onhold','delayed','postponed']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','release','publication','distribution'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['releasestatus','publicationstatus','distributionstatus','premierestatus','availabilitystatus','release'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['embargoed','isembargoed','notyetreleased','unreleased','isunreleased','withdrawn','iswithdrawn','takedown','takendown','removedbyowner','copyrightclaim','dmcatakedown','onhold','heldforrelease','releaseheld'].includes(nk)&&v===true)return false;
   if(['released','isreleased','published','ispublished','availabletostream'].includes(nk)&&v===false)return false;
   if(['availablefrom','releaseat','releasedate','embargountil','publishafter','availableat','premiereat'].includes(nk)){if(typeof v!=='string'||!Number.isFinite(Date.parse(v))||Date.parse(v)>Date.now()+5*60*1000)return false;}}}
 return true;}
function mediaLiveHonest(m){ // media_live_gate: declared live-ended/off-air/replay-only media never registers as playing live
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['ended','finished','offline','offair','notlive','replay','replayonly','vod','recorded','completed','closed','stopped']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','live','stream','broadcast'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['livestatus','streamstatus','broadcaststatus','onairstatus'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['liveended','streamended','broadcastended','livefinished','streamfinished','replayonly','isreplay','offair','liveover','streamover'].includes(nk)&&v===true)return false;
   if(['islive','live','onair','isonair','broadcasting','streaminglive'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaInteractionHonest(m){ // media_interaction_gate: declared autoplay-blocked/user-gesture-required media never registers as playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['blocked','prevented','required','awaitinginteraction','pendinginteraction','awaitinggesture','pendinggesture','notallowed','denied','manualonly']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','interaction','autoplay','policy','playbackpolicy'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['autoplaystatus','interactionstatus','gesturestatus','playbackpolicystatus'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['autoplayblocked','autoplayprevented','usergesturerequired','userinteractionrequired','interactionrequired','clicktoplay','taptoplay','pressplayrequired','requiresinteraction','requiresusergesture','manualplayrequired','playbackblockedbypolicy'].includes(nk)&&v===true)return false;
   if(['canautoplay','autoplayallowed','interactionsatisfied','usergesturereceived'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaOutputHonest(m){ // media_output_gate: declared muted/zero-volume/output-unavailable/hidden media never registers as playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['muted','silent','unavailable','disconnected','hidden','off','disabled','nooutput','outputunavailable','speakerunavailable','background']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','output','audio','device','display','visibility'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['audiooutputstatus','outputstatus','devicestatus','speakerstatus','displaystatus','visibilitystate','audiostatus'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['muted','ismuted','audiomuted','outputmuted','silent','issilent','documenthidden','pagehidden','displayoff','screenoff','outputdisconnected','speakerunavailable','noaudiooutput'].includes(nk)&&v===true)return false;
   if(['volume','volumelevel','audiovolume','outputvolume'].includes(nk)){if(typeof v!=='number'||!Number.isFinite(v)||v<=0)return false;}
   if(['audible','isaudible','outputavailable','audiooutputavailable','visible','isvisible','displayon','screenon'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaAdHonest(m){ // media_ad_gate: declared ad/preroll/commercial-break playing never registers as content playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['ad','ads','advertisement','advertising','commercial','preroll','midroll','postroll','adbreak','sponsored']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','ad','ads','advertising','segment','break'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['playbacktype','contenttype','segmenttype','mediasegment','adtype'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['adstatus','advertisingstatus','adbreakstatus'].includes(nk)&&typeof v==='string'&&['playing','active','inprogress','showing','running'].includes(norm(v)))return false;
   if(['adplaying','isad','adbreak','inadbreak','prerollplaying','preroll','midroll','postroll','commercialbreak','showingad','sponsoredcontent'].includes(nk)&&v===true)return false;
   if(['contentplaying','iscontentplaying','maincontentplaying'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaRateHonest(m){ // media_rate_gate: declared zero-rate/frozen-frame/not-advancing media never registers as playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['frozen','stalled','stuck','halted','notadvancing','noadvance','static','still']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','rate','frame','playback','progress'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['framestatus','playbackratestatus','ratestatus','progressstatus','advancestatus'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['framefrozen','frozenframe','videofrozen','playbackfrozen','isfrozen','frozen','framestuck','notadvancing'].includes(nk)&&v===true)return false;
   if(['playbackrate','playbackspeed','rate','speed','playspeed'].includes(nk)){if(typeof v!=='number'||!Number.isFinite(v)||v<=0)return false;}
   if(['framesadvancing','frameadvancing','isadvancing','progressadvancing','playingforward'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaSessionHonest(m){ // media_session_gate: declared session-expired/concurrent-limit/device-limit media never registers as playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['expired','invalid','revoked','exceeded','limitexceeded','limitreached','toomanystreams','toomanydevices','concurrentlimitexceeded','devicelimitexceeded','sessionexpired','kicked','displaced','anotherdevice']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','session','concurrency','device','streamSession'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['sessionstatus','streamsessionstatus','concurrencystatus','devicestatus','streamlimitstatus'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['sessionexpired','streamsessionexpired','sessioninvalid','sessionrevoked','concurrentlimitexceeded','concurrencylimitexceeded','devicelimitexceeded','devicelimitreached','toomanystreams','toomanydevices','anotherdeviceplaying','playingonanotherdevice','sessionkicked','streamdisplaced'].includes(nk)&&v===true)return false;
   if(['sessionvalid','streamsessionvalid','sessionactive','concurrentstreamallowed','deviceallowed'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaPreviewHonest(m){ // media_preview_gate: declared thumbnail/poster/preview/storyboard-only media never registers as playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['thumbnail','poster','preview','storyboard','sprite','cover','artwork','thumbnailonly','posteronly','previewonly','storyboardonly']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','preview','rendition','presentation','asset'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['renditiontype','assettype','presentationtype','presentationstatus','renderstatus','displaystatus','mediapresentation'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['thumbnailonly','posteronly','previewonly','storyboardonly','spriteonly','coveronly','artworkonly','isthumbnail','isposter','ispreview','thumbnail','poster'].includes(nk)&&v===true)return false;
   if(['fullmediaavailable','fullcontentavailable','fullavailable','completeavailable'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaTrackHonest(m){ // media_track_gate: declared missing-audio/video-track media never registers as playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['missing','unavailable','absent','none','noaudio','novideo','notrack','trackmissing','audiomissing','videomissing']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','track','tracks','audio','video','stream'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['trackstatus','audiotrackstatus','videotrackstatus','audiostatus','videostatus','streamtrackstatus'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['audiotrackmissing','videotrackmissing','noaudiotrack','novideotrack','audiotrackunavailable','videotrackunavailable','trackmissing','missingtrack','audioabsent','videoabsent','silenttrack','blankvideo'].includes(nk)&&v===true)return false;
   if(['hasaudio','hasvideo','audiopresent','videopresent','audiotrackpresent','videotrackpresent'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaLockHonest(m){ // media_lock_gate: declared locked/pin-required/parental-locked media never registers as playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['locked','pinrequired','pinlocked','parentallocked','parentallock','lockengaged','requirespin','pinpending','required']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','lock','pin','parental','controls','restriction'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['lockstatus','pinstatus','parentalstatus','parentalcontrolstatus','medialockstatus'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['locked','islocked','medialocked','contentlocked','pinrequired','pinlocked','requirespin','parentallock','parentalcontrollocked','parentallocked','lockengaged'].includes(nk)&&v===true)return false;
   if(['unlocked','isunlocked','lockcleared','pinverified','parentalapproved'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaStreamHonest(m){ // media_stream_gate: declared download-only/offline-only/not-streamable media never registers as playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['download','downloadonly','offline','offlineonly','notstreamable','nostream','streamunavailable','unavailable','disabled','downloadrequired']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','stream','streaming','delivery','playback','mode'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['playbackmode','deliverymode','streamstatus','streamingstatus','mediadeliverymode','accessmode'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['downloadonly','offlineonly','downloadrequired','notstreamable','streamingdisabled','streamdisabled','requiresdownload','offlineplaybackonly'].includes(nk)&&v===true)return false;
   if(['streamable','isstreamable','streamingavailable','streamavailable','canstream','streamingenabled'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaDeviceHonest(m){ // media_device_gate: declared app-only/external-player/device-incompatible media never registers as playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['unsupported','incompatible','notsupported','app','apponly','externalapp','externalplayer','cast','castonly','mobileonly','desktoponly','tvonly','requiresapp','apprequired']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','device','platform','player','target','compatibility'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['platformstatus','devicestatus','compatstatus','compatibilitystatus','playbacktarget','playtarget','targetdevice','requireddevice'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['apponly','requiresapp','apprequired','externalplayerrequired','requiresexternalplayer','castonly','requirescast','mobileonly','desktoponly','tvonly','deviceincompatible','platformunsupported','browserunsupported'].includes(nk)&&v===true)return false;
   if(['devicecompatible','platformsupported','browsersupported','supportedondevice','playablehere','inbrowserplayable'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaNetworkHonest(m){ // media_network_gate: declared wifi-only/metered-blocked/offline media never registers as playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['offline','nonetwork','disconnected','wifionly','requireswifi','wifirequired','meteredblocked','datasaverblocked','networkblocked','connectionrequired','unmeteredonly']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','network','connection','connectivity','data'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['networkstatus','connectionstatus','connectivitystatus','networkrequirement','connectionrequirement','networkmode'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['wifionly','requireswifi','wifirequired','meteredblocked','blockedonmetered','datasaverblocked','networkblocked','connectionrequired','requiresconnection','unmeteredonly','offlineblocked'].includes(nk)&&v===true)return false;
   if(['online','isonline','networkavailable','connectionavailable','connected','isconnected'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaMaintenanceHonest(m){ // media_maintenance_gate: declared maintenance/service-down media never registers as playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['maintenance','undermaintenance','plannedmaintenance','scheduledmaintenance','maintenancemode','servicemaintenance','downformaintenance','maintenancedowntime']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','maintenance','service','ops','operations'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['maintenancestatus','maintenancewindow'].includes(nk)&&typeof v==='string'&&['active','inprogress','ongoing','maintenance','undermaintenance'].includes(norm(v)))return false;
   if(['servicestatus','servicestate','operationstatus','opsstatus'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['maintenance','maintenancemode','undermaintenance','inmaintenance','plannedmaintenance','scheduledmaintenance','servicemaintenance','downformaintenance','maintenanceactive','maintenancewindowactive'].includes(nk)&&v===true)return false;
   if(['serviceup','serviceavailable','operational','isoperational','outofmaintenance'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaCapacityHonest(m){ // media_capacity_gate: declared server-full/queued/quota-exceeded/rate-limited media never registers as playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['full','atcapacity','capacityfull','serverfull','queued','waiting','inqueue','queuefull','exceeded','exhausted','ratelimited','throttled','toomanyrequests','overquota','noquota','noslots','slotfull']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','capacity','queue','quota','admission','limit','limits'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['capacitystatus','queuestatus','quotastatus','admissionstatus','limitstatus','serverstatus'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['serverfull','atcapacity','capacityfull','queuefull','queuerequired','waitinginqueue','inqueue','queued','quotaexceeded','quotaexhausted','overquota','ratelimited','throttled','toomanyrequests','noslotsavailable','slotsfull'].includes(nk)&&v===true)return false;
   if(['capacityavailable','slotsavailable','admissionopen','quotaavailable','hascapacity'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaFormHonest(m){ // media_form_gate: declared audio-only/text-only/transcript-only/subtitle-only single-form media never registers as full playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['audioonly','videoonly','textonly','transcriptonly','subtitleonly','captionsonly','lyricsonly','imageonly','staticimageonly','slideshowonly','audio','text','transcript','subtitles','captions','lyrics','slideshow']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','form','format','presentation','rendition','variant'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['mediaform','formstatus','formtype','presentationform','renditionform','variantform'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['audioonly','videoonly','textonly','transcriptonly','subtitleonly','captionsonly','lyricsonly','imageonly','staticimageonly','slideshowonly','singleformonly','partialform'].includes(nk)&&v===true)return false;
   if(['fullformavailable','fullmediaform','completeform','hasfullform'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaLanguageHonest(m){ // media_language_gate: declared language-unsupported/no-dub/no-translation media never registers as playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['unsupported','notsupported','unavailable','missing','absent','none','nodub','notranslation','languagemismatch','originallanguageonly','untranslated']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','language','locale','dub','translation','audio'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['languagestatus','audiolanguagestatus','dubstatus','translationstatus','localestatus'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['languageunsupported','audiolanguageunsupported','dubmissing','dubunavailable','nodub','translationmissing','translationunavailable','notranslation','languagemismatch','originallanguageonly','untranslated','languagenotsupported'].includes(nk)&&v===true)return false;
   if(['languagesupported','dubavailable','translationavailable','hasdub','hastranslation'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaConsentHonest(m){ // media_consent_gate: declared consent-required/terms-not-accepted/age-verification-pending media never registers as playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['pending','missing','required','notaccepted','notgranted','denied','refused','failed','unverified','notverified','awaitingconsent','awaitingverification','consentrequired','verificationrequired']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','consent','terms','verification','age','identity','gate'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['consentstatus','termsstatus','ageverificationstatus','verificationstatus','identityverificationstatus','agegatestatus'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['consentrequired','consentmissing','consentpending','termsnotaccepted','termsacceptancerequired','ageverificationrequired','ageverificationpending','ageverificationfailed','agegaterequired','identityverificationrequired','verificationrequired','consentnotgranted'].includes(nk)&&v===true)return false;
   if(['consentgranted','ageverified','termsaccepted','identityverified','verificationpassed'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaAccountHonest(m){ // media_account_gate: declared account-suspended/banned/login-required media never registers as playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['suspended','banned','disabled','deactivated','locked','terminated','deleted','closed','inactive','unauthenticated','loginrequired','signinrequired','authenticationrequired']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','account','user','auth','authentication','login','session'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['accountstatus','userstatus','authstatus','authenticationstatus','loginstatus'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['accountsuspended','accountbanned','accountdisabled','accountdeactivated','accountlocked','accountterminated','userbanned','usersuspended','userdisabled','loginrequired','signinrequired','authenticationrequired','authrequired'].includes(nk)&&v===true)return false;
   if(['accountactive','authenticated','loggedin','signedin'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaBillingHonest(m){ // media_billing_gate: declared payment-failed/card-declined/billing-hold media never registers as playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['failed','declined','rejected','hold','onhold','suspended','pastdue','unpaid','insufficientfunds','insufficientbalance','paymentrequired','checkoutrequired','actionrequired','retryrequired']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','billing','payment','checkout','invoice','balance'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['billingstatus','paymentstatus','checkoutstatus','invoicestatus','balancestatus'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['paymentfailed','paymentdeclined','carddeclined','billinghold','billingsuspended','billingfailed','insufficientfunds','insufficientbalance','paymentrequired','checkoutrequired','paymentactionrequired','billingactionrequired'].includes(nk)&&v===true)return false;
   if(['paid','paymentcompleted','billingcurrent','paymentcurrent','balancesufficient'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaReviewHonest(m){ // media_review_gate: declared under-review/pending-approval/manual-review media never registers as playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['underreview','pending','pendingreview','pendingapproval','awaitingreview','awaitingapproval','manualreview','inreview','reviewrequired','approvalrequired','notapproved','unapproved','appealpending','underappeal','heldforreview']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','review','approval','moderation','appeal','compliance'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['reviewstatus','approvalstatus','moderationreviewstatus','appealstatus','compliancereviewstatus'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['underreview','pendingreview','pendingapproval','awaitingreview','awaitingapproval','manualreviewrequired','reviewrequired','approvalrequired','notapproved','unapproved','appealpending','heldforreview','inreview'].includes(nk)&&v===true)return false;
   if(['approved','reviewapproved','reviewpassed','approvalgranted'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaQualityHonest(m){ // media_quality_gate: declared low/degraded/reduced-quality media never registers as full playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['degraded','low','lowquality','reduced','reducedquality','limited','sd','sdonly','lowbitrate','downgraded','qualityreduced','qualitydegraded']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','quality','rendition','playback','stream'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['qualitystatus','playbackqualitystatus','renditionqualitystatus','quality','playbackquality','renditionquality'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['lowquality','degradedquality','qualitydegraded','qualityreduced','reducedquality','bitratereduced','lowbitrate','resolutionreduced','sdonly','qualitylimited','degradedplayback','qualitydowngraded','downgradedquality'].includes(nk)&&v===true)return false;
   if(['fullqualityavailable','fullquality','originalqualityavailable'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaLatencyHonest(m){ // media_latency_gate: declared high-latency/delayed/out-of-sync media never registers as playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['high','excessive','exceeded','delayed','outofsync','desync','desynced','syncfailed','failed','lipsyncfailed']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','latency','sync','timing','playback','stream'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['latencystatus','syncstatus','playbacklatencystatus','avsyncstatus','lipsyncstatus'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['highlatency','latencyexceeded','excessivelatency','playbackdelayed','delayedplayback','outofsync','syncfailed','audiovideodesync','avdesync','lipsyncfailed','desynced'].includes(nk)&&v===true)return false;
   if(['latencyok','insync','avinsync','synchronized'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaInterruptionHonest(m){ // media_interruption_gate: declared interrupted/call/audio-focus-lost media never registers as playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['interrupted','interruption','call','phonecall','alarm','notification','system','focuslost','audiofocuslost','pending']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','interruption','focus','audiofocus','playback','session'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['interruptionstatus','playbackinterruptionstatus','audiofocusstatus','focusstatus'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['interrupted','playbackinterrupted','callinterruption','interruptedbycall','audiofocuslost','focuslost','alarminterruption','notificationinterruption','systeminterruption','interruptionpending','interruptionactive'].includes(nk)&&v===true)return false;
   if(['uninterrupted','playbackuninterrupted','audiofocusheld'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaCastHonest(m){ // media_cast_gate: declared cast/airplay/mirroring-failed or receiver-gone media never registers as playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['failed','failure','disconnected','unavailable','ended','noreceiver','receiverunavailable','castfailed','airplayfailed']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','cast','casting','airplay','mirroring','receiver','display'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['caststatus','castingstatus','airplaystatus','mirroringstatus','receiverstatus','screencaststatus'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['castfailed','castingfailed','castdisconnected','castunavailable','airplayfailed','airplaydisconnected','airplayunavailable','mirroringfailed','screenmirroringfailed','screencastfailed','receiverunavailable','receiverdisconnected','castsessionended','externaldisplaydisconnected'].includes(nk)&&v===true)return false;
   if(['castconnected','receiveravailable','externaldisplayconnected'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaPowerHonest(m){ // media_power_gate: declared low-battery/power-saving/thermal-throttling media never registers as playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['low','lowbattery','critical','batterycritical','powersaving','lowpower','throttled','thermalThrottled'.toLowerCase(),'overheating','overheated']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','power','battery','thermal','device'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['powerstatus','batterystatus','thermalstatus'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['batterylow','batterycritical','lowbattery','lowpowermode','powersavingmode','batterysaveron','thermalthrottling','deviceoverheating','overheating','thermalshutdownpending'].includes(nk)&&v===true)return false;
   if(['batteryok','powerok','thermalok'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaStorageHonest(m){ // media_storage_gate: declared storage-full/disk-full/cache-full media never registers as playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['full','exhausted','nospace','storagefull','diskfull','cachefull','unavailable','quotaexceeded']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','storage','disk','cache','device'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['storagestatus','diskstatus','cachestatus'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['storagefull','diskfull','cachefull','nostoragespace','storageexhausted','insufficientstorage','storagequotaexceeded','cacheevicted','downloadstorageunavailable','storageunavailable'].includes(nk)&&v===true)return false;
   if(['storageavailable','diskok','cacheok','storageok'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaUpdateHonest(m){ // media_update_gate: declared update-required/force-upgrade/outdated-version media never registers as playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['required','unsupported','outdated','updaterequired','upgraderequired','forceupgrade','mandatoryupdate','clienttooold']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','update','version','app','client'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['updatestatus','versionstatus','appstatus','clientstatus'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['updaterequired','upgraderequired','forceupgrade','appoutdated','versionunsupported','unsupportedversion','minimumversionnotmet','clienttooold','updatepending','mandatoryupdate'].includes(nk)&&v===true)return false;
   if(['versionsupported','appuptodate','clientuptodate','versionsupportedok'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaLegalHonest(m){ // media_legal_gate: declared court-ordered/injunction/legal-hold/prohibited media never registers as playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['injunction','seized','prohibited','illegal','unlawful','banned','legalhold','courtorderedremoval','compliancehold','regulatoryban']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','legal','court','compliance','regulatory','distribution'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['legalstatus','courtstatus','compliancestatus','regulatorystatus','distributionstatus'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['courtorderedremoval','injunctionactive','legalhold','courtseizure','seizedbycourt','regulatoryban','prohibitedcontent','illegalcontent','unlawfuldistribution','compliancehold'].includes(nk)&&v===true)return false;
   if(['legallycleared','distributionlawful','legalok','compliant'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaWindowHonest(m){ // media_window_gate: declared rental/viewing-window-expired-or-closed media never registers as playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['expired','closed','ended','windowexpired','windowclosed','rentalexpired','viewingclosed']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','window','rental','viewing','access','entitlement'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['windowstatus','rentalstatus','viewingstatus','accesswindowstatus','entitlementstatus'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['rentalexpired','viewingwindowexpired','viewingwindowclosed','watchwindowexpired','playbackwindowclosed','accesswindowexpired','rentalwindowended','entitlementwindowclosed','windowexpired','viewingperiodended'].includes(nk)&&v===true)return false;
   if(['windowopen','rentalactive','viewingwindowopen','accesswindowopen'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaPlayLimitHonest(m){ // media_playlimit_gate: declared play/view-limit-reached or quota-exhausted media never registers as playing
 const norm=k=>String(k).toLowerCase().replace(/[^a-z0-9]/g,'');
 const badKind=new Set(['exceeded','reached','exhausted','limitexceeded','limitreached','quotaexhausted','noplaysremaining']);
 const objs=[m];if(m&&typeof m==='object')for(const k of ['detail','meta','metadata','claim','claims','playlimit','viewlimit','quota','limits','usage'])if(m[k]&&typeof m[k]==='object'&&!Array.isArray(m[k]))objs.push(m[k]);
 for(const o of objs){if(!o||typeof o!=='object')continue;
  for(const [k,v] of Object.entries(o)){const nk=norm(k);
   if(['playlimitstatus','viewlimitstatus','quotastatus','watchlimitstatus','playquotastatus'].includes(nk)&&typeof v==='string'&&badKind.has(norm(v)))return false;
   if(['playlimitexceeded','viewlimitreached','maxviewsreached','watchlimitexceeded','playquotaexhausted','viewquotaexhausted','maxplaysexceeded','playsexhausted','viewsexhausted','noplaysremaining'].includes(nk)&&v===true)return false;
   if(['withinplaylimit','playallowed','withinviewlimit','quotaavailable'].includes(nk)&&v===false)return false;}}
 return true;}
function mediaFreshnessHonest(at){ // media_freshness_gate: stale media evidence never registers as playing now
 if(!evidenceTimeGate(at))return false;
 const age=Date.now()-Date.parse(String(at).trim());
 return age>=-5*60*1000&&age<=15*60*1000;}
function toggleMediaPlay(media){if(state.media.playing){state.media.playing=false;
  return {kind:state.media.kind,playing:false,previewOnly:true,status:'paused',source:state.media.source,observed_at:state.media.observedAt};}
 const m=(media&&typeof media==='object')?media:null;
 const url=m&&typeof m.url==='string'?m.url.trim():'';
 const src=cleanPersonText(m&&m.source,200)||''; // evidence_source_variant_gate
 const at=m&&typeof m.observed_at==='string'?m.observed_at.trim():'';
 let clean=false;try{const u=new URL(url);clean=u.protocol==='https:'&&mediaHostPublic(u.hostname)&&mediaHostIdentityHonest(u,url)&&mediaUrlCredentialFree(u)&&mediaUrlPathHonest(u,url)&&mediaUrlQueryHonest(u)&&mediaKindExtHonest(u,state.media.kind)&&mediaClaimHonest(m,state.media.kind)&&mediaRightsHonest(m)&&mediaMeasureHonest(m)&&mediaPlaybackHonest(m)&&mediaProvenanceHonest(m)&&mediaSafetyHonest(m)&&mediaAccessHonest(m)&&mediaIntegrityHonest(m)&&mediaCodecHonest(m)&&mediaDeliveryHonest(m)&&mediaReleaseHonest(m)&&mediaLiveHonest(m)&&mediaInteractionHonest(m)&&mediaOutputHonest(m)&&mediaAdHonest(m)&&mediaRateHonest(m)&&mediaSessionHonest(m)&&mediaPreviewHonest(m)&&mediaTrackHonest(m)&&mediaLockHonest(m)&&mediaStreamHonest(m)&&mediaDeviceHonest(m)&&mediaNetworkHonest(m)&&mediaMaintenanceHonest(m)&&mediaCapacityHonest(m)&&mediaFormHonest(m)&&mediaLanguageHonest(m)&&mediaConsentHonest(m)&&mediaAccountHonest(m)&&mediaBillingHonest(m)&&mediaReviewHonest(m)&&mediaQualityHonest(m)&&mediaLatencyHonest(m)&&mediaInterruptionHonest(m)&&mediaCastHonest(m)&&mediaPowerHonest(m)&&mediaStorageHonest(m)&&mediaUpdateHonest(m)&&mediaLegalHonest(m)&&mediaWindowHonest(m)&&mediaPlayLimitHonest(m)&&!u.username&&!u.password&&!/[\u0000-\u0020\u007f\u00ad\u034f\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff\uff01-\uff5e]/.test(url);}catch(e){clean=false;} // media_url_variant_gate: zero-width/format/fullwidth dressing never forges a media URL as playing media_host_gate media_url_credential_gate media_url_path_gate media_url_query_gate media_kind_ext_gate media_host_identity_gate media_claim_gate media_rights_gate media_freshness_gate media_measure_gate media_playback_gate media_provenance_gate media_safety_gate media_access_gate media_integrity_gate media_codec_gate media_delivery_gate media_release_gate media_live_gate media_interaction_gate media_output_gate media_ad_gate media_rate_gate media_session_gate media_preview_gate media_track_gate media_lock_gate media_stream_gate media_device_gate media_network_gate media_maintenance_gate media_capacity_gate media_form_gate media_language_gate media_consent_gate media_account_gate media_billing_gate media_review_gate media_quality_gate media_latency_gate media_interruption_gate media_cast_gate media_power_gate media_storage_gate media_update_gate media_legal_gate media_window_gate media_playlimit_gate
 if(!clean||url.length>2000||!src||!mediaFreshnessHonest(at)||(m.kind&&m.kind!==state.media.kind)){
  state.media.playing=false;
  return {kind:state.media.kind,playing:false,previewOnly:true,status:'pending',error:'media_source_required',source:null,observed_at:null};}
 state.media.playing=true;state.media.sourceUrl=url;state.media.source=src;state.media.observedAt=at;
 state.media.externalUrls=[url];
 return {kind:state.media.kind,playing:true,previewOnly:true,status:'playing',source:src,observed_at:at};}
function validTimeEvidence(v){if(typeof v!=='string')return false;const t=v.trim();
 if(!t||t.length>40||!/^\d{4}-\d{2}-\d{2}([T ].*)?$/.test(t))return false;
 return validDayKey(t.slice(0,10))&&Number.isFinite(Date.parse(t));}
const EVIDENCE_FUTURE_SKEW_MS=5*60*1000;
function evidenceTimeGate(v){return validTimeEvidence(v)&&Date.parse(String(v).trim())<=Date.now()+EVIDENCE_FUTURE_SKEW_MS;}
function boardNowMs(v){ // board_time_type_gate: board clock only real ISO string, no array/object coercion forging due/fresh
 if(v===undefined||v===null||v==='')return Date.now();
 return validTimeEvidence(v)?Date.parse(v.trim()):NaN;}
function addReminder(text,at){const t=cleanPersonText(text,120);if(!t)return null; // reminder_notify_gate: real strings only, no coercion/control/silent-truncate, never handed out live
 if(at!==undefined&&at!==null&&at!==''&&!validTimeEvidence(at))return null;
 state.reminderNextId=state.reminderNextId||state.reminders.reduce((a,r)=>Math.max(a,r.id||0),0)+1;
 const r={id:state.reminderNextId++,text:t,at:at?String(at).trim():null,read:false};
 state.reminders.push(r);if(state.reminders.length>200)state.reminders.splice(0,state.reminders.length-200);return Object.assign({},r);}
function dueReminders(nowIso){const now=boardNowMs(nowIso);
 return state.reminders.filter(r=>{if(r.read)return false;if(!r.at)return true;
  if(!validTimeEvidence(r.at)||!Number.isFinite(now))return false;return Date.parse(r.at)<=now;}).map(r=>Object.assign({},r));}
function markReminderRead(id){const r=state.reminders.find(x=>x.id===id);if(!r)return false;r.read=true;return true;}
function matrixDailyReminder(day){const d=typeof day==='string'?day.trim():'';if(!validDayKey(d))return null;
 if(state.lastMatrixReminderDay===d)return null;state.lastMatrixReminderDay=d;persist();
 return addReminder(cockpitT('reminder'),d);}
function generalSettings(){return {lang:state.lang,skin:Object.assign({},state.skin),
 mode:state.mode,owner:state.owner,entry:'general-settings'};}
function setGeneral(patch){if(!patch||typeof patch!=='object'||Array.isArray(patch))return generalSettings();
 if(COCKPIT_LANGS.includes(patch.lang))applyLang(patch.lang);
 if(patch.skin&&typeof patch.skin==='object'&&!Array.isArray(patch.skin))applySkin(patch.skin);
 if(patch.mode==='meeting'||patch.mode==='development')setMode(patch.mode);
 if(patch.owner)setOwnerName(patch.owner);
 return generalSettings();}
function marketPanel(config){const raw=config===undefined?(typeof globalThis!=='undefined'?globalThis.MARKET_CONFIG:null):config;
 const c=(raw&&typeof raw==='object'&&!Array.isArray(raw))?raw:{};
 const ok=typeof c.commissionPct==='number'&&isFinite(c.commissionPct)&&c.commissionPct>=0&&c.commissionPct<=100
  &&Number.isInteger(c.freezeDays)&&c.freezeDays>=0&&c.freezeDays<=3660&&!!cleanPersonText(c.source,200); // evidence_source_variant_gate
 return {open:false,commissionPct:ok?c.commissionPct:null,freezeDays:ok?c.freezeDays:null,
  configSource:ok?cleanPersonText(c.source,200):null,distinctFromStore:true,charging:'off',sellable:0,
  note:ok?'Developer market preview; Store = membership':'Market config pending; Store = membership'};}
function renderMedia(){const b=document.getElementById('mediaBox');b.innerHTML='';
 MEDIA_KINDS.forEach(k=>{const btn=document.createElement('button');btn.className='chartBtn'+(state.media.kind===k?' selected':'');
 btn.textContent=k;btn.onclick=()=>{selectMedia(k);renderMedia();};b.appendChild(btn);});
 const p=document.createElement('p');p.textContent=state.media.source?('Preview only · '+state.media.source+' · '+state.media.observedAt):'waiting for media source';b.appendChild(p);}
function renderReminders(){const b=document.getElementById('remindBox');b.innerHTML='';
 const list=dueReminders(new Date().toISOString());
 list.forEach(r=>{const d=document.createElement('div');d.className='grp';d.textContent=r.text;b.appendChild(d);});
 if(!list.length)b.textContent='No reminders due.';}
function renderMarket(){const b=document.getElementById('marketBox');const m=marketPanel();
 b.textContent='Market preview · commission '+(m.commissionPct===null?'—':m.commissionPct+'%')
  +' · freeze '+(m.freezeDays===null?'—':m.freezeDays+'d')+' · charging off';}

if(typeof module!=='undefined')module.exports={state,cockpitT,cleanCataloguePrices,loadCatalogue,tierPrice,tierPriceLabel,COCKPIT_LANGS,POINTS,TIERS,starPos,filterPoints,relationshipLinks,askBrain,persist,restore,applyLang,selectStar,applySkin,neighbours,setMode,previewTier,clearChat,nextStar,togglePin,groupList,plusMenuItems,selectTalkTarget,exportChat,helpText,CHART_TYPES,selectChart,setChartSource,setByoKey,clearByoKey,dualprotoModels,adminSuperset,USER_FEATURES,STORAGE,setOwnerName,personalCentre,setPersonalTier,addDataSource,removeDataSource,erpPanel,MEDIA_KINDS,selectMedia,toggleMediaPlay,addReminder,dueReminders,markReminderRead,matrixDailyReminder,generalSettings,setGeneral,marketPanel};

// v9: two internal groups (office/dev, helmsman sees both), per-AI role/scope + separate memory,
// chart preference remembered + bawei colour/freshness tags. Local preview only.
state.teamGroups={office:{id:'office',members:['helmsman','deeprhys','liudi'],messages:[]},
 dev:{id:'dev',members:['helmsman','deeprhys','liudi'],messages:[]}};
state.aiMembers={deeprhys:{role:'commander',scope:'direction',memory:[]},
 liudi:{role:'vice-commander',scope:'operations',memory:[]}};
state.chartPref=state.chartPref||{type:state.chart,source:state.chartSource,remembered:'local'};
function internalGroupOf(id){ // prototype_group_gate: own groups only, inherited keys never impersonate a group
 return (typeof id==='string'&&state.internalGroups&&Object.prototype.hasOwnProperty.call(state.internalGroups,id))?state.internalGroups[id]:null;}
// legacy face unified into internal two groups: same watch-only gate, one message store
function postGroup(groupId,from,text,opts){const g=internalGroupOf(groupId); // group_post_text_gate: real string text only, no object/number/array coercion forging mentions
 const t=typeof text==='string'?text.trim():'';
 if(!g||!t||!g.members.includes(from))return null;
 return postInternal(groupId,from,t,opts||{});}
function groupMessageCopy(m){return Object.assign({},m,{mentions:(m.mentions||[]).slice()});} // group_message_alias_gate: stored messages never handed out live, control text rejected
function groupMessages(groupId){const g=internalGroupOf(groupId);
 return g?g.messages.map(groupMessageCopy):[];}
function aiMemberOf(aiId){ // ai_role_memory_gate: own members only, no prototype/inherited lookup
 return (typeof aiId==='string'&&Object.prototype.hasOwnProperty.call(state.aiMembers,aiId))?state.aiMembers[aiId]:null;}
function assignRole(aiId,role,scope,by){const a=aiMemberOf(aiId);const r=cleanPersonText(role,40);
 if(!a||!r||!personTextKey(r)||by!=='helmsman'||personTextKey(r)==='helmsman')return null;
 const sc=(scope===undefined||scope===null||scope==='')?a.scope:cleanPersonText(scope,40);
 if(!sc)return null;a.role=r;a.scope=sc;return {aiId,role:a.role,scope:a.scope};}
function rememberFor(aiId,note,by){const a=aiMemberOf(aiId);const n=cleanPersonText(note,500);
 if(!a||!n||(by!==aiId&&by!=='helmsman')||a.memory.length>=500)return false;
 a.memory.push(n);return true;}
function memoryOf(aiId){const a=aiMemberOf(aiId);return a?a.memory.slice():[];}
function memoriesSeparate(){const ids=Object.keys(state.aiMembers);
 return ids.every(id=>ids.every(o=>o===id||state.aiMembers[id].memory!==state.aiMembers[o].memory));}
function setChartPref(type,source){const id=typeof type==='string'?type.trim():(type&&typeof type.id==='string'?type.id.trim():'');
 if(!CHART_TYPES.some(c=>c.id===id))return null;
 const src=(source===undefined||source===null||source==='')?(state.chartPref.source||state.chartSource||'mother'):source;
 if(!['mother','user'].includes(src))return null;
 state.chartPref={type:id,source:src,remembered:'local'};
 state.chart=id;state.chartSource=src;persist();
 return Object.assign({},state.chartPref);}
function chartTags(freshness){const f=['fresh','stale','unknown'].includes(freshness)?freshness:'unknown';
 return {baweiColour:f==='fresh'?'green':f==='stale'?'amber':'grey',freshness:f,sourceLabel:true};}
function renderTeam(){const b=document.getElementById('teamBox');if(!b)return;
 b.textContent='Office '+state.internalGroups.office.messages.length+' · Dev '+state.internalGroups.dev.messages.length
  +' · roles: '+Object.keys(state.aiMembers).map(id=>id+'='+state.aiMembers[id].role).join(', ');}
if(typeof module!=='undefined')Object.assign(module.exports,{postGroup,groupMessages,assignRole,rememberFor,memoryOf,memoriesSeparate,setChartPref,chartTags});

// v10: user-data sovereignty (consent default OFF, revocable; own-data export/delete preview;
// admin never sees raw user data), notification centre, command palette. Local preview only.
state.privacy={aggregateConsent:false,consentLog:[],rawVisibleToAdmin:false,sovereignty:'user'};
state.notifications=[];
function setAggregateConsent(on,at){ // consent_time_gate: consent only real boolean, never future-dated
 if(typeof on!=='boolean')return null;
 if(at!==undefined&&at!==null&&at!==''&&!evidenceTimeGate(at))return null;
 const v=on;state.privacy.aggregateConsent=v;
 state.privacy.consentLog.push({on:v,at:at?String(at).trim():new Date().toISOString(),revocable:true});
 if(state.privacy.consentLog.length>500)state.privacy.consentLog.splice(0,state.privacy.consentLog.length-500);
 return {aggregateConsent:v,defaultOff:true,revocable:true,deidentifiedOnly:true};}
function privacyPanel(){return {sovereignty:'user',aggregateConsent:state.privacy.aggregateConsent,
 rawVisibleToAdmin:false,deidentifiedOnly:true,revocable:true,consentEvents:state.privacy.consentLog.length};}
function exportOwnData(){return {owner:state.owner||'主人',points:(typeof POINTS!=='undefined'?POINTS.length:0),
 chat:(state.chat||[]).length,aggregateConsent:state.privacy.aggregateConsent,
 format:'json-preview',includesRawOfOthers:false};}
function deleteOwnDataPreview(){return {previewOnly:true,deleted:false,scope:'own-data-only',
 requiresConfirm:true,irreversibleAfterConfirm:true};}
function notify(kind,text){const t=cleanPersonText(text,500);if(!t)return null;
 const k=(kind===undefined||kind===null||kind==='')?'info':cleanPersonText(kind,24);if(!k)return null;
 state.notifyNextId=state.notifyNextId||state.notifications.reduce((a,n)=>Math.max(a,n.id||0),0)+1;
 const n={id:state.notifyNextId++,kind:k,text:t,read:false};
 state.notifications.push(n);if(state.notifications.length>200)state.notifications.splice(0,state.notifications.length-200);return Object.assign({},n);}
function unreadCount(){return state.notifications.filter(n=>!n.read).length;}
function markAllRead(){state.notifications.forEach(n=>n.read=true);return unreadCount();}
const COMMANDS=[{id:'store',label:'Open Store membership'},{id:'charts',label:'Open Charts'},
 {id:'team',label:'Open Team groups'},{id:'privacy',label:'Open Privacy sovereignty'},
 {id:'settings',label:'Open General settings'},{id:'help',label:'Keyboard help'}];
function commandPalette(query){if(query===undefined||query===null)query='';if(typeof query!=='string')return[];const q=personTextKey(query);if(query.trim()&&!q)return[];if(q.length>100||/[\u0000-\u001f\u007f]/.test(q))return[]; // query_variant_gate
 return COMMANDS.filter(c=>!q||personTextKey(c.id).includes(q)||personTextKey(c.label).includes(q)).map(c=>c.id);}
function renderPrivacy(){const b=document.getElementById('privacyBox');if(!b)return;
 const p=privacyPanel();b.textContent='Data sovereignty: '+p.sovereignty+' · aggregate consent '
  +(p.aggregateConsent?'ON (de-identified, revocable)':'OFF (default)')+' · admin raw access: never';}
function renderNotify(){const b=document.getElementById('notifyBox');if(!b)return;
 b.textContent='Notifications: '+state.notifications.length+' · unread '+unreadCount();}
if(typeof document!=='undefined'){const pb=document.getElementById('privacyBtn');
 if(pb)pb.onclick=()=>{renderPrivacy();showPanel('','','privacyBox');};
 const nb=document.getElementById('notifyBtn');
 if(nb)nb.onclick=()=>{renderNotify();showPanel('','','notifyBox');};}
if(typeof module!=='undefined')Object.assign(module.exports,{setAggregateConsent,privacyPanel,
 exportOwnData,deleteOwnDataPreview,notify,unreadCount,markAllRead,commandPalette,COMMANDS});

// v11: universal developer workbench face (adaptive lines follow real work,
// evidence-gated completion, empty board hangs a waiting sign, never urges
// slot-filling) + command execution mapping. Local preview only.
state.workbench={capacity:null,adaptive:true,tasks:[],nextId:1};
function addTask(title,size,owner){ // workbench_task_gate: real strings only, no coercion/control, bounded log; task_title_variant_gate: zero-width/fullwidth dressing never duplicates an active task or workorder, invisible title never registers
 if(typeof title!=='string')return null;
 const t=title.trim();if(!t)return null;
 if(t.length>120)return {error:'title_too_long',completed:false};
 if(/[\u0000-\u001f\u007f]/.test(t))return {error:'title_bad',completed:false};
 if(state.workbench.tasks.length>=500)return {error:'task_log_full',completed:false};
 const norm=personTextKey(t);if(!norm)return {error:'title_bad',completed:false};
 if(state.workbench.tasks.some(x=>x.status==='active'&&personTextKey(x.title)===norm))
  return {error:'duplicate_active',title:t,completed:false};
 const o=(owner===undefined||owner===null||owner==='')?null:cleanPersonText(owner,40);
 if(owner!==undefined&&owner!==null&&owner!==''&&!o)
  return {error:(typeof owner==='string'&&owner.trim().length>40)?'owner_too_long':'owner_bad',completed:false};
 const s=['S','M','L'].includes(size)?size:'M';
 const task={id:state.workbench.nextId++,title:t,size:s,status:'active',artifact:null,
  owner:o,completedBy:null};
 state.workbench.tasks.push(task);return Object.assign({},task);}
function completeTask(id,artifact,by){
 const task=state.workbench.tasks.find(x=>x.id===id);
 if(!task||task.status!=='active')return null;
 if(typeof artifact!=='string'||!artifact.trim())
  return {error:'artifact_required',id,completed:false};
 const a=artifact.trim();
 if(a.length>500)return {error:'artifact_too_long',id,completed:false};
 if(a.length<5||!/[\/.]/.test(a)||/^(done|ok|完成)$/i.test(a)||/[\u0000-\u001f\u007f\u00ad\u034f\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]/.test(a)||!personTextKey(a)) // evidence_source_variant_gate
  return {error:'artifact_not_evidence',id,completed:false};
 const who=cleanPersonText(by,40);
 if(!who)return {error:'completer_required',id,completed:false};
 if(task.owner&&who!==task.owner&&who!=='helmsman')
  return {error:'operator_only_completion',id,completed:false};
 task.status='done';task.artifact=a;task.completedBy=who;
 return {id,title:task.title,status:'done',artifact:a,completedBy:who,emptySlots:null,
  waitingSign:state.workbench.tasks.some(x=>x.status==='active')?null:'waiting_for_real_work'};}
function emptySlots(){return null;} // adaptive: no fixed slots to fill
function workbenchBoard(){
 const active=state.workbench.tasks.filter(x=>x.status==='active');
 const done=state.workbench.tasks.filter(x=>x.status==='done');
 return {capacity:null,adaptive:true,active:active.length,done:done.length,
  emptySlots:null,needsRefill:false,
  waitingSign:active.length?null:'waiting_for_real_work',
  evidenceGated:true,localPreview:true,
  tasks:state.workbench.tasks.map(x=>Object.assign({},x))};}
function runCommand(id){
 const map={store:'membershipBox',charts:'chartBox',team:'teamBox',
  privacy:'privacyBox',settings:'settingsBox',help:'helpBox',workbench:'workBox',meaning:'meaningBox',junshi:'junshiBox',status:'statusBox'};
 return (typeof id==='string'&&Object.prototype.hasOwnProperty.call(map,id))?{command:id,panel:map[id],previewOnly:true}:null;}
COMMANDS.push({id:'workbench',label:'Open Workbench lines'});
function renderWorkbench(){const b=document.getElementById('workBox');if(!b)return;
 const w=workbenchBoard();
 b.textContent='Workbench adaptive · '+w.active+' active · done '+w.done
  +(w.waitingSign?' · waiting for real work':' · lines follow real work')
  +' · completion requires artifact evidence';}
if(typeof document!=='undefined'){const wb=document.getElementById('workBtn');
 if(wb)wb.onclick=()=>{renderWorkbench();showPanel('','','workBox');};}
if(typeof module!=='undefined')Object.assign(module.exports,
 {addTask,completeTask,emptySlots,workbenchBoard,runCommand});

// v12: meaning-engine search face + all-language translation gateway preview.
// Query intent expands per source language in parallel (preview dictionary),
// original terms + language labels preserved, evidence ranked with freshness
// and contradiction flags; a missing expected signal is reported as 待补,
// never fabricated. Local preview only, not wired to gw/Aladdin yet.
const LANG_GATEWAY=Object.freeze([
 {code:'en',weight:100,entry:true},{code:'zh',weight:95,entry:true},
 {code:'es',weight:60,entry:true},{code:'de',weight:40,entry:true},
 {code:'fr',weight:38,entry:true},{code:'ja',weight:35,entry:true},
 {code:'ko',weight:25,entry:true}].map(Object.freeze)); // remaining_constant_alias_gate: gateway/junshi/true-numbers/display/lang/presence constants frozen, no forged langs/charts/counts
const TERM_GATEWAY=Object.freeze({
 '八维':{en:'eight dimensions',zh:'八维',point:'bawei'},
 'bawei':{en:'bawei',zh:'八维',point:'bawei'},
 '军师':{en:'strategist',zh:'军师',point:'junshi'},
 '观势':{en:'situation watch',zh:'观势',point:'guanshi'},
 'membership':{en:'membership',zh:'会员',point:'membership'},
 '会员':{en:'membership',zh:'会员',point:'membership'},
 'charts':{en:'charts',zh:'线图',point:'charts'},
 '线图':{en:'charts',zh:'线图',point:'charts'}});Object.values(TERM_GATEWAY).forEach(Object.freeze);
state.meaning={lastQuery:null,lastVerdict:null,wiredToBus:false,localPreview:true};
function expandQuery(query,lang){
 const q=typeof query==='string'?query.trim():'';
 if(!q||!personTextKey(q)||q.length>200)return null; // query_variant_gate
 const answerLang=LANG_GATEWAY.some(l=>l.code===lang)?lang:'en';
 const key=Object.keys(TERM_GATEWAY).find(k=>personTextKey(q).includes(personTextKey(k))); // query_variant_gate
 const expanded=LANG_GATEWAY.map(l=>{const tr=key?TERM_GATEWAY[key][l.code]:null;
  return {lang:l.code,weight:l.weight,term:tr||q,original:q,
   translated:!!tr,fallback:tr?null:'original_untranslated'};});
 return {original:q,answerLang,expanded,point:key?TERM_GATEWAY[key].point:null};}
function searchMeaning(query,lang){
 const ex=expandQuery(query,lang);if(!ex)return null;
 const hits=ex.point?POINTS.filter(p=>p.id===ex.point).map(p=>({
  id:p.id,title:p.title,originalTerm:ex.original,answerLang:ex.answerLang,
  source:'local-brain-preview',freshness:'unknown',contradiction:'unchecked',
  neighbours:neighbours(p.id).map(n=>n.id)})):[];
 // Local preview only: freshness unknown + contradiction unchecked +
 // not wired to bus, so a local hit can never earn verdict 过 yet.
 const verdict='待补';
 const verdictReason=hits.length?'local_preview_unwired':'missing_signal';
 state.meaning.lastQuery=ex.original;state.meaning.lastVerdict=verdict;
 return {query:ex.original,answerLang:ex.answerLang,expanded:ex.expanded,
  hits,missingSignal:hits.length===0,verdict,verdictReason,
  wiredToBus:false,localPreview:true};}
function languageWeights(){return LANG_GATEWAY.map(l=>Object.assign({},l));}
COMMANDS.push({id:'meaning',label:'Open Meaning search'});
function renderMeaning(){const b=document.getElementById('meaningBox');if(!b)return;
 const r=searchMeaning(state.meaning.lastQuery||'八维',state.lang);
 b.textContent='Meaning search (local preview, not wired to bus yet): '
  +r.hits.map(h=>h.title+' ['+h.freshness+']').join(', ')
  +(r.missingSignal?'no hit — missing signal, verdict 待补':'')
  +' · languages '+LANG_GATEWAY.map(l=>l.code).join('/');}
if(typeof document!=='undefined'){const mb=document.getElementById('meaningBtn');
 if(mb)mb.onclick=()=>{renderMeaning();showPanel('','','meaningBox');};}
if(typeof module!=='undefined')Object.assign(module.exports,
 {LANG_GATEWAY,expandQuery,searchMeaning,languageWeights});

// v13: junshi dual-situation four layers + guanshi Q&A face (team-internal
// only, never public; local preview, not wired to bus/engines yet).
// Every number needs a source tag; untagged numbers are rejected, missing
// evidence yields verdict 待补 instead of a fabricated conclusion.
const JUNSHI_LAYERS=Object.freeze([
 {id:'personal',label:'个人判官',scope:'person'},
 {id:'company',label:'普通公司',scope:'company'},
 {id:'listed',label:'上市公司',scope:'listed'},
 {id:'nation',label:'国家八维',scope:'nation'}].map(Object.freeze));
state.junshi={teamInternal:true,public:false,wiredToBus:false,localPreview:true,lastVerdict:null};
function junshiLayers(){return JUNSHI_LAYERS.map(l=>Object.assign({},l));}
function junshiSourceKey(s){return s.normalize('NFKC').replace(/[\u00ad\u034f\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]/g,'').trim().replace(/\s+/g,' ').toLowerCase();} // junshi_source_variant_gate: zero-width/fullwidth dressing of one source never forges triangulation, invisible source never tagged
function junshiAssess(layerId,evidence){
 const layer=JUNSHI_LAYERS.find(l=>l.id===layerId);
 if(!layer)return null;
 const ev=Array.isArray(evidence)?evidence:[];
 if(ev.length>100){state.junshi.lastVerdict='待补';
  return {layer:layer.id,label:layer.label,teamInternal:true,public:false,
   evidenceCount:0,taggedCount:0,untaggedRejected:ev.length,
   duplicateSourceRejected:0,sources:[],error:'evidence_too_many',
   verdict:'待补',missingSignal:true,
   wiredToBus:false,localPreview:true,sellable:false};}
 const tagged=ev.filter(e=>e&&typeof e==='object'&&!Array.isArray(e) // junshi_source_text_gate: evidence source real bounded text, no control-forge triangulation
  &&cleanPersonText(e.source,200)&&junshiSourceKey(e.source)
  &&typeof e.value==='number'&&Number.isFinite(e.value));
 const untagged=ev.length-tagged.length;
 const seen=new Map();
 tagged.forEach(e=>{const s=e.source.trim().replace(/\s+/g,' ');
  const k=junshiSourceKey(e.source);if(!seen.has(k))seen.set(k,s);});
 const sources=[...seen.values()];
 // Local preview only: not wired to bus/engines, freshness and
 // contradiction unchecked, so >=3 tagged sources is triangulation-ready
 // but can never earn verdict 过 yet (same honesty gate as meaning).
 const verdict=sources.length?'待补':'不过';
 const verdictReason=sources.length>=3?'local_preview_unwired'
  :(sources.length?'missing_signal':'no_tagged_evidence');
 state.junshi.lastVerdict=verdict;
 return {layer:layer.id,label:layer.label,teamInternal:true,public:false,
  evidenceCount:sources.length,taggedCount:tagged.length,
  untaggedRejected:untagged,
  duplicateSourceRejected:tagged.length-sources.length,sources,
  verdict,verdictReason,triangulationReady:sources.length>=3,
  freshness:'unknown',contradiction:'unchecked',
  missingSignal:sources.length<3,
  wiredToBus:false,localPreview:true,sellable:false};}
function guanshiAsk(question,layerId){
 const q=typeof question==='string'?question.trim():'';
 if(!q||!personTextKey(q)||q.length>200||evidenceTextBad(q))return null; // junshi_source_text_gate query_variant_gate
 const layer=JUNSHI_LAYERS.some(l=>l.id===layerId)?layerId:'nation';
 const hit=searchMeaning(q,state.lang);
 return {question:q,layer,teamInternal:true,public:false,
  answer:hit&&hit.hits.length?hit.hits[0].title:null,
  verdict:hit&&hit.hits.length?'待补':'待补',
  note:'preview only: triangulate >=3 tagged sources before concluding',
  missingSignal:!(hit&&hit.hits.length),
  wiredToBus:false,localPreview:true};}
COMMANDS.push({id:'junshi',label:'Open Junshi layers (team internal)'});
function renderJunshi(){const b=document.getElementById('junshiBox');if(!b)return;
 b.textContent='军师双势 (team internal, local preview, not wired yet): '
  +JUNSHI_LAYERS.map(l=>l.label).join(' / ')
  +' · numbers need source tags · verdict 过/不过/待补';}
if(typeof document!=='undefined'){const jb=document.getElementById('junshiBtn');
 if(jb)jb.onclick=()=>{renderJunshi();showPanel('','','junshiBox');};}
if(typeof module!=='undefined')Object.assign(module.exports,
 {JUNSHI_LAYERS,junshiLayers,junshiAssess,guanshiAsk});

// v14: mother-ship status face (true numbers board + Aladdin registry +
// cold backup face). Honest gate: recorded numbers are not current truth;
// without a sourced snapshot (source + observed_at via bus) every figure
// reads unknown, never dressed as live status.
const TRUE_NUMBERS=Object.freeze({membership:Object.freeze({done:0,total:15}),junshi:Object.freeze({done:0,total:31}),
 semantic:Object.freeze({done:0,total:68}),backup:Object.freeze({done:0,total:4})});
state.status={wiredToBus:false,localPreview:true,sellable:0,charging:false,snapshot:null};
function statusFreshness(s,nowMs){if(!s)return 'unknown'; // status_time_gate: future-dated snapshot never fresh, negative age beyond skew is stale
 const now=Number.isFinite(nowMs)?nowMs:Date.now();
 const age=now-Date.parse(s.observed_at);
 return age<-EVIDENCE_FUTURE_SKEW_MS||age>86400000?'stale':'fresh';}
function setStatusSnapshot(snap,nowMs){
 const bad={ok:false,error:'status_snapshot_source_required'};
 if(!snap||typeof snap!=='object'||Array.isArray(snap))return bad;
 if(!cleanPersonText(snap.source,200))return bad; // junshi_source_text_gate: status source no control-forge
 if(!evidenceTimeGate(snap.observed_at))return bad; // status_time_gate: observed_at never future-dated vs real clock, supplied future clock cannot forge intake
 const now=Number.isFinite(nowMs)?nowMs:Date.now();
 if(Date.parse(snap.observed_at.trim())-now>300000)return bad;
 const parts=snap.parts;if(!parts||typeof parts!=='object'||Array.isArray(parts))return bad;
 const clean={};
 for(const k of Object.keys(TRUE_NUMBERS)){const v=parts[k];
  if(!v||typeof v!=='object'||!Number.isInteger(v.done)||v.total!==TRUE_NUMBERS[k].total
   ||v.done<0||v.done>v.total)return bad;
  clean[k]={done:v.done,total:v.total};}
 if(!Number.isInteger(snap.aladdinSources)||snap.aladdinSources<0||snap.aladdinSources>1000000)return bad;
 if(snap.backupProofsDone!==clean.backup.done||snap.backupProofsTotal!==clean.backup.total)return bad;
 if(typeof snap.embeddingDegraded!=='boolean')return bad;
 state.status.snapshot={source:snap.source.trim(),observed_at:snap.observed_at.trim(),
  parts:clean,aladdinSources:snap.aladdinSources,
  backupProofsDone:snap.backupProofsDone,backupProofsTotal:snap.backupProofsTotal,
  embeddingDegraded:snap.embeddingDegraded};
 state.status.wiredToBus=true;
 return {ok:true,source:state.status.snapshot.source,observed_at:state.status.snapshot.observed_at,
  freshness:statusFreshness(state.status.snapshot,now),sellable:0,charging:false};}
function trueNumbers(nowMs){const s=state.status.snapshot;
 if(!s)return {parts:null,done:null,total:null,label:'\u2014',source:null,observed_at:null,
  freshness:'unknown',sellable:0,charging:false,deployed:false,localPreview:true};
 const parts=Object.keys(TRUE_NUMBERS).map(k=>
  ({id:k,done:s.parts[k].done,total:s.parts[k].total}));
 const done=parts.reduce((a,p)=>a+p.done,0);
 const total=parts.reduce((a,p)=>a+p.total,0);
 return {parts,done,total,label:done+'/'+total,source:s.source,observed_at:s.observed_at,
  freshness:statusFreshness(s,nowMs),
  sellable:0,charging:false,deployed:false,localPreview:true};}
function aladdinStatus(){const s=state.status.snapshot;
 return {sources:s?s.aladdinSources:null,edges:null,alchemyMetrics:null,
 weeklyIgnited:false,anyNew:false,registrationOnly:true,
 note:'registry counts are registration, not runtime capability',
 source:s?s.source:null,observed_at:s?s.observed_at:null,
 wiredToBus:!!s,localPreview:true};}
function backupStatus(){const s=state.status.snapshot;
 return {coldStore:'R2 latest-2 encrypted',
 proofsDone:s?s.backupProofsDone:null,proofsTotal:s?s.backupProofsTotal:null,
 flashNotesExcluded:true,source:s?s.source:null,observed_at:s?s.observed_at:null,
 note:'four proofs owed: sync/decrypt/keep-2/version',
 wiredToBus:!!s,localPreview:true};}
function statusBoard(nowMs){const s=state.status.snapshot;
 return {trueNumbers:trueNumbers(nowMs),
 aladdin:aladdinStatus(),backup:backupStatus(),
 embeddingDegraded:s?s.embeddingDegraded:null,brainWritesBlocked:s?s.embeddingDegraded:null,
 source:s?s.source:null,observed_at:s?s.observed_at:null,
 freshness:statusFreshness(s,nowMs),
 verdict:'\u5f85\u8865',localPreview:true};}
COMMANDS.push({id:'status',label:'Open Status (true numbers)'});
function renderStatus(){const b=document.getElementById('statusBox');if(!b)return;
 const s=statusBoard();
 b.textContent=s.source
  ?('Status true numbers '+s.trueNumbers.label+' \u00b7 sellable 0 \u00b7 charging off'
   +' \u00b7 Aladdin registry '+s.aladdin.sources+' sources (not ignited)'
   +' \u00b7 backup proofs '+s.backup.proofsDone+'/'+s.backup.proofsTotal
   +' \u00b7 embedding '+(s.embeddingDegraded?'degraded, brain writes blocked':'ok')
   +' \u00b7 '+s.source+' '+s.observed_at+(s.freshness==='stale'?' \u00b7 stale snapshot, not current truth':''))
  :'Status \u2014 \u00b7 sellable 0 \u00b7 charging off \u00b7 waiting for bus snapshot';}
if(typeof document!=='undefined'){const sb=document.getElementById('statusBtn');
 if(sb)sb.onclick=()=>{renderStatus();showPanel('','','statusBox');};}
if(typeof module!=='undefined')Object.assign(module.exports,
 {TRUE_NUMBERS,trueNumbers,aladdinStatus,backupStatus,statusBoard,setStatusSnapshot});

// v15: fix 9 deviations vs blueprint screenshot (照图纸).
const CATEGORIES=Object.freeze([{id:'browse',zh:'浏览',en:'BROWSE',count:2},{id:'bookmarks',zh:'收藏记忆',en:'BOOKMARKS',count:1},{id:'tools',zh:'数据工具',en:'TOOLS',count:1},{id:'extensions',zh:'扩展商店',en:'EXTENSIONS',count:2},{id:'account',zh:'团队账号',en:'ACCOUNT',count:2},{id:'settings',zh:'设置显示',en:'SETTINGS',count:4}].map(Object.freeze));
const CHART_TIERS=Object.freeze(['free','entry','medium','advanced']);
const RAIL_CHARTS=Object.freeze([{id:'nodes',zh:'知识节点',value:1284,free:true},{id:'links',zh:'知识链接',value:3517,free:true},{id:'growth',zh:'成长趋势',free:false},{id:'group',zh:'群聊活跃',free:false},{id:'tasks',zh:'任务完成',free:false},{id:'market',zh:'市场',free:false}].map(Object.freeze));
const DISPLAY_CARDS=Object.freeze(['theme','nebula','lightflow','control']);
const CHART_SLOTS=Object.freeze([1,2,3,4,5,6].map(n=>Object.freeze({slot:n,locked:n>2})));
const DISPLAY_TEMPLATES=Object.freeze(['crystal','clear','glass','nebula','aurora','solid']);
state.display={template:'crystal',density:100,category:'settings',tier:'free'};
function selectCategory(id){if(!CATEGORIES.some(c=>c.id===id))return{ok:false,error:'unknown_category'};state.display.category=id;return{ok:true,category:id};}
function railCharts(tier){if(!CHART_TIERS.includes(tier))return{ok:false,error:'unknown_tier'};const rank=CHART_TIERS.indexOf(tier);return{ok:true,tier,charts:RAIL_CHARTS.map(c=>({...c,unlocked:c.free||rank>0}))};}
function setDisplayTemplate(id){if(!DISPLAY_TEMPLATES.includes(id))return{ok:false,error:'unknown_template'};state.display.template=id;return{ok:true,template:id};}
function cleanFinite(v){return (typeof v==='number'&&Number.isFinite(v))?v:null;} // display_hologram_gate: no bool/string/object coercion
function setDensity(v){const f=cleanFinite(v);if(f===null)return{ok:false,error:'bad_density',density:state.display.density,label:state.display.density+'%'};const n=Math.max(0,Math.min(100,f));state.display.density=n;return{ok:true,density:n,label:n+'%'};}
function blueprintCheck(){return{title:'Nexus Prime中心',brainPill:'我的大脑·默认',categories:CATEGORIES.length,freeCharts:RAIL_CHARTS.filter(c=>c.free).length,lockedCharts:RAIL_CHARTS.filter(c=>!c.free).length,displayCards:DISPLAY_CARDS.length,slots:CHART_SLOTS.length,lockedSlots:CHART_SLOTS.filter(s=>s.locked).length,templates:DISPLAY_TEMPLATES.length,matrixSocial:'Off · reserved 灰锁',inputPlaceholder:'Say or type what you want...',deviationsFixed:9};}
if(typeof document!=='undefined'){document.querySelectorAll('.cat').forEach(b=>b.onclick=()=>selectCategory(b.dataset.cat));
 document.querySelectorAll('#templateGrid button').forEach(b=>b.onclick=()=>setDisplayTemplate(b.dataset.template));
 const d=document.getElementById('setDensity');if(d)d.oninput=()=>{const r=setDensity(Number(d.value));const s=document.getElementById('densityVal');if(s)s.textContent=r.label;};}
if(typeof module!=='undefined')Object.assign(module.exports,{CATEGORIES,CHART_TIERS,RAIL_CHARTS,DISPLAY_CARDS,CHART_SLOTS,DISPLAY_TEMPLATES,selectCategory,railCharts,setDisplayTemplate,setDensity,blueprintCheck});

// v16: 全息贾维斯 (hologram Jarvis) — 照图纸, centre brain never swapped.
const HOLO_LAYERS=Object.freeze([{id:'core',zh:'大脑核心',depth:0},{id:'stars',zh:'知识点星层',depth:1},{id:'panels',zh:'玻璃面板层',depth:2},{id:'dock',zh:'输入坞层',depth:3}].map(Object.freeze));
state.hologram={on:true,depth:60,scanlines:true,rotation:0,intensity:100,gesture:'idle',voiceWake:false};
function setHologram(on){if(typeof on!=='boolean')return{ok:false,error:'bad_switch',on:state.hologram.on,centreBrain:'never_swapped'};state.hologram.on=on;return{ok:true,on:state.hologram.on,centreBrain:'never_swapped'};}
function setHoloDepth(v){const f=cleanFinite(v);if(f===null)return{ok:false,error:'bad_depth',depth:state.hologram.depth};const n=Math.max(0,Math.min(100,f));state.hologram.depth=n;
 return{ok:true,depth:n,layers:HOLO_LAYERS.map(l=>({id:l.id,z:l.depth*n}))};}
function setHoloIntensity(v){const f=cleanFinite(v);if(f===null)return{ok:false,error:'bad_intensity',intensity:state.hologram.intensity};const n=Math.max(0,Math.min(100,f));state.hologram.intensity=n;return{ok:true,intensity:n};}
function rotateHologram(deg){const f=cleanFinite(deg);if(f===null)return{ok:false,error:'bad_rotation',rotation:state.hologram.rotation};const d=((f%360)+360)%360;state.hologram.rotation=d;return{ok:true,rotation:d};}
function holoGesture(g){const ok=['idle','pinch','swipe','grab','point'];
 if(!ok.includes(g))return{ok:false,error:'unknown_gesture'};
 state.hologram.gesture=g;return{ok:true,gesture:g,previewOnly:true,hardware:false};}
function hologramBoard(){return{on:state.hologram.on,depth:state.hologram.depth,
 scanlines:state.hologram.scanlines,intensity:state.hologram.intensity,
 rotation:state.hologram.rotation,gesture:state.hologram.gesture,
 layers:HOLO_LAYERS.map(l=>l.id),centreBrain:'never_swapped',
 starsAreKnowledgePoints:true,decorativeRings:false,
 matrixSocial:'Off · reserved 灰锁',deployed:false,charged:false,sellable:0};}
if(typeof COMMANDS!=='undefined')COMMANDS.push({id:'hologram',label:'Open Hologram Jarvis 全息贾维斯'});
if(typeof document!=='undefined'){const b=document.getElementById('holoBtn');
 if(b)b.onclick=()=>{const r=setHologram(!state.hologram.on);
  const s=document.getElementById('holoStage');if(s)s.hidden=!r.on;};}
if(typeof module!=='undefined')Object.assign(module.exports,
 {HOLO_LAYERS,setHologram,setHoloDepth,setHoloIntensity,rotateHologram,holoGesture,hologramBoard});


// v17: 全息贾维斯续 — centre brain rotating, seven languages, daily reminder auto-trigger.
const LANGS12=Object.freeze(['en','zh','ja','ko','de','fr','es','it','pt','nl','sv','pl']);const LANGS7=Object.freeze(['en','zh','es','de','fr','ja','ko']);
function setLanguage12(lang){if(!LANGS12.includes(lang))return{ok:false,error:'unknown_language',langs:LANGS12.slice()};state.lang=lang;if(typeof initI18n==='function')initI18n(lang);return{ok:true,lang,store:cockpitT('store'),langs:LANGS12.slice()};}
function setLanguage7(lang){if(!LANGS7.includes(lang))return{ok:false,error:'unknown_language',langs:LANGS7.slice()};
 state.lang=lang;if(typeof initI18n==='function')initI18n(lang);return{ok:true,lang,store:cockpitT('store'),langs:LANGS7.slice()};}
state.brainSpin={on:true,secondsPerTurn:24};
function setBrainSpin(on,seconds){if(typeof on!=='boolean'||(seconds!==undefined&&cleanFinite(seconds)===null))return{ok:false,error:'bad_spin',on:state.brainSpin.on,secondsPerTurn:state.brainSpin.secondsPerTurn,centreBrain:'never_swapped',rotating:state.brainSpin.on};
 state.brainSpin.on=on;
 if(seconds!==undefined)state.brainSpin.secondsPerTurn=Math.max(4,Math.min(120,seconds));
 if(typeof document!=='undefined'){const el=document.getElementById('brainSpin');
  if(el){el.style.animationPlayState=state.brainSpin.on&&state.skin.rotation?'running':'paused';
   el.style.animationDuration=state.brainSpin.secondsPerTurn+'s';}}
 return{ok:true,on:state.brainSpin.on,secondsPerTurn:state.brainSpin.secondsPerTurn,centreBrain:'never_swapped',rotating:state.brainSpin.on};}
function brainSpinBoard(){return{rotating:state.brainSpin.on,secondsPerTurn:state.brainSpin.secondsPerTurn,
 centreBrain:'never_swapped',starsAreKnowledgePoints:true,decorativeRings:false,
 langs:LANGS7.slice(),lang:state.lang,matrixSocial:'Off · reserved 灰锁',
 deployed:false,charged:false,sellable:0};}
function localDayKey(now){const t=(now===undefined||now===null)?new Date():now; // local_day_key_gate: only a real valid Date, junk never throws or fakes NaN-NaN-NaN
 if(!(t instanceof Date)||Number.isNaN(t.getTime()))return null;const p=n=>String(n).padStart(2,'0');return t.getFullYear()+'-'+p(t.getMonth()+1)+'-'+p(t.getDate());}
function initDailyReminder(day){const d=(day===undefined||day===null||day==='')?localDayKey():(typeof day==='string'?day.trim():'');
 if(!validDayKey(d))return{ok:false,day:null,fired:false,reminder:null,error:'bad_day'};
 const r=matrixDailyReminder(d);return{ok:true,day:d,fired:!!r,reminder:r};}
if(typeof document!=='undefined')initDailyReminder();
if(typeof COMMANDS!=='undefined')COMMANDS.push({id:'brainspin',label:'Centre brain rotation 中心大脑旋转'});
if(typeof module!=='undefined')Object.assign(module.exports,
 {LANGS7,LANGS12,setLanguage7,setLanguage12,setBrainSpin,brainSpinBoard,initDailyReminder,localDayKey});

// v19: internal two groups per blueprint (2026-12-26): office=unified collaboration,
// dev=development comms, separate not mixed; helmsman sees+speaks in both, both
// brothers in both. Group rules: watch-only by default, report only on situation,
// @mention may reply, member list with presence lights. Local preview only.
state.internalGroups={
 office:{id:'office',kind:'unified-collaboration',label:'内部办公群',internalOnly:true,
  members:['helmsman','deeprhys','liudi'],messages:[],workorders:{}},
 dev:{id:'dev',kind:'development-comms',label:'开发通讯群',internalOnly:true,
  members:['helmsman','deeprhys','liudi'],messages:[],workorders:{}}};
state.presence={helmsman:'unknown',deeprhys:'unknown',liudi:'unknown'}; // honest: no true presence source yet, never fake online
state.groupRules={defaultMode:'watch-only',reportOnSituation:true,mentionReply:true,
 memberListWithPresence:true,helmsmanVisibleBoth:true,helmsmanCanSpeakBoth:true,
 bothBrothersInBoth:true,groupsSeparate:true,publicVisible:false};
state.sedimentQueue=[];
const PRESENCE=Object.freeze(['online','busy','offline','unknown']);
const MSG_LEVELS=Object.freeze(['P0','deviation','daily']);
state.presenceEvidence=state.presenceEvidence||{};
function setPresence(member,status,evidence){if(!PRESENCE.includes(status)||!(typeof member==='string'&&Object.prototype.hasOwnProperty.call(state.presence,member)))return null;
 if(status==='unknown'){state.presence[member]='unknown';delete state.presenceEvidence[member];
  if(state.presenceBeat)delete state.presenceBeat[member];return {member,status,source:null,observed_at:null};}
 const ev=(evidence&&typeof evidence==='object'&&!Array.isArray(evidence))?evidence:{}; // presence_source_text_gate: evidence plain object, source real bounded text no control
 const source=cleanPersonText(ev.source,200)||'';
 const observed_at=typeof (ev.observed_at||ev.observedAt)==='string'?(ev.observed_at||ev.observedAt).trim():'';
 const ts=Date.parse(observed_at);
 if(!source||!evidenceTimeGate(observed_at))return null; // presence_source_required: no fake online/busy/offline
 state.presence[member]=status;state.presenceEvidence[member]={source,observed_at};
 state.presenceBeat=state.presenceBeat||{};state.presenceBeat[member]=ts;
 return {member,status,source,observed_at};}
function parseMentions(text){const t=typeof text==='string'?text:'';const hits=[]; // mention_boundary_gate: @liudix/email never forge a mention, aliases count
 ['helmsman','deeprhys','liudi','掌舵人','六弟'].forEach(n=>{let i=t.indexOf('@'+n);
  while(i>=0){const before=i>0?t[i-1]:'';const after=t[i+1+n.length]||'';
   const badBefore=/[A-Za-z0-9._%+\-]/.test(before);
   const badAfter=/^[A-Za-z]/.test(n)&&/[A-Za-z0-9_\-]/.test(after);
   if(!badBefore&&!badAfter){hits.push({i,id:n==='掌舵人'?'helmsman':n==='六弟'?'liudi':n});break;}
   i=t.indexOf('@'+n,i+1);}});
 hits.sort((a,b)=>a.i-b.i);return [...new Set(hits.map(h=>h.id))];}
function groupBoard(groupId){const g=internalGroupOf(groupId);if(!g)return null;
 return {id:g.id,kind:g.kind,label:g.label,internalOnly:true,publicVisible:false,
  members:g.members.map(m=>({id:m,presence:state.presence[m]})),
  helmsmanVisible:true,helmsmanCanSpeak:true,rules:Object.assign({},state.groupRules),
  pinned:g.messages.filter(m=>m.level==='P0').length,
  foldedDaily:g.messages.filter(m=>m.level==='daily').length,
  messageCount:g.messages.length,
  erpSameScreen:groupId==='office'};}
function internalGroupsBoard(){return {groups:[groupBoard('office'),groupBoard('dev')],
 separate:true,mixed:false,rules:Object.assign({},state.groupRules),
 arbitration:['helmsman-mention','chair-dispatch','engine-self'],
 memoriesSeparate:memoriesSeparate(),soulPrompt:'灵魂宣言',rigidPerAiPrompt:false};}
// watch-only gate: helmsman always; AI only when @mentioned, chair-dispatched,
// or reporting a situation (P0/deviation). Daily chatter from AI is refused.
function canSpeakInternal(groupId,from,opts){const g=internalGroupOf(groupId);const o=opts||{};
 if(!g||!g.members.includes(from))return {ok:false,reason:'not_member'};
 if(from==='helmsman')return {ok:true,reason:'helmsman'};
 const lastOwn=g.messages.map((m,i)=>m.from===from?i:-1).reduce((a,b)=>Math.max(a,b),-1);
 if(o._parentMentioned===true)return {ok:true,reason:'mentioned'};
 if(o._replyOnly!==true&&g.messages.some((m,i)=>i>lastOwn&&m.from!==from&&(m.mentions||parseMentions(m.text)).includes(from)))return {ok:true,reason:'mentioned'};
 if(from==='deeprhys'&&o.dispatch===true)return {ok:true,reason:'chair_dispatch'};
 if(o.situation===true&&(o.level==='P0'||o.level==='deviation'))return {ok:true,reason:'situation_report'};
 return {ok:false,reason:'watch_only'};}
function postInternal(groupId,from,text,opts){const g=internalGroupOf(groupId);const o=(opts&&typeof opts==='object'&&!Array.isArray(opts))?opts:{};
 const t=typeof text==='string'?text.trim():'';if(!g||!t)return null;
 if(t.length>2000)return {ok:false,reason:'text_too_long',groupId,from};
 if(groupTextBad(t)||!personTextKey(t))return {ok:false,reason:'text_bad',groupId,from}; // group_text_variant_gate: invisible group text never posts/pins/replies, variant dressing never duplicates announcement/decision, invisible handover note never transfers duty
 const level=MSG_LEVELS.includes(o.level)?o.level:'daily';
 const mentions=parseMentions(t);
 const gate=canSpeakInternal(groupId,from,{level,situation:o.situation,dispatch:o.dispatch});
 if(!gate.ok)return {ok:false,reason:gate.reason,groupId,from};
 const recent=g.messages.filter(m=>m.from===from).length;
 if(from!=='helmsman'&&recent>=20)return {ok:false,reason:'rate_limited',groupId,from};
 const m={ok:true,groupId,from,text:t,level,mentions,pinned:level==='P0',
  folded:level==='daily',helmsmanVisible:true,reason:gate.reason,at:new Date().toISOString()};
 g.messages.push(m);return groupMessageCopy(m);}
function resolveResponder(opts){const o=opts||{};const members=['helmsman','deeprhys','liudi'];
 const mentioned=Array.isArray(o.mentions)?o.mentions.find(x=>members.includes(x)):null;
 if(mentioned)return {responder:mentioned,via:'helmsman-mention'};
 if(members.includes(o.dispatchedTo))return {responder:o.dispatchedTo,via:'chair-dispatch'};
 return {responder:null,via:'watch-only'};}
function claimWorkorder(groupId,orderId,operator){const g=internalGroupOf(groupId);
 const id=cleanPersonText(orderId,64)||''; // presence_source_text_gate: workorder id real bounded text no control
 if(!g||!id||['__proto__','constructor','prototype'].includes(id)
  ||!g.members.includes(operator))return null;
 const cur=Object.prototype.hasOwnProperty.call(g.workorders,id)?g.workorders[id]:null;
 if(cur&&cur.operator!==operator)return {ok:false,reason:'unique_operator',operator:cur.operator};
 g.workorders[id]={operator,status:'claimed'};return {ok:true,orderId:id,operator};}
function sedimentConclusion(groupId,index){const g=internalGroupOf(groupId);
 if(!g||!Number.isInteger(index)||index<0)return null;
 const m=g.messages[index];if(!m)return null;
 if(state.sedimentQueue.some(x=>x.groupId===groupId&&x.index===index&&!x.written))
  return {ok:false,error:'duplicate_pending_sediment',groupId,index,written:false};
 if(state.sedimentQueue.length>=500)return {ok:false,error:'sediment_queue_full',groupId,index,written:false};
 const item={ok:true,groupId,index,text:m.text,status:'pending_brain_write',written:false};
 state.sedimentQueue.push(item);return Object.assign({},item);}
function renderInternalGroups(){const b=document.getElementById('teamBox');if(!b)return;
 const bd=internalGroupsBoard();
 b.textContent=bd.groups.map(g=>g.label+' '+g.members.map(m=>m.id+'('+m.presence+')').join(', ')
  +' · msgs '+g.messageCount+' · P0 pinned '+g.pinned).join(' | ')
  +' · 群规 默认只看/@点名可回话/有情况才报';}
if(typeof COMMANDS!=='undefined')COMMANDS.push({id:'internalgroups',label:'Open Internal two groups 内部两群'});
if(typeof module!=='undefined')Object.assign(module.exports,{setPresence,parseMentions,groupBoard,
 internalGroupsBoard,canSpeakInternal,postInternal,resolveResponder,claimWorkorder,sedimentConclusion});

// v19 ERP semi-auto workorders three tiers (internal only, blueprint)
const ERP_TIERS=Object.freeze(['auto','semi-auto','manual']);
state.erpWorkorders={defaultTier:'semi-auto',orders:{},seq:0,helmsmanOverride:false};
function setErpTier(tier,by){if(!ERP_TIERS.includes(tier))return{ok:false,error:'unknown_tier'};
 if(tier==='auto'&&by!=='helmsman')return{ok:false,error:'helmsman_only_full_auto'};
 state.erpWorkorders.defaultTier=tier;state.erp.workorder=tier;
 if(by==='helmsman')state.erpWorkorders.helmsmanOverride=true;
 return{ok:true,tier,by:by||null};}
function erpWorkorderOf(id){ // erp_workorder_gate: own orders only, real string title/evidence, no live-object alias
 if(typeof id!=='string'||!Object.prototype.hasOwnProperty.call(state.erpWorkorders.orders,id))return null;
 return state.erpWorkorders.orders[id];}
function createWorkorder(groupId,title,operator,tier){if(!['office','dev'].includes(groupId))return null;
 if(typeof title==='string'&&title.trim().length>200)return{ok:false,error:'title_too_long'};
 const t=cleanPersonText(title,200);if(!t||!personTextKey(t)||!operator)return null; // task_title_variant_gate
 if(!internalGroupOf(groupId).members.includes(operator))return{ok:false,error:'not_member'};
 if(Object.values(state.erpWorkorders.orders).some(o=>o.groupId===groupId&&personTextKey(o.title)===personTextKey(t)&&o.status!=='done'))
  return{ok:false,error:'duplicate_active_workorder'};
 if(tier==='auto'&&operator!=='helmsman')return{ok:false,error:'helmsman_only_full_auto'};
 const tr=ERP_TIERS.includes(tier)?tier:state.erpWorkorders.defaultTier;
 const id='WO'+(++state.erpWorkorders.seq);
 const o={id,groupId,title:t,operator,tier:tr,status:tr==='auto'?'running':'awaiting_approval',
  evidence:null,internalOnly:true,publicVisible:false,charged:false};
 state.erpWorkorders.orders[id]=o;return Object.assign({},o);}
function approveWorkorder(id,by){const o=erpWorkorderOf(id);if(!o)return null;
 if(o.tier==='auto')return{ok:false,error:'auto_no_approval_needed'};
 if(o.status!=='awaiting_approval')return{ok:false,error:'not_awaiting'};
 if(by!=='helmsman')return{ok:false,error:'helmsman_only_approval'};
 o.status='running';o.approvedBy=by;return{ok:true,id,status:o.status};}
function claimErpWorkorder(id,operator){const o=erpWorkorderOf(id);if(!o)return null;
 const cg=internalGroupOf(o.groupId);if(!cg||!cg.members.includes(operator))return{ok:false,error:'not_member'};
 if(o.status==='done')return{ok:false,error:'already_done',operator:o.operator};
 if(o.operator&&o.operator!==operator)return{ok:false,reason:'unique_operator',operator:o.operator};
 o.operator=operator;return{ok:true,id,operator};}
function completeWorkorder(id,evidence,by){const o=erpWorkorderOf(id);if(!o)return null;
 if(o.status!=='running')return{ok:false,error:'not_running'};
 if(by!==o.operator&&by!=='helmsman')return{ok:false,error:'operator_only_completion',operator:o.operator};
 if(typeof evidence==='string'&&evidence.trim().length>500)return{ok:false,error:'evidence_too_long'};
 const ev=cleanPersonText(evidence,500);
 if(!ev)return{ok:false,error:'artifact_required'};
 o.evidence=ev;o.completedBy=by;o.status='done';return{ok:true,id,status:'done',evidence:o.evidence,completedBy:by};}
function erpWorkorderBoard(){const os=Object.values(state.erpWorkorders.orders);
 return{defaultTier:state.erpWorkorders.defaultTier,tiers:ERP_TIERS.slice(),
  helmsmanOverride:state.erpWorkorders.helmsmanOverride,internalOnly:true,publicVisible:false,
  total:os.length,done:os.filter(o=>o.status==='done').length,
  awaiting:os.filter(o=>o.status==='awaiting_approval').length,
  running:os.filter(o=>o.status==='running').length,charged:false,sellable:0};}
function renderErpWorkorders(){const b=document.getElementById('erpWoBox');if(!b)return;
 const bd=erpWorkorderBoard();b.textContent='ERP工单 '+bd.defaultTier+' · total '+bd.total+' · done '+bd.done+' · awaiting '+bd.awaiting;}
if(typeof COMMANDS!=='undefined')COMMANDS.push({id:'erpworkorders',label:'Open ERP workorders ERP工单'});
if(typeof module!=='undefined')Object.assign(module.exports,{ERP_TIERS,setErpTier,createWorkorder,approveWorkorder,claimErpWorkorder,completeWorkorder,erpWorkorderBoard});

// v20: five lights + unified event layer + meeting/dev mode tied to internal two groups (blueprint)
const FIVE_LIGHTS=Object.freeze(['chat','comms','office','ledger','health']); // blueprint_alias_gate: exported constants frozen, no forged lights/modes/blueprint alignment
const MODE_GROUP=Object.freeze({meeting:'office',development:'dev'});
state.fiveLights={};FIVE_LIGHTS.forEach(id=>state.fiveLights[id]={color:'unknown',source:null,observed_at:null}); // honest: no true light source yet, never fake green
state.unifiedEvents=[];state.cockpitMode='meeting';
const LIGHT_COLORS=Object.freeze(['green','amber','red','off','unknown']);
const LIGHT_STALE_MS=300000;
function setLight(id,color,opts){if(!FIVE_LIGHTS.includes(id))return{ok:false,error:'unknown_light'};
 if(!LIGHT_COLORS.includes(color))return{ok:false,error:'unknown_color'};
 if(color==='unknown'){state.fiveLights[id]={color:'unknown',source:null,observed_at:null};return{ok:true,id,color};}
 const o=(opts&&typeof opts==='object'&&!Array.isArray(opts))?opts:{};
 const source=cleanPersonText(o.source,200)||'';
 const observed=typeof o.observed_at==='string'?o.observed_at.trim():'';
 if(!source||!evidenceTimeGate(observed))return{ok:false,error:'light_source_required',id};
 state.fiveLights[id]={color,source,observed_at:observed};return{ok:true,id,color,source,observed_at:observed};}
function fiveLightsBoard(nowIso){const now=boardNowMs(nowIso);
 const ls=FIVE_LIGHTS.map(id=>{const l=state.fiveLights[id]||{color:'unknown',source:null,observed_at:null};
  const age=l.observed_at?now-Date.parse(l.observed_at):null;
  const stale=l.color!=='unknown'&&(age===null||Number.isNaN(age)||age<0||age>LIGHT_STALE_MS);
  return{id,color:stale?'unknown':l.color,source:l.source,observed_at:l.observed_at,stale};});
 return{lights:ls,faces:['聊天','通讯','办公','账本'],allGreen:ls.every(l=>l.color==='green'),
  anyRed:ls.some(l=>l.color==='red'),anyUnknown:ls.some(l=>l.color==='unknown'),charged:false,sellable:0};}
function unifiedEventCopy(ev){return Object.assign({},ev,{payload:JSON.parse(JSON.stringify(ev.payload))});} // unified_event_alias_gate: stored events never handed out live, type never coerced
function emitUnifiedEvent(type,payload){if(typeof type!=='string')return{ok:false,error:'type_bad'};
 const t=type.trim();
 if(!t)return{ok:false,error:'empty_type'};
 if(t.length>64)return{ok:false,error:'type_too_long'};
 if(groupTextBad(t)||!personTextKey(t)||/[\u00ad\u034f\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]/.test(t))return{ok:false,error:'type_bad'}; // evidence_source_variant_gate
 let clean;
 try{const raw=JSON.stringify(payload===undefined?{}:payload,(k,v)=>{
   if(typeof v==='function'||typeof v==='symbol'||typeof v==='bigint'||v===undefined
    ||(typeof v==='number'&&!Number.isFinite(v)))throw new Error('non_json');
   return v;});
  if(raw===undefined||raw.length>8192)return{ok:false,error:'payload_bad'};
  clean=JSON.parse(raw);}catch(e){return{ok:false,error:'payload_bad'};}
 state.unifiedEventSeq=(state.unifiedEventSeq||0)+1;
 const ev={seq:state.unifiedEventSeq,type:t,payload:clean,via:'gw_bus',
  perEventDbWrite:false,realtimeTier:'polling_2min_not_realtime'};
 state.unifiedEvents.push(ev);
 if(state.unifiedEvents.length>500)state.unifiedEvents.splice(0,state.unifiedEvents.length-500);
 return{ok:true,event:unifiedEventCopy(ev)};}
function setCockpitMode(mode){if(!(typeof mode==='string'&&Object.prototype.hasOwnProperty.call(MODE_GROUP,mode)))return{ok:false,error:'unknown_mode',modes:Object.keys(MODE_GROUP)};
 state.cockpitMode=mode;const g=MODE_GROUP[mode];
 emitUnifiedEvent('mode_switch',{mode,group:g});
 return{ok:true,mode,activeGroup:g,groupsSeparate:true};}
function cockpitModeBoard(){return{mode:state.cockpitMode,activeGroup:MODE_GROUP[state.cockpitMode],
 groups:['office','dev'],groupsSeparate:true,aiMemorySeparate:true,teamPrompt:'灵魂宣言',
 fiveLights:fiveLightsBoard(),events:state.unifiedEvents.length};}
function renderFiveLights(){const b=document.getElementById('fiveLightsBox');if(!b)return;
 const bd=fiveLightsBoard();b.textContent='五灯 '+bd.lights.map(l=>l.id+':'+l.color).join(' · ')+' · mode '+state.cockpitMode;}
if(typeof COMMANDS!=='undefined')COMMANDS.push({id:'fivelights',label:'Open Five lights 五灯'});
if(typeof module!=='undefined')Object.assign(module.exports,{FIVE_LIGHTS,MODE_GROUP,setLight,fiveLightsBoard,emitUnifiedEvent,setCockpitMode,cockpitModeBoard});

// v21: blueprint review alignment (latest blueprint + internal two groups)
const BLUEPRINT_ITEMS=[
 {id:'four_systems',label:'四系统 大脑/总线/会员/驾驶舱',status:'aligned'},
 {id:'bus_evac',label:'总线撤退会员移植支付融合真会员',status:'local_ready_production_not_cut'},
 {id:'membership_in_cockpit',label:'只在驾驶舱买 地址不外露 收费关',status:'aligned'},
 {id:'hologram_jarvis',label:'全息贾维斯 中心大脑旋转永不换',status:'aligned'},
 {id:'internal_two_groups',label:'内部两群 办公群+开发群分开不混',status:'aligned'},
 {id:'mode_group_link',label:'会议→办公群 开发→开发群 记忆分开',status:'aligned'},
 {id:'five_lights_faces',label:'一门四面+五灯 事件不逐件写库',status:'aligned'},
 {id:'call_off',label:'通话 OFF_RESERVED 含管理员恒关',status:'aligned'},
 {id:'deploy_gate',label:'驾驶舱未开发完不部署',status:'aligned'}];
BLUEPRINT_ITEMS.forEach(i=>Object.freeze(i));Object.freeze(BLUEPRINT_ITEMS);
function blueprintReviewBoard(){const items=BLUEPRINT_ITEMS.map(i=>({...i}));
 return{items,total:items.length,aligned:items.filter(i=>i.status==='aligned').length,
  pending:items.filter(i=>i.status!=='aligned').map(i=>i.id),
  internalTwoGroups:true,groups:['office','dev'],groupsSeparate:true,
  modeGroup:{...MODE_GROUP},deployed:false,charged:false,sellable:0,trueNumbers:'0/118'};}
function blueprintItem(id){const i=typeof id==='string'?BLUEPRINT_ITEMS.find(x=>x.id===id):undefined;
 return i?{ok:true,...i}:{ok:false,error:'unknown_item'};}
function renderBlueprintReview(){const b=document.getElementById('blueprintBox');if(!b)return;
 const bd=blueprintReviewBoard();b.textContent='图纸对齐 '+bd.aligned+'/'+bd.total+' · pending '+bd.pending.join(',');}
if(typeof COMMANDS!=='undefined')COMMANDS.push({id:'blueprint',label:'Open Blueprint review 图纸回顾'});
if(typeof module!=='undefined')Object.assign(module.exports,{BLUEPRINT_ITEMS,blueprintReviewBoard,blueprintItem});

// v21b: internal two groups digest/ack/escalation (blueprint, groups separate never mixed)
state.groupAcks={office:{},dev:{}};state.groupDigestSeq=0;
function groupUnread(groupId,member){const g=internalGroupOf(groupId);if(!g||!g.members.includes(member))return null; // presence_source_text_gate: unread only for real members, no nonmember/prototype leak
 const ack=state.groupAcks[groupId][member]||0;
 return g.messages.filter((m,i)=>i>=ack&&m.from!==member).length;}
function ackGroup(groupId,member){const g=internalGroupOf(groupId);
 if(!g||!g.members.includes(member))return{ok:false,error:'not_member'};
 state.groupAcks[groupId][member]=g.messages.length;
 return{ok:true,groupId,member,unread:groupUnread(groupId,member)};}
function groupDigest(groupId){const g=internalGroupOf(groupId);if(!g)return null;
 const p0=g.messages.filter(m=>m.level==='P0');
 return{groupId,label:g.label,internalOnly:true,publicVisible:false,
  total:g.messages.length,p0:p0.length,pinned:p0.length,
  dailyFolded:g.messages.filter(m=>m.folded).length,
  helmsmanVisible:true,groupsSeparate:true,seq:++state.groupDigestSeq};}
function helmsmanDigest(){return{office:groupDigest('office'),dev:groupDigest('dev'),
 groupsSeparate:true,mixed:false,internalOnly:true,publicVisible:false,
 note:'两群分开汇总不混，掌舵人双群可见'};}
function escalateP0(groupId,from,text){return postInternal(groupId,from,text,{level:'P0',situation:true});}
function groupHealthBoard(){const d=helmsmanDigest();
 return{groups:['office','dev'],officeUnreadHelmsman:groupUnread('office','helmsman'),
  devUnreadHelmsman:groupUnread('dev','helmsman'),p0Total:d.office.p0+d.dev.p0,
  groupsSeparate:true,call:'off_reserved',charged:false,sellable:0,deployed:false};}
function renderGroupDigest(){const b=document.getElementById('groupDigestBox');if(!b)return;
 const d=helmsmanDigest();b.textContent='内部两群摘要 办公群 msgs '+d.office.total+' P0 '+d.office.p0
  +' · 开发群 msgs '+d.dev.total+' P0 '+d.dev.p0+' · 分开不混';}
if(typeof COMMANDS!=='undefined')COMMANDS.push({id:'groupdigest',label:'Open Group digest 内部两群摘要'});
if(typeof module!=='undefined')Object.assign(module.exports,{groupUnread,ackGroup,groupDigest,helmsmanDigest,escalateP0,groupHealthBoard});


// v22: admin entry + honest weather + BYO-Key session wording + internal two-group search (blueprint, LIUDI090 deviations)
state.weather={tempC:null,source:'not_wired',wired:false};
const WEATHER_MAX_AGE_MS=3*3600*1000;const WEATHER_FUTURE_SKEW_MS=5*60*1000;
function weatherFresh(obsMs,nowMs){const now=Number.isFinite(nowMs)?nowMs:Date.now();
 return Number.isFinite(obsMs)&&obsMs<=now+WEATHER_FUTURE_SKEW_MS&&now-obsMs<=WEATHER_MAX_AGE_MS;}
function setWeatherManual(tempC){const t=tempC;
 if(typeof t!=='number'||!Number.isFinite(t)||t<-60||t>60)return{ok:false,error:'bad_temp'};
 state.weather={tempC:t,source:'manual',wired:false,observedAt:new Date().toISOString()};
 return{ok:true,tempC:t,source:'manual',wired:false,note:'天气未接数据源，手动值明标'};}
function applyWeather(payload){const plain=payload&&typeof payload==='object'&&!Array.isArray(payload); // weather_source_text_gate: plain payload only, source/labels real text no control-forge
 const t=plain?payload.temp_c:NaN;
 const src=plain?cleanPersonText(payload.source,200):null;
 const obs=plain?cleanPersonText(payload.observed_at,64):null;
 const obsMs=obs?Date.parse(obs):NaN;
 if(!plain||typeof t!=='number'||!Number.isFinite(t)||t<-60||t>60
  ||!src||!obs||!weatherFresh(obsMs)){
  state.weather={tempC:null,source:'not_wired',wired:false,observedAt:null};
  renderWeather();
  return{ok:false,display:'--°',wired:false,honestPlaceholder:true};}
 const cleanLabel=v=>cleanPersonText(v,200);
 state.weather={tempC:t,source:src,wired:true,
  observedAt:obs,city:cleanLabel(payload.city),attribution:cleanLabel(payload.attribution)};
 renderWeather();
 return{ok:true,display:t+'°',wired:true,source:state.weather.source,observedAt:state.weather.observedAt};}
async function loadWeather(city,fetchImpl){const f=fetchImpl===undefined?(typeof fetch!=='undefined'?fetch:null):fetchImpl;
 const c=cleanPersonText(city,100);if(!c)return applyWeather(null);
 if(typeof f!=='function')return applyWeather(null);
 try{const r=await f('/cockpit/api/weather?city='+encodeURIComponent(c));
  if(!r||!r.ok)return applyWeather(null);
  return applyWeather(await r.json());}
 catch(e){return applyWeather(null);}}
function weatherBoard(nowMs){const w=state.weather;
 const obsMs=w.observedAt?Date.parse(w.observedAt):NaN;
 const stale=w.tempC!==null&&!weatherFresh(obsMs,nowMs);
 if(stale)return{tempC:null,source:'not_wired',wired:false,display:'--°',
  honestPlaceholder:true,stale:true,observedAt:w.observedAt||null};
 return{tempC:w.tempC,source:w.source,wired:w.wired,
  display:w.tempC===null?'--°':w.tempC+'°',
  honestPlaceholder:w.tempC===null,stale:false,observedAt:w.observedAt||null};}
function adminEntryBoard(){const s=adminSuperset();
 return{entry:true,sameInterface:true,sameFlow:true,superset:s.superset,missing:s.missing,
  userFeatures:USER_FEATURES.slice(),adminExtras:ADMIN_EXTRAS.slice(),
  call:'off_reserved',callForAdmin:false,charged:false,sellable:0,
  note:'管理员超集同界面亲用，通话含管理员恒关'};}
function byoKeySessionNote(){return{sessionOnly:true,persisted:false,layer:'user',
 sentToBus:false,set:state.byoKey.set,masked:state.byoKey.masked||'',kind:state.byoKey.kind||null,model:state.byoKey.model||null,
 note:'钥匙仅本会话存用户层，刷新即丢，永不进总线'};}
function groupSearch(groupId,query){const g=internalGroupOf(groupId);if(!g)return null;
 if(typeof query!=='string')return{ok:false,error:'query_bad'};const q=personTextKey(query);if(!q)return{ok:false,error:'empty_query'}; // query_variant_gate
 if(q.length>100||/[\u0000-\u001f\u007f]/.test(q))return{ok:false,error:'query_bad'};
 const hits=g.messages.filter(m=>personTextKey(String(m.text||'')).includes(q))
  .map(m=>({from:m.from,text:m.text,level:m.level||'daily',pinned:!!m.pinned}));
 return{ok:true,groupId,query:q,hits,count:hits.length,groupsSeparate:true,
  mixed:false,internalOnly:true,publicVisible:false};}
function renderAdminEntry(){const b=document.getElementById('adminEntryBox');if(!b)return;
 const bd=adminEntryBoard();b.textContent='管理员入口 超集 '+bd.superset+' · 同界面亲用 · call '+bd.call;}
function renderWeather(){if(typeof document==='undefined')return{ok:false,error:'no_document'};
 const bd=weatherBoard();const b=document.getElementById('weatherBox');
 if(b)b.textContent='天气 '+bd.display+' · source '+bd.source+' · wired '+bd.wired+(!bd.stale&&state.weather.observedAt?' · observed '+state.weather.observedAt:'')+(!bd.stale&&state.weather.attribution?' · '+state.weather.attribution:'');
 const top=document.getElementById('weather');if(top){top.textContent=bd.display;top.title=bd.wired?bd.source+' · '+state.weather.observedAt:'天气真源未接';}
 return{ok:true,display:bd.display,wired:bd.wired};}
if(typeof COMMANDS!=='undefined')COMMANDS.push({id:'adminentry',label:'Open Admin entry 管理员入口'});
if(typeof module!=='undefined')Object.assign(module.exports,{setWeatherManual,weatherBoard,applyWeather,loadWeather,adminEntryBoard,byoKeySessionNote,groupSearch});


// v23: internal two-group pin/relay/export (blueprint: office+dev separate, helmsman sees both, no relay through helmsman)
function groupIndexGate(g,index){return Number.isSafeInteger(index)&&index>=0&&index<g.messages.length?g.messages[index]:null;} // group_index_gate: message index only real safe integer, no string/object/'length' coercion
function pinGroupMessage(groupId,index,by){
 const g=internalGroupOf(groupId);if(!g)return null;
 const m=groupIndexGate(g,index);if(!m)return{ok:false,error:'no_message'};
 if(!g.members.includes(by))return{ok:false,error:'not_member'};
 m.pinned=true;m.pinnedBy=by;
 return{ok:true,groupId,index,pinned:true,groupsSeparate:true,internalOnly:true};}
function unpinGroupMessage(groupId,index,by){
 const g=internalGroupOf(groupId);if(!g)return null;
 const m=groupIndexGate(g,index);if(!m)return{ok:false,error:'no_message'};
 if(!g.members.includes(by))return{ok:false,error:'not_member'};
 if(m.level==='P0'&&by!=='helmsman')return{ok:false,error:'p0_pin_helmsman_only',pinned:true};
 m.pinned=false;delete m.pinnedBy;
 return{ok:true,groupId,index,pinned:false};}
function pinnedGroupMessages(groupId){
 const g=internalGroupOf(groupId);if(!g)return null;
 return{ok:true,groupId,pinned:g.messages.filter(m=>m.pinned).map(m=>({from:m.from,text:m.text,level:m.level||'daily'})),
  groupsSeparate:true,mixed:false,internalOnly:true,publicVisible:false};}
function relayGroupDigest(fromGroup,toGroup,by){
 if(!['office','dev'].includes(fromGroup)||!['office','dev'].includes(toGroup))return null;
 if(fromGroup===toGroup)return{ok:false,error:'same_group'};
 if(by!=='deeprhys')return{ok:false,error:'chair_dispatch_only',helmsmanRelay:false};
 const d=groupDigest(fromGroup);
 const text='['+fromGroup+'摘要] msgs '+d.total+' P0 '+d.p0+' pinned '+d.pinned;
 const r=postInternal(toGroup,by,text,{situation:true,level:'deviation',dispatch:true});
 if(!r||r.ok===false)return r;
 return{ok:true,fromGroup,toGroup,relayed:true,originalMixed:false,groupsSeparate:true,
  helmsmanRelay:false,internalOnly:true,publicVisible:false,digest:d};}
function exportInternalGroup(groupId,by){
 const g=internalGroupOf(groupId);if(!g)return null;
 if(!g.members.includes(by))return{ok:false,error:'not_member'};
 return{ok:true,groupId,label:g.label,internalOnly:true,publicVisible:false,
  members:g.members.slice(),count:g.messages.length,
  messages:g.messages.map(m=>({from:m.from,text:m.text,level:m.level||'daily',pinned:!!m.pinned})),
  call:'off_reserved',charged:false,sellable:0,deployed:false};}
function renderGroupPins(){const b=document.getElementById('groupPinsBox');if(!b)return;
 const o=pinnedGroupMessages('office'),d=pinnedGroupMessages('dev');
 b.textContent='内部两群置顶 办公群 '+o.pinned.length+' · 开发群 '+d.pinned.length+' · 分开不混 · 不经掌舵人转话';}
if(typeof COMMANDS!=='undefined')COMMANDS.push({id:'grouppins',label:'Open Group pins 内部两群置顶'});
if(typeof module!=='undefined')Object.assign(module.exports,{pinGroupMessage,unpinGroupMessage,pinnedGroupMessages,relayGroupDigest,exportInternalGroup});


// v24: internal two-group threads + mention inbox (blueprint: office+dev separate, @点名可回话, helmsman sees both, no relay)
state.mentionRead=state.mentionRead||{};
function replyGroupMessage(groupId,index,by,text,opts){
 const g=internalGroupOf(groupId);if(!g)return null;
 const parent=groupIndexGate(g,index);if(!parent)return{ok:false,error:'no_message'};
 if(!g.members.includes(by))return{ok:false,error:'not_member'};
 const t=typeof text==='string'?text.trim():'';if(!t)return{ok:false,error:'empty_text'};
 if(t.length>2000)return{ok:false,error:'text_too_long'};
 if(groupTextBad(t)||!personTextKey(t))return{ok:false,error:'text_bad'}; // group_text_variant_gate
 const o=opts||{};
 const mentioned=(parent.mentions||parseMentions(parent.text)).includes(by);
 const gate=canSpeakInternal(groupId,by,{_parentMentioned:mentioned,_replyOnly:true,
  level:o.level,situation:o.situation,dispatch:o.dispatch===true&&by==='deeprhys'});
 if(!gate.ok)return{ok:false,error:gate.reason,reason:gate.reason,groupId,from:by};
 const msg={from:by,text:t,level:'daily',replyTo:index,threadRoot:(parent.threadRoot!==undefined?parent.threadRoot:index)};
 g.messages.push(msg);
 return{ok:true,groupId,index:g.messages.length-1,replyTo:index,threadRoot:msg.threadRoot,
  groupsSeparate:true,mixed:false,internalOnly:true,publicVisible:false};}
function groupThread(groupId,rootIndex){
 const g=internalGroupOf(groupId);if(!g)return null;
 if(!groupIndexGate(g,rootIndex))return{ok:false,error:'no_message'};
 const items=g.messages.map((m,i)=>({index:i,from:m.from,text:m.text,replyTo:m.replyTo,threadRoot:m.threadRoot}))
  .filter(m=>m.index===rootIndex||m.threadRoot===rootIndex);
 return{ok:true,groupId,rootIndex,items,count:items.length,groupsSeparate:true,mixed:false,internalOnly:true};}
function mentionInbox(member){ // mention_boundary_gate: real members only, alias mentions land in inbox
 if(!['helmsman','deeprhys','liudi'].includes(member))return{ok:false,error:'unknown_member',member:typeof member==='string'?member:null,items:[],count:0,unread:0,groupsSeparate:true,mixed:false,internalOnly:true,publicVisible:false,helmsmanRelay:false};
 const out=[];
 for(const gid of ['office','dev']){
  const g=internalGroupOf(gid);if(!g.members.includes(member))continue;
  g.messages.forEach((m,i)=>{
   if((m.mentions||parseMentions(m.text)).includes(member)){
    const key=gid+':'+i;
    out.push({groupId:gid,index:i,from:m.from,text:m.text,read:!!state.mentionRead[member+':'+key]});
   }});
 }
 return{ok:true,member,items:out,count:out.length,unread:out.filter(x=>!x.read).length,
  groupsSeparate:true,mixed:false,internalOnly:true,publicVisible:false,helmsmanRelay:false};}
function markMentionRead(member,groupId,index){
 const g=internalGroupOf(groupId);if(!g)return null;
 if(!g.members.includes(member))return{ok:false,error:'not_member'};
 if(!groupIndexGate(g,index))return{ok:false,error:'no_message'};
 state.mentionRead[member+':'+groupId+':'+index]=true;
 return{ok:true,member,groupId,index,read:true,unread:mentionInbox(member).unread};}
function renderGroupThreads(){const b=document.getElementById('groupThreadsBox');if(!b)return;
 const h=mentionInbox('helmsman');
 b.textContent='内部两群话题串 掌舵人@提及 '+h.count+' 未读 '+h.unread+' · 分开不混 · @点名可回话';}
if(typeof COMMANDS!=='undefined')COMMANDS.push({id:'groupthreads',label:'Open Group threads 内部两群话题串'});
if(typeof module!=='undefined')Object.assign(module.exports,{replyGroupMessage,groupThread,mentionInbox,markMentionRead});


// v25: internal two-group ack receipts + presence heartbeat + unacked P0 board
// (blueprint: office+dev separate, helmsman sees both, no relay via helmsman)
state.groupAcks=state.groupAcks||{};
state.presenceBeat=state.presenceBeat||{};
function ackGroupMessage(groupId,index,by){
 const g=internalGroupOf(groupId);if(!g)return null;
 if(!g.members.includes(by))return{ok:false,error:'not_member'};
 if(!groupIndexGate(g,index))return{ok:false,error:'no_message'};
 const key=groupId+':'+index;
 state.groupAcks[key]=state.groupAcks[key]||{};
 state.groupAcks[key][by]=true;
 const ackedBy=g.members.filter(m=>state.groupAcks[key][m]);
 return{ok:true,groupId,index,by,ackedBy,pending:g.members.filter(m=>!state.groupAcks[key][m]),
  allAcked:ackedBy.length===g.members.length,groupsSeparate:true,mixed:false,
  internalOnly:true,publicVisible:false,helmsmanRelay:false};}
function unackedP0Board(){
 const out=[];
 for(const gid of ['office','dev']){
  const g=internalGroupOf(gid);
  g.messages.forEach((m,i)=>{
   if(m.level!=='P0')return;
   const acks=state.groupAcks[gid+':'+i]||{};
   const pending=g.members.filter(x=>x!==m.from&&!acks[x]);
   if(pending.length)out.push({groupId:gid,index:i,from:m.from,text:m.text,pending});
  });}
 return{ok:true,items:out,count:out.length,groupsSeparate:true,mixed:false,
  internalOnly:true,publicVisible:false,helmsmanRelay:false};}
const PRESENCE_LIGHTS=Object.freeze({online:'🟢',busy:'🟡',offline:'🔴',unknown:'⚪'});
function renderPresenceLights(){
 if(typeof document==='undefined')return{ok:false,error:'no_document'};
 let updated=0;
 document.querySelectorAll('.memberList li[data-member]').forEach(li=>{
  const p=state.presence[li.dataset.member]||'unknown';
  li.textContent=li.textContent.replace(/^[🟢🟡🔴⚪]\s*/,PRESENCE_LIGHTS[p]+' ');updated++;});
 return{ok:true,updated};}
function presenceHeartbeat(member,nowMs,evidence){
 if(!(typeof member==='string'&&Object.prototype.hasOwnProperty.call(state.presence,member)))return{ok:false,error:'unknown_member'};
 const t=nowMs;if(typeof t!=='number'||!Number.isFinite(t)||t<=0)return{ok:false,error:'bad_time'}; // presence_time_type_gate: real numeric ms only, no coerced heartbeat/stale mutation
 const ev=(evidence&&typeof evidence==='object'&&!Array.isArray(evidence))?evidence:{};
 const source=cleanPersonText(ev.source,200)||'';
 const observed_at=typeof (ev.observed_at||ev.observedAt)==='string'?(ev.observed_at||ev.observedAt).trim():'';
 const ts=Date.parse(observed_at);
 if(!source||!evidenceTimeGate(observed_at)||ts!==t)return{ok:false,error:'presence_heartbeat_source_required'};
 if(state.presenceBeat[member]!==undefined&&t<state.presenceBeat[member])return{ok:false,error:'stale_heartbeat'};
 state.presenceBeat[member]=t;state.presenceEvidence=state.presenceEvidence||{};
 state.presenceEvidence[member]={source,observed_at};
 if(state.presence[member]!=='busy')state.presence[member]='online';
 renderPresenceLights();
 return{ok:true,member,at:t,presence:state.presence[member],source,observed_at};}
function presenceStaleBoard(nowMs,staleMs){
 const t=nowMs;if(typeof t!=='number'||!Number.isFinite(t)||t<=0)return{ok:false,error:'bad_time'};
 const s=staleMs===undefined?120000:staleMs;if(typeof s!=='number'||!Number.isFinite(s)||s<=0||s>86400000)return{ok:false,error:'bad_stale_window'};
 const members=['helmsman','deeprhys','liudi'].map(m=>{
  const beat=state.presenceBeat[m];
  const age=beat===undefined?null:t-beat;
  const stale=beat===undefined||!Number.isFinite(t)||age>s||age<-s;
  if(stale){state.presence[m]='unknown';if(state.presenceEvidence)delete state.presenceEvidence[m];}
  return{member:m,presence:state.presence[m],lastBeat:beat===undefined?null:beat,
   ageMs:age,stale};});
 renderPresenceLights();
 return{ok:true,members,staleCount:members.filter(x=>x.stale).length,
  groups:['office','dev'],groupsSeparate:true,internalOnly:true,publicVisible:false};}
function renderGroupAcks(){const b=document.getElementById('groupAcksBox');if(!b)return;
 const p=unackedP0Board();
 b.textContent='内部两群回执 未确认P0 '+p.count+' · 分开不混 · 不经掌舵人转话';}
if(typeof COMMANDS!=='undefined')COMMANDS.push({id:'groupacks',label:'Open Group acks 内部两群回执'});
if(typeof module!=='undefined')Object.assign(module.exports,{ackGroupMessage,unackedP0Board,presenceHeartbeat,presenceStaleBoard,renderPresenceLights,PRESENCE_LIGHTS});


// v26: internal two-group duty handover + quiet hours (P0 breaks through)
// (blueprint: office+dev separate, helmsman sees both, no relay via helmsman)
state.groupQuiet=state.groupQuiet||{};
state.dutyLog=state.dutyLog||[];
state.dutyHolder=state.dutyHolder||'deeprhys';
function groupTimeGate(v){return typeof v==='number'&&Number.isFinite(v)&&v>0&&v<=Date.now()+EVIDENCE_FUTURE_SKEW_MS;}
function groupTextBad(t){return /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(t);} // group_board_alias_gate: boards return copies, control text rejected
function setGroupQuiet(groupId,by,untilMs,nowMs){
 const g=internalGroupOf(groupId);if(!g)return null;
 if(!g.members.includes(by))return{ok:false,error:'not_member'};
 const u=untilMs,n=nowMs;
 if(typeof u!=='number'||!Number.isFinite(u)||!groupTimeGate(n)||u<=n)return{ok:false,error:'bad_window'};
 if(u-n>12*3600*1000)return{ok:false,error:'quiet_too_long',maxMs:12*3600*1000};
 const cur=state.groupQuiet[groupId];
 if(cur&&cur.until>n&&cur.by!==by&&by!=='helmsman')return{ok:false,error:'quiet_owned',by:cur.by};
 state.groupQuiet[groupId]={by,until:u,setAt:n};
 return{ok:true,groupId,by,until:u,quiet:true,p0BreaksThrough:true,
  groupsSeparate:true,mixed:false,internalOnly:true,publicVisible:false,helmsmanRelay:false};}
function clearGroupQuiet(groupId,by){
 const g=internalGroupOf(groupId);if(!g)return null;
 if(!g.members.includes(by))return{ok:false,error:'not_member'};
 const cur=state.groupQuiet[groupId];
 if(cur&&cur.by!==by&&by!=='helmsman')return{ok:false,error:'quiet_owned',by:cur.by};
 delete state.groupQuiet[groupId];
 return{ok:true,groupId,by,quiet:false,groupsSeparate:true,mixed:false,internalOnly:true};}
function shouldNotifyGroup(groupId,level,nowMs){
 const g=internalGroupOf(groupId);if(!g)return null;
 if(!groupTimeGate(nowMs))return{ok:false,error:'bad_time'};
 const q=state.groupQuiet[groupId];
 const quiet=!!(q&&nowMs<q.until);
 const notify=!quiet||level==='P0';
 return{ok:true,groupId,level:level||'daily',quiet,notify,
  reason:notify?(quiet?'p0_breaks_quiet':'normal'):'quiet_hours',
  groupsSeparate:true,mixed:false,internalOnly:true,publicVisible:false};}
function groupQuietBoard(nowMs){
 if(!groupTimeGate(nowMs))return{ok:false,error:'bad_time'};
 const n=nowMs;
 const groups=['office','dev'].map(gid=>{
  const q=state.groupQuiet[gid];
  return{groupId:gid,quiet:!!(q&&n<q.until),until:q?q.until:null,by:q?q.by:null};});
 return{ok:true,groups,quietCount:groups.filter(x=>x.quiet).length,
  p0BreaksThrough:true,groupsSeparate:true,mixed:false,internalOnly:true,
  publicVisible:false,helmsmanRelay:false};}
function handoverDuty(from,to,note,nowMs){
 const members=['helmsman','deeprhys','liudi'];
 if(!members.includes(from)||!members.includes(to))return{ok:false,error:'unknown_member'};
 if(from===to)return{ok:false,error:'same_member'};
 if(state.dutyHolder!==from)return{ok:false,error:'not_holder',holder:state.dutyHolder};
 const t=typeof note==='string'?note.trim():'';if(!t)return{ok:false,error:'empty_note'};
 if(t.length>500)return{ok:false,error:'note_too_long'};
 if(groupTextBad(t)||!personTextKey(t))return{ok:false,error:'note_bad'}; // group_text_variant_gate
 const at=nowMs;if(!groupTimeGate(at))return{ok:false,error:'bad_time'};
 if(state.dutyLog.length>=500)return{ok:false,error:'duty_log_full'};
 const lastDuty=state.dutyLog[state.dutyLog.length-1];
 if(lastDuty&&at<=lastDuty.at)return{ok:false,error:'stale_handover',holder:state.dutyHolder};
 const entry={from,to,note:t,at,groups:['office','dev'],unackedP0:unackedP0Board().count};
 state.dutyLog.push(entry);state.dutyHolder=to;
 return{ok:true,from,to,holder:to,at,unackedP0:entry.unackedP0,
  groupsSeparate:true,mixed:false,internalOnly:true,publicVisible:false,helmsmanRelay:false};}
function dutyBoard(){
 return{ok:true,holder:state.dutyHolder,log:state.dutyLog.map(x=>Object.assign({},x,{groups:x.groups.slice()})),
  count:state.dutyLog.length,groups:['office','dev'],
  groupsSeparate:true,mixed:false,internalOnly:true,publicVisible:false,helmsmanRelay:false,
  call:'off_reserved',charged:false,sellable:0,deployed:false};}
function renderGroupDuty(){const b=document.getElementById('groupDutyBox');if(!b)return;
 const d=dutyBoard();
 b.textContent='内部两群值班 '+d.holder+' · 交接 '+d.count+' 次 · 静默P0穿透 · 分开不混';}
if(typeof COMMANDS!=='undefined')COMMANDS.push({id:'groupduty',label:'Open Group duty 内部两群值班交接'});
if(typeof module!=='undefined')Object.assign(module.exports,{setGroupQuiet,clearGroupQuiet,shouldNotifyGroup,groupQuietBoard,handoverDuty,dutyBoard});

// v27: internal two-group announcements + decision board
// (blueprint: office+dev separate, helmsman sees both, no relay via helmsman)
state.groupAnnounce=state.groupAnnounce||{office:[],dev:[]};
state.groupDecisions=state.groupDecisions||[];
function postGroupAnnouncement(groupId,by,text,nowMs){
 const g=internalGroupOf(groupId);if(!g)return null;
 if(!g.members.includes(by))return{ok:false,error:'not_member'};
 if(!['helmsman','deeprhys'].includes(by))return{ok:false,error:'announce_chair_only'};
 const t=typeof text==='string'?text.trim():'';if(!t)return{ok:false,error:'empty_text'};
 if(t.length>2000)return{ok:false,error:'text_too_long'};
 if(groupTextBad(t)||!personTextKey(t))return{ok:false,error:'text_bad'}; // group_text_variant_gate
 const at=nowMs;if(!groupTimeGate(at))return{ok:false,error:'bad_time'};
 if(state.groupAnnounce[groupId].length>=500)return{ok:false,error:'announce_log_full'};
 if(state.groupAnnounce[groupId].some(a=>a.by===by&&personTextKey(a.text)===personTextKey(t)))return{ok:false,error:'duplicate_announcement'}; // group_text_variant_gate
 const entry={groupId,by,text:t,at,ackedBy:[by]};
 state.groupAnnounce[groupId].push(entry);
 return{ok:true,groupId,index:state.groupAnnounce[groupId].length-1,by,at,
  pending:g.members.filter(m=>m!==by),groupsSeparate:true,mixed:false,
  internalOnly:true,publicVisible:false,helmsmanRelay:false};}
function ackGroupAnnouncement(groupId,index,by){
 const g=internalGroupOf(groupId);if(!g)return null;
 if(!g.members.includes(by))return{ok:false,error:'not_member'};
 const a=Number.isInteger(index)&&index>=0?state.groupAnnounce[groupId][index]:undefined;if(!a)return{ok:false,error:'no_announcement'};
 if(!a.ackedBy.includes(by))a.ackedBy.push(by);
 return{ok:true,groupId,index,by,ackedBy:a.ackedBy.slice(),
  pending:g.members.filter(m=>!a.ackedBy.includes(m)),
  allAcked:a.ackedBy.length===g.members.length,groupsSeparate:true,mixed:false,
  internalOnly:true,publicVisible:false,helmsmanRelay:false};}
function groupAnnouncementBoard(){
 const groups=['office','dev'].map(gid=>({groupId:gid,
  items:state.groupAnnounce[gid].map((a,i)=>({index:i,by:a.by,text:a.text,at:a.at,
   pending:internalGroupOf(gid).members.filter(m=>!a.ackedBy.includes(m))}))}));
 return{ok:true,groups,total:groups.reduce((s,x)=>s+x.items.length,0),
  groupsSeparate:true,mixed:false,internalOnly:true,publicVisible:false,helmsmanRelay:false};}
function recordGroupDecision(groupId,by,text,nowMs){
 const g=internalGroupOf(groupId);if(!g)return null;
 if(!g.members.includes(by))return{ok:false,error:'not_member'};
 const t=typeof text==='string'?text.trim():'';if(!t)return{ok:false,error:'empty_text'};
 if(t.length>2000)return{ok:false,error:'text_too_long'};
 if(groupTextBad(t)||!personTextKey(t))return{ok:false,error:'text_bad'}; // group_text_variant_gate
 const at=nowMs;if(!groupTimeGate(at))return{ok:false,error:'bad_time'};
 if(state.groupDecisions.length>=500)return{ok:false,error:'decision_log_full'};
 if(state.groupDecisions.some(d=>d.groupId===groupId&&personTextKey(d.text)===personTextKey(t)&&!d.written))return{ok:false,error:'duplicate_pending_decision'}; // group_text_variant_gate
 const entry={groupId,by,text:t,at,status:'pending_brain_write',written:false};
 state.groupDecisions.push(entry);
 return{ok:true,groupId,index:state.groupDecisions.length-1,by,at,
  status:entry.status,written:false,groupsSeparate:true,mixed:false,
  internalOnly:true,publicVisible:false,helmsmanRelay:false};}
function groupDecisionBoard(){
 return{ok:true,items:state.groupDecisions.map(x=>Object.assign({},x)),count:state.groupDecisions.length,
  pendingBrainWrite:state.groupDecisions.filter(d=>!d.written).length,
  groupsSeparate:true,mixed:false,internalOnly:true,publicVisible:false,
  helmsmanRelay:false,call:'off_reserved',charged:false,sellable:0,deployed:false};}
function renderGroupAnnounce(){const b=document.getElementById('groupAnnounceBox');if(!b)return;
 const a=groupAnnouncementBoard(),d=groupDecisionBoard();
 b.textContent='内部两群公告 '+a.total+' · 决策 '+d.count+' 待入脑 '+d.pendingBrainWrite+' · 分开不混';}
if(typeof COMMANDS!=='undefined')COMMANDS.push({id:'groupannounce',label:'Open Group announce 内部两群公告决策'});
if(typeof module!=='undefined')Object.assign(module.exports,{postGroupAnnouncement,ackGroupAnnouncement,groupAnnouncementBoard,recordGroupDecision,groupDecisionBoard});
COMMANDS.forEach(c=>Object.freeze(c));Object.freeze(COMMANDS); // command_palette_alias_gate: palette commands frozen after all registrations, no forged/renamed commands
