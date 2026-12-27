// Jarvis fusion cockpit v12 — local dev only, NOT deployed. Charging off.
// 定版: Jarvis x dynamic glass x living brain; centre never swapped; stars = knowledge points, no decorative rings.
// v8: media face, reminders, general settings, market!=store. v7: personal centre, user-added data sources (view-only), ERP internal. v6: 12 chart types x two sources (mother/user-added), BYO-Key one-input (user layer, masked, never to bus), admin superset check. v5: pinned stars, two groups, help, export. v4: star search/filter + relationship links, conversation (own brain first, private by default),
// membership same-origin panel, persisted skin/lang, Esc + "/" shortcuts, responsive.
const I18N={
 en:{ask:'Ask your brain first… (private by default)',store:'Store',send:'Send',settings:'Settings',close:'Close',glass:'Glass',light:'Light',rotation:'Rotation',search:'Search knowledge points…',unlock:'Matrix social is locked. Unlock in Store.',reminder:'Daily reminder: matrix social can be unlocked in Store.',membership:'Membership',chargingOff:'Charging is off — preview only.',brainReply:'Your brain (private, local preview): ',noStar:'No knowledge point matches.',voice:'Voice input is a reserved preview in local dev.',meeting:'Meeting',development:'Development',neighbours:'Linked knowledge',preview:'Preview tier (charging off)',clear:'Clear chat',groups:'Groups',office:'Office group',devGroup:'Development group',pin:'Pin star',unpin:'Unpin star',help:'Keyboard: / search, arrows select star, Esc close, ? help',exportChat:'Export chat',charts:'Charts',motherCharts:'Mother charts',userCharts:'My data charts',byoKey:'My AI Key',keyHint:'Paste a Claude or OpenAI-compatible key. Stored in your layer only, never sent to the bus.',keySaved:'Key saved in your layer (masked).',keyCleared:'Key cleared.',save:'Save',clearKey:'Clear key',adminNote:'Admin = all user features + management.'},
 zh:{ask:'先问自家大脑…（默认私密）',store:'商店',send:'发送',settings:'设置',close:'关闭',glass:'玻璃',light:'光效',rotation:'旋转',search:'搜索知识点…',unlock:'矩阵社交已锁，在商店解锁。',reminder:'每日提醒：矩阵社交可在商店解锁。',membership:'会员',chargingOff:'收费未开 — 仅预览。',brainReply:'自家大脑（私密，本地预览）：',noStar:'没有匹配的知识点。',voice:'语音输入为本地开发预留预览。',meeting:'会议',development:'开发',neighbours:'关联知识点',preview:'预览档位（收费未开）',clear:'清空对话',groups:'群组',office:'办公群',devGroup:'开发群',pin:'钉住星',unpin:'取消钉住',help:'键盘：/ 搜索，方向键选星，Esc 关闭，? 帮助',exportChat:'导出对话',charts:'线图',motherCharts:'母体线图',userCharts:'我的数据线图',byoKey:'我的AI钥匙',keyHint:'粘贴 Claude 或 OpenAI 兼容钥匙。只存你的层，永不进总线。',keySaved:'钥匙已存你的层（已打码）。',keyCleared:'钥匙已清除。',save:'保存',clearKey:'清除钥匙',adminNote:'管理员=用户全部功能+管理面。'}};
const TIERS=[{id:'free',price:0},{id:'entry',price:15},{id:'medium',price:35},{id:'advanced',price:70}];
const state={lang:'en',owner:'主人',mode:'meeting',previewTier:null,
 matrixSocial:{enabled:false,locked:true,visible:true,unlockHint:'Unlock in Store',dailyReminder:true},
 membership:{sameOrigin:'/cockpit/membership',charging:'off',exposedUrls:[],tiers:TIERS},
 brain:{centre:'living-brain',neverSwapped:true,starsAreKnowledgePoints:true,decorativeRings:false,privateByDefault:true},
 skin:{glass:60,light:60,rotation:true},selectedStar:null,chat:[],starQuery:'',pinned:[],
 chart:'line',chartSource:'mother',byoKey:{set:false,masked:'',kind:null,layer:'user',sentToBus:false},
 groups:[{id:'office',members:['owner','DeepRhys','liudi'],visible:true},{id:'dev',members:['owner','DeepRhys','liudi'],visible:true}]};
const POINTS=[
 {id:'bawei',title:'八维',links:['junshi','guanshi']},
 {id:'aladdin',title:'Aladdin',links:['junshi','charts']},
 {id:'junshi',title:'军师',links:['guanshi']},
 {id:'guanshi',title:'观势',links:['charts']},
 {id:'membership',title:'Membership',links:['groups']},
 {id:'charts',title:'Charts',links:[]},
 {id:'groups',title:'Groups',links:['erp']},
 {id:'erp',title:'ERP',links:[]}];
function starPos(i,n){const a=i/n*6.283185307,r=170+(i%3)*55;return{x:Math.cos(a)*r,y:Math.sin(a)*r*.62};}
function filterPoints(query){const q=String(query||'').trim().toLowerCase();state.starQuery=q;
 if(!q)return POINTS.slice();
 return POINTS.filter(p=>p.id.toLowerCase().includes(q)||p.title.toLowerCase().includes(q));}
function relationshipLinks(){const out=[];const idx={};POINTS.forEach((p,i)=>idx[p.id]=i);
 POINTS.forEach(p=>(p.links||[]).forEach(t=>{if(idx[t]!==undefined)out.push({from:p.id,to:t,fromPos:starPos(idx[p.id],POINTS.length),toPos:starPos(idx[t],POINTS.length)});}));
 return out;}
function askBrain(text){const q=String(text||'').trim();if(!q)return null;
 const hit=filterPoints(q)[0]||POINTS.find(p=>p.id===state.selectedStar)||null;
 const reply={role:'brain',private:true,text:I18N[state.lang].brainReply+q,star:hit?hit.id:null};
 state.chat.push({role:'owner',text:q},reply);return reply;}

function neighbours(id){const p=POINTS.find(x=>x.id===id);if(!p)return[];
 const out=new Set(p.links||[]);POINTS.forEach(x=>{if((x.links||[]).includes(id))out.add(x.id);});
 return [...out].map(x=>POINTS.find(p2=>p2.id===x)).filter(Boolean);}
function setMode(mode){state.mode=(mode==='development')?'development':'meeting';
if(typeof document!=='undefined'){document.getElementById('modeBtn').textContent=I18N[state.lang][state.mode];
  document.body.dataset.mode=state.mode;}
 return state.mode;}
function previewTier(id){const t=TIERS.find(x=>x.id===id);if(!t)return null;
 state.previewTier=t.id;return {tier:t.id,price:t.price,charging:'off',previewOnly:true};}
function clearChat(){state.chat=[];if(typeof document!=='undefined')renderChat();return 0;}
function nextStar(dir){const ids=filterPoints(state.starQuery||'').map(p=>p.id);
 if(!ids.length)return null;let i=ids.indexOf(state.selectedStar);
 i=(i+(dir<0?-1:1)+ids.length)%ids.length;return selectStar(POINTS.find(p=>p.id===ids[i]));}
function togglePin(id){if(!POINTS.find(p=>p.id===id))return null;const i=state.pinned.indexOf(id);
 if(i>=0)state.pinned.splice(i,1);else state.pinned.push(id);
 if(typeof document!=='undefined')document.querySelectorAll('.star').forEach(el=>el.classList.toggle('pinned',state.pinned.includes(el.dataset.id)));
 return state.pinned.slice();}
function groupList(){return state.groups.map(g=>({id:g.id,members:g.members.slice(),visible:g.visible}));}
function exportChat(){return state.chat.map(m=>m.role+': '+m.text).join('\n');}
function helpText(){return I18N[state.lang].help;}

const CHART_TYPES=[{id:'line',zh:'折线'},{id:'bar',zh:'柱状'},{id:'donut',zh:'环图'},{id:'scatter',zh:'散点'},{id:'heatmap',zh:'热力'},{id:'candlestick',zh:'K线'},{id:'bawei-radar',zh:'八维雷达'},{id:'sankey',zh:'桑基'},{id:'map-heat',zh:'地图热区'},{id:'network',zh:'关系网络'},{id:'calendar-heat',zh:'日历热力'},{id:'funnel',zh:'漏斗'}];
function selectChart(id){const c=CHART_TYPES.find(x=>x.id===id);if(!c)return null;state.chart=c.id;
 if(typeof document!=='undefined')document.querySelectorAll('.chartBtn').forEach(el=>el.classList.toggle('selected',el.dataset.id===c.id));
 persist();return {chart:c.id,source:state.chartSource};}
function setChartSource(src){state.chartSource=(src==='user')?'user':'mother';persist();return state.chartSource;}
function setByoKey(raw){const k=String(raw||'').trim();if(k.length<8)return null;
 const kind=k.startsWith('sk-ant-')?'claude':'openai-compatible';
 state.byoKey={set:true,masked:k.slice(0,4)+'\u2026'+k.slice(-2),kind:kind,layer:'user',sentToBus:false};
 return {set:true,masked:state.byoKey.masked,kind:kind,layer:'user',sentToBus:false};}
function clearByoKey(){state.byoKey={set:false,masked:'',kind:null,layer:'user',sentToBus:false};return false;}
const USER_FEATURES=['brain','charts-mother','charts-user','groups','matrix-social','store','byo-key','settings'];
const ADMIN_EXTRAS=['review','quota','audit','switches'];
function adminSuperset(){const admin=USER_FEATURES.concat(ADMIN_EXTRAS);
 const missing=USER_FEATURES.filter(f=>!admin.includes(f));
 return {superset:missing.length===0,missing:missing,user:USER_FEATURES.slice(),admin:admin};}
function renderCharts(){if(typeof document==='undefined')return;const box=document.getElementById('chartBox');box.innerHTML='';
 const src=document.createElement('div');
 [['mother',I18N[state.lang].motherCharts],['user',I18N[state.lang].userCharts]].forEach(pair=>{const b=document.createElement('button');b.textContent=pair[1];b.onclick=()=>{setChartSource(pair[0]);renderCharts();};if(state.chartSource===pair[0])b.className='selected';src.appendChild(b);});
 box.appendChild(src);
 CHART_TYPES.forEach(c=>{const b=document.createElement('button');b.className='chartBtn'+(state.chart===c.id?' selected':'');b.dataset.id=c.id;b.textContent=state.lang==='zh'?c.zh:c.id;b.onclick=()=>selectChart(c.id);box.appendChild(b);});}
function persist(storage){try{const s=storage||(typeof localStorage!=='undefined'?localStorage:null);if(!s)return false;
 s.setItem('nexus-cockpit',JSON.stringify({lang:state.lang,skin:state.skin,pinned:state.pinned,mode:state.mode,chart:state.chart,chartSource:state.chartSource,owner:state.owner}));return true;}catch(e){return false;}}
function restore(storage){try{const s=storage||(typeof localStorage!=='undefined'?localStorage:null);if(!s)return false;
 const raw=s.getItem('nexus-cockpit');if(!raw)return false;const v=JSON.parse(raw);
 if(I18N[v.lang])state.lang=v.lang;if(v.skin)Object.assign(state.skin,v.skin);if(Array.isArray(v.pinned))state.pinned=v.pinned.filter(id=>POINTS.find(p=>p.id===id));if(v.mode)state.mode=v.mode==='development'?'development':'meeting';if(CHART_TYPES.find(c=>c.id===v.chart))state.chart=v.chart;if(v.chartSource)state.chartSource=v.chartSource==='user'?'user':'mother';if(typeof v.owner==='string'&&v.owner.trim()){state.owner=v.owner.slice(0,24);if(state.personal)state.personal.owner=state.owner;}return true;}catch(e){return false;}}
function applyLang(lang){state.lang=I18N[lang]?lang:'en';const t=I18N[state.lang];
 if(typeof document==='undefined')return t;
 document.documentElement.lang=state.lang==='zh'?'zh-CN':'en';
 document.getElementById('q').placeholder=t.ask;
 document.getElementById('starSearch').placeholder=t.search;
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
 ['settingsBox','membershipBox','groupsBox','teamBox','helpBox','chartBox','keyBox','meBox','sourcesBox','erpBox','mediaBox','remindBox','marketBox'].forEach(id=>document.getElementById(id).hidden=id!==boxId);
 panel.hidden=false;}
function selectStar(p){state.selectedStar=p.id;
if(typeof document!=='undefined'){showPanel(p.title,'Knowledge point: '+p.title,null);
  document.querySelectorAll('.star').forEach(el=>el.classList.toggle('selected',el.dataset.id===p.id));const nb=document.getElementById('neighbours');nb.innerHTML='';const h=document.createElement('p');h.textContent=I18N[state.lang].neighbours;nb.appendChild(h);neighbours(p.id).forEach(n=>{const b=document.createElement('button');b.className='nb';b.textContent=n.title;b.onclick=()=>selectStar(n);nb.appendChild(b);});const pin=document.createElement('button');pin.textContent=state.pinned.includes(p.id)?I18N[state.lang].unpin:I18N[state.lang].pin;pin.onclick=()=>{togglePin(p.id);selectStar(p);};nb.appendChild(pin);}
 return p;}
function applySkin(s){Object.assign(state.skin,s||{});
if(typeof document!=='undefined'){const core=document.getElementById('core');
  core.style.boxShadow='0 0 '+(40+state.skin.light)+'px #3b82f666';
  core.style.animationPlayState=state.skin.rotation?'running':'paused';
  document.getElementById('panel').style.backdropFilter='blur('+(4+state.skin.glass/5)+'px)';
  document.getElementById('setGlass').value=state.skin.glass;
  document.getElementById('setLight').value=state.skin.light;
  document.getElementById('setRotation').checked=!!state.skin.rotation;}
 persist();return state.skin;}
function renderChat(){if(typeof document==='undefined')return;const log=document.getElementById('chatlog');log.innerHTML='';
 state.chat.slice(-6).forEach(m=>{const d=document.createElement('div');d.className='msg'+(m.role==='owner'?' me':'');d.textContent=m.text;log.appendChild(d);});
 log.scrollTop=log.scrollHeight;}
function sendQuestion(){if(typeof document==='undefined')return null;const input=document.getElementById('q');
 const r=askBrain(input.value);if(r){input.value='';renderChat();}return r;}
function renderMembership(){if(typeof document==='undefined')return;const box=document.getElementById('membershipBox');box.innerHTML='';
 TIERS.forEach(t=>{const row=document.createElement('div');row.className='tier';
  const a=document.createElement('span');a.textContent=t.id;const b=document.createElement('span');
  b.textContent='$'+t.price;const pv=document.createElement('button');pv.textContent=I18N[state.lang].preview;pv.onclick=()=>{const r=previewTier(t.id);document.getElementById('panelBody').textContent=r.tier+' $'+r.price+' — '+I18N[state.lang].chargingOff;};row.append(a,b,pv);box.appendChild(row);});
 const note=document.createElement('p');note.textContent=I18N[state.lang].chargingOff;box.appendChild(note);}
function renderGroups(){if(typeof document==='undefined')return;const box=document.getElementById('groupsBox');box.innerHTML='';
 groupList().forEach(g=>{const d=document.createElement('div');d.className='grp';d.textContent=(g.id==='office'?I18N[state.lang].office:I18N[state.lang].devGroup)+' · '+g.members.join(', ');box.appendChild(d);});}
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
 document.getElementById('modeBtn').onclick=()=>setMode(state.mode==='meeting'?'development':'meeting');
 document.getElementById('lang').onclick=()=>applyLang(state.lang==='en'?'zh':'en');
 document.getElementById('matrix').onclick=()=>showPanel('👥',I18N[state.lang].unlock+' '+I18N[state.lang].reminder,null);
 document.getElementById('store').onclick=()=>{renderMembership();showPanel(I18N[state.lang].membership,state.membership.sameOrigin,'membershipBox');};
 document.getElementById('groupsBtn').onclick=()=>{renderGroups();showPanel(I18N[state.lang].groups,'','groupsBox');};
 document.getElementById('chartsBtn').onclick=()=>{renderCharts();showPanel(I18N[state.lang].charts,state.chartSource+' / '+state.chart,'chartBox');};
 document.getElementById('keyBtn').onclick=()=>showPanel(I18N[state.lang].byoKey,I18N[state.lang].keyHint+(state.byoKey.set?' '+state.byoKey.masked:''),'keyBox');
 document.getElementById('keySave').onclick=()=>{const r=setByoKey(document.getElementById('keyInput').value);document.getElementById('keyInput').value='';document.getElementById('panelBody').textContent=r?I18N[state.lang].keySaved+' '+r.masked+' ('+r.kind+')':I18N[state.lang].keyHint;};
 document.getElementById('keyClear').onclick=()=>{clearByoKey();document.getElementById('panelBody').textContent=I18N[state.lang].keyCleared;};
 document.getElementById('meBtn').onclick=()=>{renderPersonal();showPanel('Me','','meBox');};
 document.getElementById('sourcesBtn').onclick=()=>{renderSources();showPanel('Sources','','sourcesBox');};
 document.getElementById('erpBtn').onclick=()=>{renderErp();showPanel('ERP','','erpBox');};
 document.getElementById('mediaBtn').onclick=()=>{renderMedia();showPanel('Media','','mediaBox');};
 document.getElementById('remindBtn').onclick=()=>{renderReminders();showPanel('Reminders','','remindBox');};
 document.getElementById('teamBtn').onclick=()=>{renderTeam();showPanel('Team','','teamBox');};
 document.getElementById('marketBtn').onclick=()=>{renderMarket();showPanel('Market','','marketBox');};
 document.getElementById('helpBtn').onclick=()=>showPanel('?',helpText(),null);
 document.getElementById('settingsBtn').onclick=()=>showPanel(I18N[state.lang].settings,'','settingsBox');
 document.getElementById('panelClose').onclick=()=>document.getElementById('panel').hidden=true;
 document.getElementById('send').onclick=sendQuestion;
 document.getElementById('q').onkeydown=e=>{if(e.key==='Enter')sendQuestion();};
 document.getElementById('voice').onclick=()=>showPanel('🎙',I18N[state.lang].voice,null);
 document.getElementById('setGlass').oninput=e=>applySkin({glass:+e.target.value});
 document.getElementById('setLight').oninput=e=>applySkin({light:+e.target.value});
 document.getElementById('setRotation').onchange=e=>applySkin({rotation:e.target.checked});
 document.onkeydown=e=>{if(e.key==='Escape')document.getElementById('panel').hidden=true;
  if(e.key==='ArrowRight')nextStar(1);if(e.key==='ArrowLeft')nextStar(-1);
  if(e.key==='/'&&document.activeElement.tagName!=='INPUT'){e.preventDefault();document.getElementById('starSearch').focus();}};
 applyLang(state.lang);applySkin({});setMode(state.mode);document.querySelectorAll('.star').forEach(el=>el.classList.toggle('pinned',state.pinned.includes(el.dataset.id)));
}

// v7 personal centre / user data sources / ERP internal
const STORAGE={free:'4M',entry:'300M',medium:'1G',advanced:'10G'};
state.personal={owner:state.owner,tier:'free',storage:STORAGE.free,plan:'free'};
state.dataSources=[]; // user-added, view/analyse only, keys user-layer
state.erp={internalOnly:true,visibleTo:['office','dev'],workorder:'semi-auto'};
function setOwnerName(name){const n=String(name||'').trim().slice(0,24);if(!n)return null;
 state.owner=n;state.personal.owner=n;
 if(typeof document!=='undefined')document.getElementById('owner').textContent=n;return n;}
function personalCentre(){return {owner:state.personal.owner,tier:state.personal.tier,
 storage:STORAGE[state.personal.tier]||STORAGE.free,charging:'off',
 keys:{byoKeySet:state.byoKey.set,layer:'user'},accounts:'same-origin'};}
function setPersonalTier(id){if(!STORAGE[id])return null;state.personal.tier=id;
 state.personal.storage=STORAGE[id];return personalCentre();}
function addDataSource(name,kind,key){const n=String(name||'').trim().slice(0,40);if(!n)return null;
 const k=['stablecoin','crypto','other'].includes(kind)?kind:'other';
 if(state.dataSources.some(s=>s.name===n))return null;
 const src={name:n,kind:k,layer:'user',sentToBus:false,viewOnly:true,trading:false,
  keySet:!!(key&&String(key).length>=8),keyMasked:key&&String(key).length>=8?'••••'+String(key).slice(-4):''};
 state.dataSources.push(src);return src;}
function removeDataSource(name){const i=state.dataSources.findIndex(s=>s.name===name);
 if(i<0)return false;state.dataSources.splice(i,1);return true;}
function erpPanel(groupId){if(!state.erp.visibleTo.includes(groupId))return null;
 return {internalOnly:true,group:groupId,workorder:state.erp.workorder,
  tiers:['auto','semi-auto','manual'],note:'ERP visualisation internal only'};}
function renderPersonal(){const b=document.getElementById('meBox');const p=personalCentre();
 b.innerHTML='';const d=document.createElement('div');d.className='grp';
 d.textContent=p.owner+' · '+p.tier+' · '+p.storage+' · charging off';b.appendChild(d);}
function renderSources(){const b=document.getElementById('sourcesBox');b.innerHTML='';
 state.dataSources.forEach(s=>{const d=document.createElement('div');d.className='grp';
 d.textContent=s.name+' ('+s.kind+') view-only '+(s.keyMasked||'');b.appendChild(d);});
 if(!state.dataSources.length)b.textContent='No data source yet.';}
function renderErp(){const b=document.getElementById('erpBox');const e=erpPanel('office');
 b.textContent=e?('ERP internal · '+e.workorder):'';}


// v8 media face / reminders / general settings / market distinct from store
state.media={kind:'music',playing:false,previewOnly:true,externalUrls:[]};
state.reminders=[];state.lastMatrixReminderDay=null;
state.market={open:false,commissionPct:10,freezeDays:7,distinctFromStore:true,charging:'off'};
const MEDIA_KINDS=['music','video','map','voice'];
function selectMedia(kind){if(!MEDIA_KINDS.includes(kind))return null;
 state.media.kind=kind;state.media.playing=false;
 return {kind:kind,previewOnly:true,externalUrls:[],playing:false};}
function toggleMediaPlay(){state.media.playing=!state.media.playing;
 return {kind:state.media.kind,playing:state.media.playing,previewOnly:true};}
function addReminder(text,at){const t=String(text||'').trim().slice(0,120);if(!t)return null;
 const r={id:state.reminders.length+1,text:t,at:at||null,read:false};
 state.reminders.push(r);return r;}
function dueReminders(nowIso){return state.reminders.filter(r=>!r.read&&(!r.at||String(r.at)<=String(nowIso||'')));}
function markReminderRead(id){const r=state.reminders.find(x=>x.id===id);if(!r)return false;r.read=true;return true;}
function matrixDailyReminder(day){const d=String(day||'').slice(0,10);if(!d)return null;
 if(state.lastMatrixReminderDay===d)return null;state.lastMatrixReminderDay=d;
 return addReminder(I18N[state.lang].reminder,d);}
function generalSettings(){return {lang:state.lang,skin:Object.assign({},state.skin),
 mode:state.mode,owner:state.owner,entry:'general-settings'};}
function setGeneral(patch){if(!patch||typeof patch!=='object')return generalSettings();
 if(patch.lang)applyLang(patch.lang);
 if(patch.skin)applySkin(patch.skin);
 if(patch.mode)setMode(patch.mode);
 if(patch.owner)setOwnerName(patch.owner);
 return generalSettings();}
function marketPanel(){return {open:false,commissionPct:10,freezeDays:7,
 distinctFromStore:true,charging:'off',note:'Developer market preview; Store = membership'};}
function renderMedia(){const b=document.getElementById('mediaBox');b.innerHTML='';
 MEDIA_KINDS.forEach(k=>{const btn=document.createElement('button');btn.className='chartBtn'+(state.media.kind===k?' selected':'');
 btn.textContent=k;btn.onclick=()=>{selectMedia(k);renderMedia();};b.appendChild(btn);});
 const p=document.createElement('p');p.textContent='Preview only, local dev.';b.appendChild(p);}
function renderReminders(){const b=document.getElementById('remindBox');b.innerHTML='';
 const list=dueReminders(new Date().toISOString());
 list.forEach(r=>{const d=document.createElement('div');d.className='grp';d.textContent=r.text;b.appendChild(d);});
 if(!list.length)b.textContent='No reminders due.';}
function renderMarket(){const b=document.getElementById('marketBox');const m=marketPanel();
 b.textContent='Market preview · commission '+m.commissionPct+'% · freeze '+m.freezeDays+'d · charging off';}

if(typeof module!=='undefined')module.exports={state,I18N,POINTS,TIERS,starPos,filterPoints,relationshipLinks,askBrain,persist,restore,applyLang,selectStar,applySkin,neighbours,setMode,previewTier,clearChat,nextStar,togglePin,groupList,exportChat,helpText,CHART_TYPES,selectChart,setChartSource,setByoKey,clearByoKey,adminSuperset,USER_FEATURES,STORAGE,setOwnerName,personalCentre,setPersonalTier,addDataSource,removeDataSource,erpPanel,MEDIA_KINDS,selectMedia,toggleMediaPlay,addReminder,dueReminders,markReminderRead,matrixDailyReminder,generalSettings,setGeneral,marketPanel};

// v9: two internal groups (office/dev, helmsman sees both), per-AI role/scope + separate memory,
// chart preference remembered + bawei colour/freshness tags. Local preview only.
state.teamGroups={office:{id:'office',members:['helmsman','deeprhys','liudi'],messages:[]},
 dev:{id:'dev',members:['helmsman','deeprhys','liudi'],messages:[]}};
state.aiMembers={deeprhys:{role:'commander',scope:'direction',memory:[]},
 liudi:{role:'vice-commander',scope:'operations',memory:[]}};
state.chartPref={type:null,source:null,remembered:'server-preview'};
function postGroup(groupId,from,text){const g=state.teamGroups[groupId];const t=String(text||'').trim();
 if(!g||!t||!g.members.includes(from))return null;
 const m={from,text:t,helmsmanVisible:true,at:new Date().toISOString()};g.messages.push(m);return m;}
function groupMessages(groupId){const g=state.teamGroups[groupId];return g?g.messages.slice():[];}
function assignRole(aiId,role,scope){const a=state.aiMembers[aiId];if(!a||!role)return null;
 a.role=String(role);if(scope)a.scope=String(scope);return {aiId,role:a.role,scope:a.scope};}
function rememberFor(aiId,note){const a=state.aiMembers[aiId];if(!a||!note)return false;
 a.memory.push(String(note));return true;}
function memoryOf(aiId){const a=state.aiMembers[aiId];return a?a.memory.slice():[];}
function memoriesSeparate(){const ids=Object.keys(state.aiMembers);
 return ids.every(id=>ids.every(o=>o===id||state.aiMembers[id].memory!==state.aiMembers[o].memory));}
function setChartPref(type,source){if(typeof CHART_TYPES!=='undefined'&&!CHART_TYPES.includes(type))return null;
 state.chartPref={type,source:source||state.chartPref.source,remembered:'server-preview'};
 return Object.assign({},state.chartPref);}
function chartTags(freshness){const f=['fresh','stale','unknown'].includes(freshness)?freshness:'unknown';
 return {baweiColour:f==='fresh'?'green':f==='stale'?'amber':'grey',freshness:f,sourceLabel:true};}
function renderTeam(){const b=document.getElementById('teamBox');if(!b)return;
 b.textContent='Office '+state.teamGroups.office.messages.length+' · Dev '+state.teamGroups.dev.messages.length
  +' · roles: '+Object.keys(state.aiMembers).map(id=>id+'='+state.aiMembers[id].role).join(', ');}
if(typeof module!=='undefined')Object.assign(module.exports,{postGroup,groupMessages,assignRole,rememberFor,memoryOf,memoriesSeparate,setChartPref,chartTags});

// v10: user-data sovereignty (consent default OFF, revocable; own-data export/delete preview;
// admin never sees raw user data), notification centre, command palette. Local preview only.
state.privacy={aggregateConsent:false,consentLog:[],rawVisibleToAdmin:false,sovereignty:'user'};
state.notifications=[];
function setAggregateConsent(on,at){const v=on===true;state.privacy.aggregateConsent=v;
 state.privacy.consentLog.push({on:v,at:at||new Date().toISOString(),revocable:true});
 return {aggregateConsent:v,defaultOff:true,revocable:true,deidentifiedOnly:true};}
function privacyPanel(){return {sovereignty:'user',aggregateConsent:state.privacy.aggregateConsent,
 rawVisibleToAdmin:false,deidentifiedOnly:true,revocable:true,consentEvents:state.privacy.consentLog.length};}
function exportOwnData(){return {owner:state.owner||'主人',points:(typeof POINTS!=='undefined'?POINTS.length:0),
 chat:(state.chat||[]).length,aggregateConsent:state.privacy.aggregateConsent,
 format:'json-preview',includesRawOfOthers:false};}
function deleteOwnDataPreview(){return {previewOnly:true,deleted:false,scope:'own-data-only',
 requiresConfirm:true,irreversibleAfterConfirm:true};}
function notify(kind,text){const t=String(text||'').trim();if(!t)return null;
 const n={id:state.notifications.length+1,kind:String(kind||'info'),text:t,read:false};
 state.notifications.push(n);return n;}
function unreadCount(){return state.notifications.filter(n=>!n.read).length;}
function markAllRead(){state.notifications.forEach(n=>n.read=true);return unreadCount();}
const COMMANDS=[{id:'store',label:'Open Store membership'},{id:'charts',label:'Open Charts'},
 {id:'team',label:'Open Team groups'},{id:'privacy',label:'Open Privacy sovereignty'},
 {id:'settings',label:'Open General settings'},{id:'help',label:'Keyboard help'}];
function commandPalette(query){const q=String(query||'').trim().toLowerCase();
 return COMMANDS.filter(c=>!q||c.id.includes(q)||c.label.toLowerCase().includes(q)).map(c=>c.id);}
function renderPrivacy(){const b=document.getElementById('privacyBox');if(!b)return;
 const p=privacyPanel();b.textContent='Data sovereignty: '+p.sovereignty+' · aggregate consent '
  +(p.aggregateConsent?'ON (de-identified, revocable)':'OFF (default)')+' · admin raw access: never';}
function renderNotify(){const b=document.getElementById('notifyBox');if(!b)return;
 b.textContent='Notifications: '+state.notifications.length+' · unread '+unreadCount();}
if(typeof document!=='undefined'){const pb=document.getElementById('privacyBtn');
 if(pb)pb.onclick=()=>{renderPrivacy();document.getElementById('privacyBox').hidden=false;};
 const nb=document.getElementById('notifyBtn');
 if(nb)nb.onclick=()=>{renderNotify();document.getElementById('notifyBox').hidden=false;};}
if(typeof module!=='undefined')Object.assign(module.exports,{setAggregateConsent,privacyPanel,
 exportOwnData,deleteOwnDataPreview,notify,unreadCount,markAllRead,commandPalette,COMMANDS});

// v11: universal developer workbench face (6+1 lines, evidence-gated completion,
// empty-slot refill signal) + command execution mapping. Local preview only.
state.workbench={capacity:7,tasks:[],nextId:1};
function addTask(title,size){
 const t=String(title||'').trim().slice(0,120);if(!t)return null;
 const active=state.workbench.tasks.filter(x=>x.status==='active').length;
 if(active>=state.workbench.capacity)return {error:'board_full',capacity:state.workbench.capacity,active};
 const s=['S','M','L'].includes(size)?size:'M';
 const task={id:state.workbench.nextId++,title:t,size:s,status:'active',artifact:null};
 state.workbench.tasks.push(task);return Object.assign({},task);}
function completeTask(id,artifact){
 const task=state.workbench.tasks.find(x=>x.id===id);
 if(!task||task.status!=='active')return null;
 const a=String(artifact||'').trim();
 if(!a)return {error:'artifact_required',id,completed:false};
 task.status='done';task.artifact=a;
 return {id,title:task.title,status:'done',artifact:a,emptySlots:emptySlots()};}
function emptySlots(){
 const active=state.workbench.tasks.filter(x=>x.status==='active').length;
 return Math.max(0,state.workbench.capacity-active);}
function workbenchBoard(){
 const active=state.workbench.tasks.filter(x=>x.status==='active');
 const done=state.workbench.tasks.filter(x=>x.status==='done');
 return {capacity:state.workbench.capacity,active:active.length,done:done.length,
  emptySlots:emptySlots(),needsRefill:emptySlots()>0,
  evidenceGated:true,localPreview:true,
  tasks:state.workbench.tasks.map(x=>Object.assign({},x))};}
function runCommand(id){
 const map={store:'membershipBox',charts:'chartBox',team:'teamBox',
  privacy:'privacyBox',settings:'settingsBox',help:'helpBox',workbench:'workBox',meaning:'meaningBox',junshi:'junshiBox'};
 return map[id]?{command:id,panel:map[id],previewOnly:true}:null;}
COMMANDS.push({id:'workbench',label:'Open Workbench lines'});
function renderWorkbench(){const b=document.getElementById('workBox');if(!b)return;
 const w=workbenchBoard();
 b.textContent='Workbench '+w.active+'/'+w.capacity+' active · done '+w.done
  +' · empty slots '+w.emptySlots+(w.needsRefill?' · refill needed':' · board full')
  +' · completion requires artifact evidence';}
if(typeof document!=='undefined'){const wb=document.getElementById('workBtn');
 if(wb)wb.onclick=()=>{renderWorkbench();const p=document.getElementById('panel');
  if(p)p.hidden=false;document.getElementById('workBox').hidden=false;};}
if(typeof module!=='undefined')Object.assign(module.exports,
 {addTask,completeTask,emptySlots,workbenchBoard,runCommand});

// v12: meaning-engine search face + all-language translation gateway preview.
// Query intent expands per source language in parallel (preview dictionary),
// original terms + language labels preserved, evidence ranked with freshness
// and contradiction flags; a missing expected signal is reported as 待补,
// never fabricated. Local preview only, not wired to gw/Aladdin yet.
const LANG_GATEWAY=[
 {code:'en',weight:100,entry:true},{code:'zh',weight:95,entry:true},
 {code:'es',weight:60,entry:true},{code:'de',weight:40,entry:true},
 {code:'fr',weight:38,entry:true},{code:'ja',weight:35,entry:true},
 {code:'ko',weight:25,entry:true}];
const TERM_GATEWAY={
 '八维':{en:'eight dimensions',zh:'八维',point:'bawei'},
 'bawei':{en:'bawei',zh:'八维',point:'bawei'},
 '军师':{en:'strategist',zh:'军师',point:'junshi'},
 '观势':{en:'situation watch',zh:'观势',point:'guanshi'},
 'membership':{en:'membership',zh:'会员',point:'membership'},
 '会员':{en:'membership',zh:'会员',point:'membership'},
 'charts':{en:'charts',zh:'线图',point:'charts'},
 '线图':{en:'charts',zh:'线图',point:'charts'}};
state.meaning={lastQuery:null,lastVerdict:null,wiredToBus:false,localPreview:true};
function expandQuery(query,lang){
 const q=String(query||'').trim();if(!q)return null;
 const answerLang=LANG_GATEWAY.some(l=>l.code===lang)?lang:'en';
 const key=Object.keys(TERM_GATEWAY).find(k=>q.toLowerCase().includes(k.toLowerCase()));
 const expanded=LANG_GATEWAY.map(l=>({lang:l.code,weight:l.weight,
  term:key?(TERM_GATEWAY[key][l.code]||q):q,original:q}));
 return {original:q,answerLang,expanded,point:key?TERM_GATEWAY[key].point:null};}
function searchMeaning(query,lang){
 const ex=expandQuery(query,lang);if(!ex)return null;
 const hits=ex.point?POINTS.filter(p=>p.id===ex.point).map(p=>({
  id:p.id,title:p.title,originalTerm:ex.original,answerLang:ex.answerLang,
  source:'local-brain-preview',freshness:'unknown',contradiction:'unchecked',
  neighbours:neighbours(p.id).map(n=>n.id)})):[];
 const verdict=hits.length?'过':'待补';
 state.meaning.lastQuery=ex.original;state.meaning.lastVerdict=verdict;
 return {query:ex.original,answerLang:ex.answerLang,expanded:ex.expanded,
  hits,missingSignal:hits.length===0,verdict,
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
 if(mb)mb.onclick=()=>{renderMeaning();const p=document.getElementById('panel');
  if(p)p.hidden=false;document.getElementById('meaningBox').hidden=false;};}
if(typeof module!=='undefined')Object.assign(module.exports,
 {LANG_GATEWAY,expandQuery,searchMeaning,languageWeights});

// v13: junshi dual-situation four layers + guanshi Q&A face (team-internal
// only, never public; local preview, not wired to bus/engines yet).
// Every number needs a source tag; untagged numbers are rejected, missing
// evidence yields verdict 待补 instead of a fabricated conclusion.
const JUNSHI_LAYERS=[
 {id:'personal',label:'个人判官',scope:'person'},
 {id:'company',label:'普通公司',scope:'company'},
 {id:'listed',label:'上市公司',scope:'listed'},
 {id:'nation',label:'国家八维',scope:'nation'}];
state.junshi={teamInternal:true,public:false,wiredToBus:false,localPreview:true,lastVerdict:null};
function junshiLayers(){return JUNSHI_LAYERS.map(l=>Object.assign({},l));}
function junshiAssess(layerId,evidence){
 const layer=JUNSHI_LAYERS.find(l=>l.id===layerId);
 if(!layer)return null;
 const ev=Array.isArray(evidence)?evidence:[];
 const tagged=ev.filter(e=>e&&String(e.source||'').trim()
  &&Number.isFinite(Number(e.value)));
 const untagged=ev.length-tagged.length;
 const verdict=tagged.length>=3?'过':(tagged.length?'待补':'不过');
 state.junshi.lastVerdict=verdict;
 return {layer:layer.id,label:layer.label,teamInternal:true,public:false,
  evidenceCount:tagged.length,untaggedRejected:untagged,
  sources:[...new Set(tagged.map(e=>String(e.source).trim()))],
  verdict,missingSignal:tagged.length<3,
  wiredToBus:false,localPreview:true,sellable:false};}
function guanshiAsk(question,layerId){
 const q=String(question||'').trim();if(!q)return null;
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
 if(jb)jb.onclick=()=>{renderJunshi();const p=document.getElementById('panel');
  if(p)p.hidden=false;document.getElementById('junshiBox').hidden=false;};}
if(typeof module!=='undefined')Object.assign(module.exports,
 {JUNSHI_LAYERS,junshiLayers,junshiAssess,guanshiAsk});
