#!/usr/bin/env python3
import pathlib, subprocess
H = pathlib.Path(__file__).parent
html = (H/'index.html').read_text()
js = (H/'app.js').read_text()
i18n_js = (H.parents[2]/'public/js/i18n.js').read_text() if (H.parents[2]/'public/js/i18n.js').exists() else ''
checks = []
def ck(name, cond): checks.append((name, bool(cond)))
ck('centre_brain', 'Living brain' in html and 'neverSwapped:true' in js)
ck('no_decorative_rings', 'decorativeRings:false' in js)
ck('stars_knowledge', 'starsAreKnowledgePoints:true' in js and 'selectStar' in js)
ck('matrix_locked_visible', 'locked:true' in js and 'visible:true' in js)
ck('daily_reminder', 'dailyReminder:true' in js)
ck('matrix_in_plus_menu', 'id="plusMenu"' in html and html.index('id="plusMenu"')<html.index('id="matrix"')<html.index('id="q"') and 'plusBtn' in js and 'selectTalkTarget' in js)
ck('own_brain_private', 'private by default' in html and 'privateByDefault:true' in js)
ck('default_owner_english', '主人' in html and 'lang="en"' in html)
ck('membership_same_origin', "'same-origin'" in js)
ck('charging_off', "charging:'off'" in js)
ck('tiers_prices', 'price:15' not in js and 'catalogue' in js and 'tierPrice' in js)
ck('no_exposed_urls', not any(s in html+js for s in ('workers.dev','333200','gw-admin','nexus-membership')))
ck('mode_switch_ui', 'modeBtn' in html and 'setMode' in js)
ck('neighbours_ui', 'neighbours' in html and 'function neighbours' in js)
ck('tier_preview', 'previewTier' in js and 'previewOnly:true' in js)
ck('arrow_nav', 'ArrowRight' in js and 'nextStar' in js)
ck('pinned_stars', 'togglePin' in js and 'pinned' in html)
ck('two_groups_panel', 'groupsBtn' in html and 'groupsBox' in html and 'groupList' in js)
ck('keyboard_help', 'helpBtn' in html and 'helpText' in js)
ck('chat_export', 'exportChat' in js)
ck('not_deployed_marked', 'NOT deployed' in js)
ck('charts_ui', 'chartsBtn' in html and 'chartBox' in html and 'CHART_TYPES' in js)
ck('twelve_charts', all(s in js for s in ('bawei-radar','candlestick','sankey','calendar-heat','funnel','map-heat')))
ck('chart_two_sources', 'motherCharts' in js and 'userCharts' in js and 'setChartSource' in js)
ck('byo_key_ui', 'keyBtn' in html and 'keyInput' in html and 'type="password"' in html)
ck('byo_key_user_layer', "layer:'user'" in js and 'sentToBus:false' in js)
ck('admin_superset', 'adminSuperset' in js and 'USER_FEATURES' in js)
ck('no_dup_render_groups', js.count('function renderGroups')==1)
ck('personal_ui', 'meBtn' in html and 'meBox' in html and 'personalCentre' in js)
ck('storage_tiers', all(s in js for s in ("free:'4M'","entry:'300M'","medium:'1G'","advanced:'10G'")))
ck('sources_ui', 'sourcesBtn' in html and 'addDataSource' in js and 'viewOnly:true' in js)
ck('source_key_honest', 'source_key_invalid' in js and 'unknown_source_kind' in js and "slice(-4)" not in js)
ck('erp_internal', 'erpBtn' in html and 'internalOnly:true' in js)
ck('media_ui','mediaBtn' in html and 'mediaBox' in html and 'MEDIA_KINDS' in js)
ck('media_four',all(s in js for s in ("'music'","'video'","'map'","'voice'")))
ck('reminders_ui','remindBtn' in html and 'addReminder' in js and 'matrixDailyReminder' in js)
ck('general_settings','generalSettings' in js and "entry:'general-settings'" in js)
ck('market_distinct','marketBtn' in html and 'distinctFromStore:true' in js and 'commissionPct:10' not in js and 'MARKET_CONFIG' in js)
ck('market_config_honest','configSource' in js and 'Market config pending' in js)
ck('team_ui','teamBtn' in html and 'teamBox' in html and 'postGroup' in js)
ck('ai_roles_memory','assignRole' in js and 'memoriesSeparate' in js)
ck('ai_role_memory_authz','by!==\'helmsman\'' in js and "by!==aiId&&by!=='helmsman'" in js)
ck('chart_pref_tags','setChartPref' in js and 'chartTags' in js and 'baweiColour' in js)
ck('chart_pref_id',"CHART_TYPES.some(c=>c.id===id)" in js)
ck('chart_pref_persisted',"chartPref:{type:state.chart,source:state.chartSource}" in js and 'server-preview' not in js)
ck('panel_boxes_all',all(s in js for s in ('meBox','sourcesBox','erpBox','mediaBox','remindBox','marketBox')))
ck('privacy_ui','privacyBtn' in html and 'privacyBox' in html and 'privacyPanel' in js)
ck('sovereignty_default_off','aggregateConsent:false' in js and 'rawVisibleToAdmin:false' in js)
ck('notify_ui','notifyBtn' in html and 'notifyBox' in html and 'unreadCount' in js)
ck('command_palette','commandPalette' in js and 'COMMANDS' in js)
ck('meaning_ui','meaningBtn' in html and 'meaningBox' in html and 'searchMeaning' in js)
ck('lang_gateway','LANG_GATEWAY' in js and 'expandQuery' in js and 'missingSignal' in js)
ck('meaning_not_wired','wiredToBus:false' in js)
ck('junshi_ui','junshiBtn' in html and 'junshiBox' in html and 'junshiAssess' in js)
ck('junshi_four_layers',all(s in js for s in ('个人判官','普通公司','上市公司','国家八维')))
ck('junshi_team_internal','teamInternal:true' in js and 'public:false' in js)
ck('status_ui','statusBtn' in html and 'statusBox' in html and 'statusBoard' in js)
ck('true_numbers','TRUE_NUMBERS' in js and 'sellable:0' in js)
ck('aladdin_registry','aladdinStatus' in js and 'weeklyIgnited:false' in js)
ck('backup_face','backupStatus' in js and 'proofsDone' in js)
ck('status_snapshot_honest','setStatusSnapshot' in js and 'status_snapshot_source_required' in js and 'waiting for bus snapshot' in js)
ck('brain_answer_honest','brain_answer_source_required' in js and 'waiting for brain source' in js)
node = subprocess.run(['node','-',str(H/'app.js'),str(H.parents[2]/'public/js/i18n.js')],input="""
const fs=require('fs'),vm=require('vm');vm.runInThisContext(fs.readFileSync(process.argv[3],'utf8'));globalThis.t=t;globalThis.initI18n=initI18n;
const m=require(process.argv[2]);const assert=require('assert');
assert.strictEqual(m.POINTS.length,8);
assert.deepStrictEqual(m.togglePin('junshi'),['junshi']);
assert.deepStrictEqual(m.togglePin('junshi'),[]);
assert.strictEqual(m.togglePin('nope'),null);
const g=m.groupList();assert.strictEqual(g.length,2);
assert.deepStrictEqual(g.map(x=>x.id),['office','dev']);
assert.ok(g.every(x=>x.visible&&x.members.includes('owner')));
const bp=m.askBrain('军师');assert.strictEqual(bp.status,'pending');assert.strictEqual(bp.source,null);assert.ok(!bp.text.includes('军师'));assert.ok(m.exportChat().includes('owner:'));
assert.strictEqual(m.askBrain('军师',{text:'x',source:'',observed_at:'2026-12-27T15:00:00+08:00'}).status,'pending');
assert.strictEqual(m.askBrain('军师',{text:'x',source:'brain',observed_at:'junk'}).status,'pending');
const ba=m.askBrain('军师',{text:'真回答',source:'brain',observed_at:'2026-12-27T15:00:00+08:00'});assert.strictEqual(ba.status,'answered');assert.strictEqual(ba.text,'真回答');assert.strictEqual(ba.source,'brain');
assert.strictEqual(m.askBrain('军师',{text:'假答',source:'brain',observed_at:'2999-01-01T00:00:00Z'}).status,'pending');
assert.strictEqual(m.askBrain('军师',{text:'假答',source:'brain',observed_at:'Dec 27, 2026'}).status,'pending');
assert.strictEqual(m.askBrain('军师',{text:'x',source:'s'.repeat(5000),observed_at:'2026-12-27T15:00:00+08:00'}).status,'pending');
assert.strictEqual(m.askBrain('军师',{text:'x'.repeat(5000),source:'brain',observed_at:'2026-12-27T15:00:00+08:00'}).status,'pending');
assert.strictEqual(m.askBrain({toString:()=>'军师'}),null);assert.strictEqual(m.askBrain('x'.repeat(600)),null);
assert.strictEqual(m.askBrain('q\u0001evil'),null);
assert.strictEqual(m.askBrain('军师',{text:'x\u0001y',source:'brain',observed_at:'2026-12-27T15:00:00+08:00'}).status,'pending');
assert.strictEqual(m.askBrain('军师',{text:'x',source:'brain\u0001fake',observed_at:'2026-12-27T15:00:00+08:00'}).status,'pending');
const ba2=m.askBrain('军师',{text:'真回答二',source:'brain',observed_at:'2026-12-27T15:00:00+08:00'});ba2.text='FORGED61';ba2.source='forged';assert.ok(!m.exportChat().includes('FORGED61'));
const ds61=m.addDataSource('SRC61','crypto','secretkey9999');ds61.trading=true;ds61.viewOnly=false;ds61.sentToBus=true;ds61.name='HACKED61';const stored61=m.state.dataSources.find(x=>x.name==='SRC61');assert.ok(stored61&&stored61.trading===false&&stored61.viewOnly===true&&stored61.sentToBus===false);assert.strictEqual(m.removeDataSource('SRC61'),true);
assert.strictEqual(m.erpPanel('office',{workorder:'auto',source:'gw\u0001erp',observed_at:'2026-12-27T15:00:00+08:00'}).status,'pending');
assert.strictEqual(m.marketPanel({commissionPct:10,freezeDays:999999999,source:'cfg'}).commissionPct,null);
assert.strictEqual(m.marketPanel({commissionPct:10,freezeDays:7,source:'cfg\u0001x'}).configSource,null);
assert.strictEqual(m.marketPanel({commissionPct:10,freezeDays:7,source:'s'.repeat(5000)}).configSource,null);
assert.strictEqual(m.marketPanel({commissionPct:10,freezeDays:14,source:'membership-config'}).freezeDays,14);
assert.ok(m.helpText().includes('Esc'));
assert.strictEqual(m.setMode('development'),'development');
assert.strictEqual(m.setMode({toString:()=>'meeting'}),null);assert.strictEqual(m.state.mode,'development');assert.strictEqual(m.setMode('junk'),null);assert.strictEqual(m.setMode(null),null);assert.strictEqual(m.setMode('development '),null);assert.strictEqual(m.state.mode,'development');assert.strictEqual(m.setMode('meeting'),'meeting');assert.strictEqual(m.setMode('development'),'development');
assert.strictEqual(m.localDayKey('2026-12-27'),null);assert.strictEqual(m.localDayKey({}),null);assert.strictEqual(m.localDayKey(0),null);assert.strictEqual(m.localDayKey(new Date('junk')),null);assert.strictEqual(m.localDayKey({getFullYear:()=>2026,getMonth:()=>11,getDate:()=>27}),null);assert.strictEqual(m.localDayKey(new Date(2026,11,27)),'2026-12-27');assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(m.localDayKey()));assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(m.localDayKey(null)));
assert.strictEqual(m.previewTier('advanced').previewOnly,true);
assert.strictEqual(m.state.membership.exposedUrls.length,0);
// persist/restore pinned+mode roundtrip
m.togglePin('bawei');const store={v:null,getItem(){return this.v},setItem(k,v){this.v=v}};
assert.strictEqual(m.persist(store),true);m.state.pinned=[];m.state.mode='meeting';
assert.strictEqual(m.restore(store),true);
assert.deepStrictEqual(m.state.pinned,['bawei']);assert.strictEqual(m.state.mode,'development');
assert.strictEqual(m.CHART_TYPES.length,12);
assert.deepStrictEqual(m.selectChart('bawei-radar'),{chart:'bawei-radar',source:'mother'});
assert.strictEqual(m.selectChart('nope'),null);
assert.strictEqual(m.setChartSource('user'),'user');
assert.strictEqual(m.setChartSource('junk'),null);assert.strictEqual(m.state.chartSource,'user');assert.strictEqual(m.state.chartPref.source,'user');
const k=m.setByoKey('sk-ant-testkey1234');
assert.strictEqual(k.kind,'claude');assert.strictEqual(k.sentToBus,false);assert.strictEqual(k.layer,'user');
assert.ok(!JSON.stringify(m.state).includes('testkey1234'));
assert.strictEqual(m.setByoKey('sk-proj-abcdefgh').kind,'openai-compatible');
assert.strictEqual(m.setByoKey('short'),null);
assert.strictEqual(m.clearByoKey(),false);assert.strictEqual(m.state.byoKey.set,false);
const cfg={claude:['claude-test-model'],'openai-compatible':['compat-test-model']};
assert.strictEqual(m.setByoKey('x'.repeat(20),'claude-test-model',cfg).error,'model_protocol_mismatch');
assert.strictEqual(m.state.byoKey.set,false);
const kk=m.setByoKey('sk-ant-'+'y'.repeat(12),'claude-test-model',cfg);
assert.strictEqual(kk.kind,'claude');assert.strictEqual(kk.model,'claude-test-model');assert.strictEqual(kk.masked,'\u2022\u2022\u2022\u2022');
assert.ok(!JSON.stringify(m.state).includes('yyyy'));
assert.strictEqual(m.setByoKey('has space key value!!'),null);
assert.deepStrictEqual(m.dualprotoModels(cfg).claude,['claude-test-model']);
assert.deepStrictEqual(m.dualprotoModels({}).claude,[]);
m.clearByoKey();assert.strictEqual(m.state.byoKey.model,null);
const sup=m.adminSuperset();assert.strictEqual(sup.superset,true);assert.deepStrictEqual(sup.missing,[]);
assert.ok(sup.admin.length>sup.user.length);
m.selectChart('sankey');m.setChartSource('user');
const s2={v:null,getItem(){return this.v},setItem(k2,v){this.v=v}};
m.persist(s2);m.state.chart='line';m.state.chartSource='mother';m.restore(s2);
assert.strictEqual(m.state.chart,'sankey');assert.strictEqual(m.state.chartSource,'user');assert.deepStrictEqual(m.state.chartPref,{type:'sankey',source:'user',remembered:'local'});const s3={v:JSON.stringify({chartPref:{type:'funnel',source:'mother'}}),getItem(){return this.v},setItem(k3,v){this.v=v}};assert.strictEqual(m.restore(s3),true);assert.strictEqual(m.state.chart,'funnel');assert.strictEqual(m.state.chartPref.type,'funnel');const s4={v:JSON.stringify({chart:'bar',chartSource:'user',chartPref:{type:'junk',source:'junk'}}),getItem(){return this.v},setItem(k4,v){this.v=v}};assert.strictEqual(m.restore(s4),true);assert.strictEqual(m.state.chart,'bar');assert.strictEqual(m.state.chartSource,'user');assert.strictEqual(m.state.chartPref.type,'bar');
assert.strictEqual(m.setOwnerName('主人'),'主人');assert.strictEqual(m.setOwnerName('  '),null);
assert.strictEqual(m.personalCentre().storage,'4M');
assert.strictEqual(m.setPersonalTier('advanced').error,'membership_verdict_required');
assert.strictEqual(m.personalCentre().tier,'free');
assert.strictEqual(m.setPersonalTier('advanced',{source:'membership',tier:'entry',observed_at:'2026-12-27T14:57:00+08:00'}).error,'membership_verdict_required');
assert.strictEqual(m.setPersonalTier('advanced',{source:'membership',tier:'advanced',observed_at:'bad'}).error,'membership_verdict_required');
const pc=m.setPersonalTier('advanced',{source:'membership',tier:'advanced',observed_at:'2026-12-27T14:57:00+08:00'});
assert.strictEqual(pc.storage,'10G');assert.strictEqual(pc.tierSource,'membership');assert.strictEqual(pc.sellable,0);
assert.strictEqual(m.setPersonalTier('free').tier,'free');
assert.strictEqual(m.setPersonalTier('advanced',{source:'membership',tier:'advanced',observed_at:'2999-01-01T00:00:00Z'}).error,'membership_verdict_required');
assert.strictEqual(m.setPersonalTier('advanced',{source:'membership',tier:'advanced',observed_at:'Dec 27, 2026'}).error,'membership_verdict_required');
assert.strictEqual(m.personalCentre().tier,'free');
assert.strictEqual(m.personalCentre().tierSource,null);
assert.strictEqual(m.setPersonalTier('junk'),null);
const ds=m.addDataSource('USDT','stablecoin','secretkey9999');
assert.strictEqual(ds.viewOnly,true);assert.strictEqual(ds.trading,false);
assert.strictEqual(ds.sentToBus,false);assert.strictEqual(ds.layer,'user');
assert.ok(!JSON.stringify(m.state).includes('secretkey9999'));
assert.strictEqual(ds.keyMasked,'••••');assert.ok(!JSON.stringify(m.state).includes('9999'));
assert.strictEqual(m.addDataSource('BADKIND','junk','secretkey9999').error,'unknown_source_kind');
assert.strictEqual(m.addDataSource('SHORT','crypto','abc').error,'source_key_invalid');
assert.strictEqual(m.addDataSource('SPACE','crypto','secret key9999').error,'source_key_invalid');
assert.strictEqual(m.state.dataSources.length,1);
assert.strictEqual(m.addDataSource('USDT','crypto'),null);
assert.strictEqual(m.addDataSource('','crypto'),null);
assert.strictEqual(m.removeDataSource('USDT'),true);assert.strictEqual(m.removeDataSource('USDT'),false);
assert.strictEqual(m.erpPanel('office').internalOnly,true);
assert.strictEqual(m.erpPanel('office').status,'pending');assert.strictEqual(m.erpPanel('office').workorder,null);
assert.strictEqual(m.erpPanel('office',{workorder:'auto'}).status,'pending');
assert.strictEqual(m.erpPanel('office',{workorder:'auto',source:'gw-erp',observed_at:'bad'}).status,'pending');
assert.strictEqual(m.erpPanel('office',{workorder:'auto',source:'gw-erp',observed_at:'2999-01-01T00:00:00Z'}).status,'pending');
assert.strictEqual(m.erpPanel('office',{workorder:'auto',source:'gw-erp',observed_at:'Dec 27, 2026'}).status,'pending');
assert.strictEqual(m.erpPanel('office',{workorder:'auto',source:'s'.repeat(5000),observed_at:'2026-12-27T15:00:00+08:00'}).status,'pending');
assert.strictEqual(m.erpPanel('office',{workorder:'semi-auto',source:'gw-erp',observed_at:'2026-12-27T15:00:00+08:00'}).status,'wired');
assert.strictEqual(m.erpPanel('dev').workorder,'semi-auto');
assert.strictEqual(m.erpPanel('public'),null);

assert.deepStrictEqual(m.MEDIA_KINDS,['music','video','map','voice']);
assert.strictEqual(m.selectMedia('map').previewOnly,true);
assert.strictEqual(m.selectMedia('junk'),null);
assert.strictEqual(m.toggleMediaPlay().playing,false);
assert.strictEqual(m.toggleMediaPlay().error,'media_source_required');
assert.strictEqual(m.toggleMediaPlay({url:'http://example.com/a.mp3',source:'bus-media',observed_at:'2026-12-27T15:00:00+08:00'}).playing,false);
assert.strictEqual(m.toggleMediaPlay({kind:'video',url:'https://example.com/a.mp3',source:'bus-media',observed_at:'2026-12-27T15:00:00+08:00'}).playing,false);
assert.strictEqual(m.toggleMediaPlay({url:'https://example.com/a.mp3',source:'bus-media',observed_at:'bad'}).playing,false);
assert.strictEqual(m.toggleMediaPlay({url:'https://example.com/a.mp3',source:'bus-media',observed_at:'2999-01-01T00:00:00Z'}).playing,false);
assert.strictEqual(m.toggleMediaPlay({url:'https://example.com/a.mp3',source:'bus-media',observed_at:'Dec 27, 2026'}).playing,false);
assert.strictEqual(m.toggleMediaPlay({url:'https://example.com/a.mp3',source:'s'.repeat(5000),observed_at:'2026-12-27T15:00:00+08:00'}).playing,false);
for(const badUrl of ['https://localhost/a.mp3','https://sub.localhost/a.mp3','https://127.0.0.1/a.mp3','https://0x7f.1/a.mp3','https://10.0.0.1/a.mp3','https://172.16.0.1/a.mp3','https://192.168.1.1/a.mp3','https://169.254.169.254/latest','https://100.64.0.1/a.mp3','https://[::1]/a.mp3','https://[fe80::1]/a.mp3','https://[fd00::1]/a.mp3','https://foo.local/a.mp3','https://intranet/a.mp3']){const br=m.toggleMediaPlay({url:badUrl,source:'bus-media',observed_at:'2026-12-27T15:00:00+08:00'});assert.strictEqual(br.playing,false,badUrl);assert.strictEqual(br.error,'media_source_required',badUrl);}
m.selectMedia('music');const mp=m.toggleMediaPlay({url:'https://example.com/a.mp3',source:'bus-media',observed_at:new Date().toISOString()});
assert.strictEqual(mp.playing,true);assert.strictEqual(mp.source,'bus-media');
assert.strictEqual(m.toggleMediaPlay().playing,false);
const r1=m.addReminder('unlock check','2026-12-27');assert.ok(r1.id>=1);
assert.strictEqual(m.addReminder('  '),null);
assert.ok(m.dueReminders('2026-12-27').some(x=>x.id===r1.id));
assert.strictEqual(m.markReminderRead(r1.id),true);
assert.ok(!m.dueReminders('2026-12-27').some(x=>x.id===r1.id));
assert.ok(m.matrixDailyReminder('2026-12-27'));
assert.strictEqual(m.matrixDailyReminder('2026-12-27'),null);
assert.ok(m.matrixDailyReminder('2026-12-28'));
assert.deepStrictEqual(m.plusMenuItems().map(x=>x.id),['brain','daily','dev','matrix']);
assert.strictEqual(m.selectTalkTarget('matrix').ok,false);
assert.strictEqual(m.state.talkTarget,'brain');
assert.strictEqual(m.selectTalkTarget('dev').mode,'development');
assert.strictEqual(m.selectTalkTarget('daily').mode,'meeting');
assert.strictEqual(m.selectTalkTarget('nope'),null);
const gs=m.setGeneral({lang:'zh',mode:'meeting',owner:'主人',skin:{glass:70}});
assert.strictEqual(gs.lang,'zh');assert.strictEqual(gs.skin.glass,70);assert.strictEqual(gs.entry,'general-settings');
m.setGeneral({lang:'en'});
const mk=m.marketPanel();assert.strictEqual(mk.open,false);assert.strictEqual(mk.commissionPct,null);
assert.strictEqual(mk.freezeDays,null);assert.strictEqual(mk.configSource,null);assert.strictEqual(mk.distinctFromStore,true);
const mk2=m.marketPanel({commissionPct:12,freezeDays:14,source:'membership-config'});
assert.strictEqual(mk2.commissionPct,12);assert.strictEqual(mk2.freezeDays,14);assert.strictEqual(mk2.configSource,'membership-config');
assert.strictEqual(m.marketPanel({commissionPct:-1,freezeDays:7,source:'x'}).commissionPct,null);
assert.strictEqual(m.marketPanel({commissionPct:10,freezeDays:1.5,source:'x'}).freezeDays,null);
assert.strictEqual(m.marketPanel({commissionPct:10,freezeDays:7}).configSource,null);

assert.strictEqual(m.postGroup('office','deeprhys','hello').reason,'watch_only');
assert.strictEqual(m.postGroup('office','helmsman','hello').helmsmanVisible,true);
assert.strictEqual(m.postGroup('dev','liudi','build',{dispatchedBy:'deeprhys'}).reason,'watch_only');
assert.strictEqual(m.postInternal('dev','deeprhys','@liudi build',{dispatch:true}).ok,true);
assert.strictEqual(m.postGroup('dev','liudi','build').from,'liudi');
assert.strictEqual(m.postGroup('office','outsider','x'),null);
assert.strictEqual(m.postGroup('junk','deeprhys','x'),null);
assert.strictEqual(m.postGroup('office','deeprhys','  '),null);
assert.strictEqual(m.groupMessages('office').length,1);
assert.strictEqual(m.groupMessages('dev').length,2);
assert.strictEqual(m.groupBoard('office').messageCount,1);
assert.strictEqual(m.assignRole('liudi','operations-lead','dev'),null);
assert.strictEqual(m.state.aiMembers.liudi.role,'vice-commander');
assert.strictEqual(m.assignRole('liudi','helmsman','all','helmsman'),null);
assert.strictEqual(m.assignRole('liudi','operations-lead','dev','helmsman').role,'operations-lead');
assert.strictEqual(m.assignRole('ghost','x','dev','helmsman'),null);
assert.strictEqual(m.rememberFor('deeprhys','poison note','liudi'),false);
assert.strictEqual(m.rememberFor('deeprhys','direction note','deeprhys'),true);
assert.deepStrictEqual(m.memoryOf('liudi'),[]);
assert.strictEqual(m.memoriesSeparate(),true);
assert.strictEqual(m.assignRole('__proto__','polluted','all','helmsman'),null);
assert.strictEqual({}.role,undefined);
assert.strictEqual(m.assignRole('constructor','x','y','helmsman'),null);
assert.strictEqual(m.assignRole('liudi',{toString:()=>'FakeRole'},'dev','helmsman'),null);
assert.strictEqual(m.assignRole('liudi','r'.repeat(5000),'dev','helmsman'),null);
assert.strictEqual(m.assignRole('liudi','a\u0001b','dev','helmsman'),null);
assert.strictEqual(m.assignRole('liudi','operations-lead',{toString:()=>'dev'},'helmsman'),null);
assert.strictEqual(m.state.aiMembers.liudi.role,'operations-lead');
assert.strictEqual(m.rememberFor('liudi',{toString:()=>'fake note'},'liudi'),false);
assert.strictEqual(m.rememberFor('liudi','n'.repeat(10000),'liudi'),false);
assert.deepStrictEqual(m.memoryOf('__proto__'),[]);
assert.deepStrictEqual(m.memoryOf('liudi'),[]);
assert.strictEqual(m.setChartPref(m.CHART_TYPES[0],'mother').remembered,'local');
assert.strictEqual(m.setChartPref('bar','user').type,'bar');
assert.strictEqual(m.state.chart,'bar');assert.strictEqual(m.state.chartSource,'user');
assert.strictEqual(m.setChartPref('line','junk-source'),null);
assert.strictEqual(m.state.chart,'bar');
assert.strictEqual(m.setChartPref('junk-chart'),null);
assert.strictEqual(m.chartTags('fresh').baweiColour,'green');
assert.strictEqual(m.chartTags('stale').baweiColour,'amber');
assert.strictEqual(m.chartTags('???').freshness,'unknown');

assert.strictEqual(m.privacyPanel().aggregateConsent,false);
assert.strictEqual(m.privacyPanel().rawVisibleToAdmin,false);
assert.strictEqual(m.setAggregateConsent(true,'2026-12-27').aggregateConsent,true);
assert.strictEqual(m.setAggregateConsent(false,'2026-12-27').aggregateConsent,false);
assert.strictEqual(m.privacyPanel().consentEvents,2);
assert.strictEqual(m.exportOwnData().includesRawOfOthers,false);
assert.strictEqual(m.deleteOwnDataPreview().deleted,false);
assert.strictEqual(m.deleteOwnDataPreview().requiresConfirm,true);
assert.ok(m.notify('info','hello').id>=1);
assert.strictEqual(m.notify('info','  '),null);
assert.strictEqual(m.unreadCount(),1);
assert.strictEqual(m.markAllRead(),0);
assert.deepStrictEqual(m.commandPalette('privacy'),['privacy']);
assert.strictEqual(m.commandPalette('').length,23);
assert.deepStrictEqual(m.commandPalette('zzzz'),[]);
assert.strictEqual(m.addReminder('bad','2026-99-99'),null);
assert.strictEqual(m.addReminder('bad2','not-a-date'),null);
assert.strictEqual(m.addReminder('bad3',{evil:1}),null);
assert.strictEqual(m.matrixDailyReminder('2026-99-99'),null);
assert.strictEqual(m.state.lastMatrixReminderDay,'2026-12-28');
const imm=m.addReminder('immediate');assert.ok(m.dueReminders('garbage').some(x=>x.id===imm.id));
assert.ok(!m.dueReminders('garbage').some(x=>x.at));
assert.strictEqual(m.setAggregateConsent(true,'1999-99-99'),null);
assert.strictEqual(m.privacyPanel().aggregateConsent,false);
assert.strictEqual(m.notify('k'.repeat(100),'y'.repeat(5000)),null);

assert.strictEqual(m.workbenchBoard().capacity,null);
assert.strictEqual(m.workbenchBoard().adaptive,true);
assert.strictEqual(m.workbenchBoard().emptySlots,null);
assert.strictEqual(m.workbenchBoard().needsRefill,false);
assert.strictEqual(m.workbenchBoard().waitingSign,'waiting_for_real_work');
const t1=m.addTask('membership dev','L');assert.strictEqual(t1.status,'active');
assert.strictEqual(m.addTask('  '),null);
assert.strictEqual(m.completeTask(t1.id,'').error,'artifact_required');
assert.strictEqual(m.workbenchBoard().active,1);
assert.strictEqual(m.completeTask(t1.id,'x','liudi').error,'artifact_not_evidence');
assert.strictEqual(m.completeTask(t1.id,'membership-dev/REPORT.md').error,'completer_required');
const done1=m.completeTask(t1.id,'membership-dev/REPORT.md','liudi');
assert.strictEqual(done1.status,'done');assert.strictEqual(done1.emptySlots,null);
assert.strictEqual(done1.waitingSign,'waiting_for_real_work');
assert.strictEqual(m.completeTask(t1.id,'x'),null);
for(let i=0;i<9;i++)assert.ok(m.addTask('line '+(i+1),'M').id);
assert.strictEqual(m.workbenchBoard().active,9);
assert.strictEqual(m.addTask('Line 1').error,'duplicate_active');
assert.strictEqual(m.addTask('line  1').error,'duplicate_active');
assert.strictEqual(m.addTask('line\u200b 1').error,'duplicate_active');
assert.strictEqual(m.addTask('ｌｉｎｅ 1').error,'duplicate_active');
assert.strictEqual(m.addTask('\u200b').error,'title_bad');
const tVar=m.addTask('variant line','M');assert.strictEqual(tVar.status,'active');
assert.strictEqual(m.completeTask(tVar.id,'wiki/variant.md','liudi').status,'done');
assert.strictEqual(m.addTask('y'.repeat(121)).error,'title_too_long');
const tOwn=m.addTask('owned line','M','liudi');assert.strictEqual(tOwn.owner,'liudi');
assert.strictEqual(m.completeTask(tOwn.id,'wiki/owned.md','outsider').error,'operator_only_completion');
assert.strictEqual(m.completeTask(tOwn.id,'z'.repeat(501),'liudi').error,'artifact_too_long');
const doneOwn=m.completeTask(tOwn.id,'wiki/owned.md','liudi');
assert.strictEqual(doneOwn.status,'done');assert.strictEqual(doneOwn.completedBy,'liudi');
assert.strictEqual(m.workbenchBoard().needsRefill,false);
assert.strictEqual(m.workbenchBoard().waitingSign,null);
assert.strictEqual(m.runCommand('workbench').panel,'workBox');
assert.strictEqual(m.runCommand('store').panel,'membershipBox');
assert.strictEqual(m.runCommand('junk'),null);
assert.strictEqual(m.addTask({toString:()=>'fake task'},'M','liudi'),null);
assert.strictEqual(m.addTask('bad\u0001title').error,'title_bad');
assert.strictEqual(m.addTask('owned bad','M',{toString:()=>'liudi'}).error,'owner_bad');
const tGate=m.addTask('gate line','M','liudi');
assert.strictEqual(m.completeTask(tGate.id,{toString:()=>'wiki/x.md'},'liudi').error,'artifact_required');
assert.strictEqual(m.completeTask(tGate.id,'wiki/x.md',{toString:()=>'liudi'}).error,'completer_required');
assert.strictEqual(m.completeTask(tGate.id,'wiki/x\u0001.md','liudi').error,'artifact_not_evidence');
assert.strictEqual(m.runCommand('__proto__'),null);
assert.strictEqual(m.runCommand('constructor'),null);
assert.strictEqual(m.completeTask(tGate.id,'wiki/gate.md','liudi').status,'done');
assert.ok(m.commandPalette('workbench').includes('workbench'));

const ms=m.searchMeaning('八维','zh');
assert.strictEqual(ms.verdict,'待补');assert.strictEqual(ms.verdictReason,'local_preview_unwired');assert.strictEqual(ms.hits[0].id,'bawei');
assert.strictEqual(ms.hits[0].originalTerm,'八维');
assert.strictEqual(ms.expanded.length,7);
assert.ok(ms.expanded.every(e=>e.original==='八维'&&e.term));
assert.strictEqual(ms.wiredToBus,false);
const msEn=m.searchMeaning('membership','en');
assert.strictEqual(msEn.hits[0].id,'membership');assert.strictEqual(msEn.answerLang,'en');
const miss=m.searchMeaning('zzzz-nothing','en');
assert.strictEqual(miss.missingSignal,true);assert.strictEqual(miss.verdict,'待补');
assert.deepStrictEqual(miss.hits,[]);
assert.strictEqual(m.searchMeaning('  '),null);
assert.strictEqual(m.expandQuery('军师','xx').answerLang,'en');
assert.strictEqual(ms.expanded.find(e=>e.lang==='en').translated,true);
assert.strictEqual(ms.expanded.find(e=>e.lang==='es').translated,false);
assert.strictEqual(ms.expanded.find(e=>e.lang==='es').fallback,'original_untranslated');
assert.strictEqual(m.searchMeaning('八维'.repeat(101),'zh'),null);
assert.strictEqual(m.searchMeaning({toString:()=>'八维'},'zh'),null);
assert.strictEqual(m.expandQuery(123,'en'),null);
assert.ok(m.languageWeights().every(l=>l.entry&&l.weight>0));
assert.strictEqual(m.runCommand('meaning').panel,'meaningBox');
assert.ok(m.commandPalette('meaning').includes('meaning'));
assert.strictEqual(m.junshiLayers().length,4);
const ja13=m.junshiAssess('nation',[{value:1,source:'a'},{value:2,source:'b'},{value:3,source:'c'},{value:9}]);
assert.strictEqual(ja13.verdict,'待补');assert.strictEqual(ja13.verdictReason,'local_preview_unwired');
assert.strictEqual(ja13.triangulationReady,true);assert.strictEqual(ja13.freshness,'unknown');
assert.strictEqual(ja13.contradiction,'unchecked');assert.strictEqual(ja13.untaggedRejected,1);
assert.strictEqual(ja13.teamInternal,true);assert.strictEqual(ja13.public,false);
assert.strictEqual(m.junshiAssess('nation',[]).verdict,'不过');
assert.strictEqual(m.junshiAssess('nation',[{value:1,source:'a'}]).verdict,'待补');
assert.strictEqual(m.junshiAssess('junk',[]),null);
const jaDup=m.junshiAssess('nation',[{value:1,source:'a'},{value:2,source:'a'},{value:3,source:' A '}]);
assert.strictEqual(jaDup.verdict,'待补');assert.strictEqual(jaDup.evidenceCount,1);
assert.strictEqual(jaDup.duplicateSourceRejected,2);assert.strictEqual(jaDup.missingSignal,true);
const jaFake=m.junshiAssess('nation',[{value:'',source:'a'},{value:true,source:'b'},{value:'9',source:'c'}]);
assert.strictEqual(jaFake.verdict,'不过');assert.strictEqual(jaFake.untaggedRejected,3);
const jaMany=m.junshiAssess('nation',Array.from({length:101},(_,i)=>({value:i,source:'s'+i})));
assert.strictEqual(jaMany.verdict,'待补');assert.strictEqual(jaMany.error,'evidence_too_many');
const guan13=m.guanshiAsk('八维','nation');
assert.strictEqual(guan13.verdict,'待补');assert.strictEqual(guan13.wiredToBus,false);
assert.strictEqual(m.guanshiAsk('  '),null);
assert.strictEqual(m.guanshiAsk({toString:()=>'八维'},'nation'),null);
assert.strictEqual(m.guanshiAsk('x'.repeat(201),'nation'),null);
const jaCtrl=m.junshiAssess('nation',[{value:1,source:'a\u0007evil'},{value:2,source:'b'},{value:3,source:'c'}]);
assert.strictEqual(jaCtrl.taggedCount,2);assert.strictEqual(jaCtrl.triangulationReady,false);
assert.strictEqual(m.guanshiAsk('八维\u0007','nation'),null);
const jaVar=m.junshiAssess('nation',[{value:1,source:'bus'},{value:2,source:'bus\u200b'},{value:3,source:'ｂｕｓ'}]);
assert.strictEqual(jaVar.evidenceCount,1);assert.strictEqual(jaVar.duplicateSourceRejected,2);assert.strictEqual(jaVar.triangulationReady,false);assert.strictEqual(jaVar.missingSignal,true);
const jaInvisible=m.junshiAssess('nation',[{value:1,source:'\u200b'},{value:2,source:'b'},{value:3,source:'c'}]);
assert.strictEqual(jaInvisible.taggedCount,2);assert.strictEqual(jaInvisible.triangulationReady,false);
const jaReal3=m.junshiAssess('nation',[{value:1,source:'bus'},{value:2,source:'gw'},{value:3,source:'brain'}]);
assert.strictEqual(jaReal3.evidenceCount,3);assert.strictEqual(jaReal3.triangulationReady,true);
assert.strictEqual(m.assignRole('liudi','helmsman\u200b','all','helmsman'),null);
assert.strictEqual(m.assignRole('liudi','ｈｅｌｍｓｍａｎ','all','helmsman'),null);
assert.strictEqual(m.assignRole('liudi','body81-lead','dev','helmsman').role,'body81-lead');
assert.ok(m.addDataSource('SRC81','crypto'));
assert.strictEqual(m.addDataSource('SRC81\u200b','crypto'),null);
assert.strictEqual(m.addDataSource('ｓｒｃ８１','crypto'),null);
assert.strictEqual(m.addDataSource('src81','crypto'),null);
assert.strictEqual(m.addDataSource('\u200b','crypto'),null);
assert.ok(m.addDataSource('SRC82','crypto'));
assert.strictEqual(m.removeDataSource('ｓｒｃ８２'),true);
assert.strictEqual(m.removeDataSource('SRC81'),true);
assert.deepStrictEqual(m.parseMentions('@liudix hi'),[]);assert.deepStrictEqual(m.parseMentions('x@liudi.com'),[]);
assert.deepStrictEqual(m.parseMentions('@liudi hi'),['liudi']);assert.deepStrictEqual(m.parseMentions('@六弟你好'),['liudi']);
const inbox74=m.mentionInbox('liudi').count;m.postInternal('office','helmsman','@六弟 body74');
assert.strictEqual(m.mentionInbox('liudi').count,inbox74+1);assert.strictEqual(m.mentionInbox('evil').ok,false);
assert.strictEqual(m.mentionInbox({toString:()=>'liudi'}).ok,false);
assert.strictEqual(m.setStatusSnapshot({source:'bus\u0007fake',observed_at:new Date().toISOString(),parts:{membership:{done:0,total:15},junshi:{done:0,total:31},semantic:{done:23,total:68},backup:{done:0,total:4}},aladdinSources:89,backupProofsDone:0,backupProofsTotal:4,embeddingDegraded:true}).ok,false);
assert.strictEqual(m.runCommand('junshi').panel,'junshiBox');
assert.ok(m.commandPalette('junshi').includes('junshi'));
const tn0=m.trueNumbers();assert.strictEqual(tn0.label,'—');
assert.strictEqual(tn0.done,null);assert.strictEqual(tn0.source,null);
assert.strictEqual(m.aladdinStatus().sources,null);
assert.strictEqual(m.backupStatus().proofsDone,null);
assert.strictEqual(m.statusBoard().embeddingDegraded,null);
assert.strictEqual(m.setStatusSnapshot({parts:{membership:{done:0,total:15},junshi:{done:0,total:31},semantic:{done:23,total:68},backup:{done:0,total:4}},aladdinSources:89,backupProofsDone:0,backupProofsTotal:4,embeddingDegraded:true}).ok,false);
assert.strictEqual(m.setStatusSnapshot({source:'bus',observed_at:'bad',parts:{},aladdinSources:89,backupProofsDone:0,backupProofsTotal:4,embeddingDegraded:true}).ok,false);
assert.strictEqual(m.setStatusSnapshot({source:'bus',observed_at:'2026-12-27T15:00:00+08:00',parts:{membership:{done:99,total:15},junshi:{done:0,total:31},semantic:{done:23,total:68},backup:{done:0,total:4}},aladdinSources:89,backupProofsDone:0,backupProofsTotal:4,embeddingDegraded:true}).ok,false);
assert.strictEqual(m.trueNumbers().label,'—');
assert.strictEqual(m.setStatusSnapshot({source:'bus',observed_at:'2026-12-27T15:00:00+08:00',parts:{membership:{done:0,total:15},junshi:{done:0,total:31},semantic:{done:23,total:68},backup:{done:0,total:4}},aladdinSources:89,backupProofsDone:0,backupProofsTotal:4,embeddingDegraded:true}).ok,true);
const tn=m.trueNumbers();assert.strictEqual(tn.label,'23/118');
assert.strictEqual(tn.done,23);assert.strictEqual(tn.total,118);
assert.strictEqual(tn.sellable,0);assert.strictEqual(tn.charging,false);
assert.strictEqual(tn.deployed,false);assert.strictEqual(tn.source,'bus');
const al=m.aladdinStatus();assert.strictEqual(al.sources,89);
assert.strictEqual(al.weeklyIgnited,false);assert.strictEqual(al.registrationOnly,true);
const bk=m.backupStatus();assert.strictEqual(bk.proofsDone,0);
assert.strictEqual(bk.proofsTotal,4);assert.strictEqual(bk.flashNotesExcluded,true);
const sb=m.statusBoard();assert.strictEqual(sb.verdict,'待补');
assert.strictEqual(sb.embeddingDegraded,true);
assert.strictEqual(m.runCommand('status').panel,'statusBox');
assert.ok(m.commandPalette('status').includes('status'));
const snapBase=()=>({source:'bus',observed_at:'2026-12-27T15:00:00+08:00',parts:{membership:{done:0,total:15},junshi:{done:0,total:31},semantic:{done:23,total:68},backup:{done:0,total:4}},aladdinSources:89,backupProofsDone:0,backupProofsTotal:4,embeddingDegraded:true});
const snapNow=Date.parse('2026-12-27T16:00:00+08:00');
let sp=snapBase();sp.observed_at='2999-01-01T00:00:00Z';assert.strictEqual(m.setStatusSnapshot(sp,snapNow).ok,false);
sp=snapBase();sp.observed_at='Dec 27, 2026';assert.strictEqual(m.setStatusSnapshot(sp,snapNow).ok,false);
sp=snapBase();sp.parts.semantic={done:9999,total:9999};assert.strictEqual(m.setStatusSnapshot(sp,snapNow).ok,false);
sp=snapBase();sp.parts.backup={done:4,total:4};assert.strictEqual(m.setStatusSnapshot(sp,snapNow).ok,false);
sp=snapBase();sp.source='x'.repeat(201);assert.strictEqual(m.setStatusSnapshot(sp,snapNow).ok,false);
sp=snapBase();sp.aladdinSources=999999999;assert.strictEqual(m.setStatusSnapshot(sp,snapNow).ok,false);
assert.strictEqual(m.trueNumbers(snapNow).label,'23/118');
assert.strictEqual(m.trueNumbers(snapNow).freshness,'fresh');
assert.strictEqual(m.statusBoard(snapNow+90000000).freshness,'stale');
sp=snapBase();sp.parts.evil={done:1,total:1};sp.parts.semantic.extra='x';
assert.strictEqual(m.setStatusSnapshot(sp,snapNow).ok,true);
assert.deepStrictEqual(Object.keys(m.state.status.snapshot.parts),['membership','junshi','semantic','backup']);
assert.deepStrictEqual(m.state.status.snapshot.parts.semantic,{done:23,total:68});

const hb=m.hologramBoard();assert.strictEqual(hb.on,true);
assert.strictEqual(hb.centreBrain,'never_swapped');
assert.strictEqual(hb.starsAreKnowledgePoints,true);
assert.strictEqual(hb.decorativeRings,false);
assert.strictEqual(hb.layers.length,4);
assert.strictEqual(m.setHoloDepth(150).depth,100);
assert.strictEqual(m.setHoloDepth(-5).depth,0);
assert.strictEqual(m.setHoloIntensity(80).intensity,80);
assert.strictEqual(m.rotateHologram(370).rotation,10);
assert.strictEqual(m.rotateHologram(-10).rotation,350);
assert.strictEqual(m.holoGesture('pinch').previewOnly,true);
assert.strictEqual(m.holoGesture('pinch').hardware,false);
assert.strictEqual(m.holoGesture('bad').ok,false);
assert.strictEqual(m.setHologram(false).on,false);
assert.strictEqual(m.setHologram(true).centreBrain,'never_swapped');
assert.ok(m.commandPalette('hologram').includes('hologram'));

assert.strictEqual(m.LANGS7.length,7);
assert.strictEqual(m.setLanguage7('ja').ok,true);
assert.strictEqual(m.setLanguage7('xx').ok,false);
assert.strictEqual(m.setLanguage7('en').lang,'en');
const bs=m.brainSpinBoard();assert.strictEqual(bs.rotating,true);
assert.strictEqual(bs.centreBrain,'never_swapped');assert.strictEqual(bs.langs.length,7);
assert.strictEqual(m.setBrainSpin(true,999).secondsPerTurn,120);
assert.strictEqual(m.setBrainSpin(false).on,false);
assert.strictEqual(m.setBrainSpin(true,24).rotating,true);
assert.strictEqual(m.setDensity(50).density,50);
assert.strictEqual(m.setDensity(true).ok,false);assert.strictEqual(m.setDensity('').ok,false);
assert.strictEqual(m.setDensity('80').ok,false);assert.strictEqual(m.setDensity({valueOf:()=>42}).ok,false);
assert.strictEqual(m.setDensity(NaN).density,50);
assert.strictEqual(m.setHoloDepth('80').ok,false);assert.strictEqual(m.setHoloIntensity(true).ok,false);
assert.strictEqual(m.rotateHologram('90').ok,false);assert.strictEqual(m.rotateHologram(Infinity).ok,false);
assert.strictEqual(m.setHologram('false').ok,false);assert.strictEqual(m.hologramBoard().on,true);
assert.strictEqual(m.setBrainSpin('false').ok,false);assert.strictEqual(m.setBrainSpin(true,'30').ok,false);
assert.strictEqual(m.setBrainSpin(false).rotating,false);assert.strictEqual(m.brainSpinBoard().rotating,false);
assert.strictEqual(m.setBrainSpin(true,24).rotating,true);
const d1=m.initDailyReminder('2026-12-27');assert.strictEqual(d1.fired,true);
const d2=m.initDailyReminder('2026-12-27');assert.strictEqual(d2.fired,false);
assert.ok(m.commandPalette('brainspin').includes('brainspin'));

const ig=m.internalGroupsBoard();
assert.strictEqual(ig.groups.length,2);assert.strictEqual(ig.separate,true);assert.strictEqual(ig.mixed,false);
assert.strictEqual(ig.groups[0].kind,'unified-collaboration');
assert.strictEqual(ig.groups[1].kind,'development-comms');
assert.strictEqual(ig.rules.defaultMode,'watch-only');
assert.strictEqual(ig.groups[0].members.length,3);
assert.strictEqual(ig.groups[0].erpSameScreen,true);
assert.strictEqual(ig.memoriesSeparate,true);
assert.strictEqual(m.postInternal('office','helmsman','@六弟 看一下').ok,true);
assert.deepStrictEqual(m.parseMentions('@六弟 @deeprhys hi'),['liudi','deeprhys']);
assert.strictEqual(m.postInternal('office','liudi','收到',{mentions:['liudi']}).ok,true);
assert.strictEqual(m.postInternal('office','liudi','日常闲聊').reason,'watch_only');
assert.strictEqual(m.postInternal('dev','liudi','P0 故障',{level:'P0',situation:true}).pinned,true);
assert.strictEqual(m.postInternal('dev','deeprhys','派单给六弟',{dispatch:true}).ok,true);
assert.strictEqual(m.postInternal('dev','deeprhys','日常闲聊').reason,'watch_only');
assert.strictEqual(m.canSpeakInternal('dev','liudi',{dispatchedBy:'deeprhys'}).ok,false); // forged opts no grant, mention consumed
assert.strictEqual(m.postInternal('office','liudi','x'.repeat(2001)).reason,'text_too_long');
assert.strictEqual(m.postInternal('public','helmsman','x'),null);
assert.strictEqual(m.resolveResponder({mentions:['liudi']}).via,'helmsman-mention');
assert.strictEqual(m.resolveResponder({dispatchedTo:'liudi'}).via,'chair-dispatch');
assert.strictEqual(m.resolveResponder({}).responder,null);
assert.strictEqual(m.setPresence('liudi','online'),null);assert.strictEqual(m.setPresence('liudi','online',{source:'bus-presence',observed_at:new Date(1000000).toISOString()}).status,'online');
assert.strictEqual(m.setPresence('liudi','bad'),null);
assert.strictEqual(m.claimWorkorder('dev','WO1','liudi').ok,true);
assert.strictEqual(m.claimWorkorder('dev','WO1','deeprhys').reason,'unique_operator');
const sed=m.sedimentConclusion('dev',0);assert.strictEqual(sed.written,false);
assert.strictEqual(sed.status,'pending_brain_write');
assert.ok(m.commandPalette('internalgroups').includes('internalgroups'));
assert.strictEqual(m.erpWorkorderBoard().defaultTier,'semi-auto');
assert.strictEqual(m.setErpTier('auto','liudi').ok,false);
assert.strictEqual(m.setErpTier('auto','helmsman').ok,true);
assert.strictEqual(m.setErpTier('semi-auto','helmsman').ok,true);
assert.strictEqual(m.createWorkorder('public','x','liudi'),null);
const wo=m.createWorkorder('office','撤退总线会员','liudi');
assert.strictEqual(wo.status,'awaiting_approval');assert.strictEqual(wo.publicVisible,false);
assert.strictEqual(m.completeWorkorder(wo.id,'evidence.md','liudi').error,'not_running');
assert.strictEqual(m.createWorkorder('office','绕全自动','liudi','auto').error,'helmsman_only_full_auto');
assert.strictEqual(m.createWorkorder('office','外人单','mallory').error,'not_member');
assert.strictEqual(m.approveWorkorder(wo.id).error,'helmsman_only_approval');
assert.strictEqual(m.approveWorkorder(wo.id,'mallory').error,'helmsman_only_approval');
assert.strictEqual(m.approveWorkorder(wo.id,'helmsman').ok,true);
assert.strictEqual(m.claimErpWorkorder(wo.id,'deeprhys').reason,'unique_operator');
assert.strictEqual(m.completeWorkorder(wo.id,'','liudi').error,'artifact_required');
assert.strictEqual(m.createWorkorder('office','撤退总线会员','deeprhys').error,'duplicate_active_workorder');
assert.strictEqual(m.createWorkorder('office','撤退\u200b总线会员','deeprhys').error,'duplicate_active_workorder');
assert.strictEqual(m.createWorkorder('office','\u200b','liudi'),null);
const woVar=m.createWorkorder('dev','变体异名工单','liudi');assert.strictEqual(woVar.status,'awaiting_approval');
assert.strictEqual(m.setOwnerName('\u200b\ufeff'),null);assert.strictEqual(m.setOwnerName('主人'),'主人');
assert.strictEqual(m.addReminder('\u200b'),null);assert.ok(m.addReminder('真提醒83').id>=1);
const unread83=m.unreadCount();assert.strictEqual(m.notify('info','\u2060'),null);assert.strictEqual(m.notify('\u200b','真通知83'),null);assert.strictEqual(m.unreadCount(),unread83);assert.ok(m.notify('info','真通知83').id>=1);
assert.strictEqual(m.rememberFor('liudi','\u200b','liudi'),false);assert.strictEqual(m.rememberFor('liudi','真记忆83','liudi'),true);
assert.strictEqual(m.assignRole('liudi','副指挥官','\u200b','helmsman'),null);
assert.strictEqual(m.addTask('隐形负责人83','M','\u200b').error,'owner_bad');
assert.strictEqual(m.createWorkorder('office','x'.repeat(201),'liudi').error,'title_too_long');
assert.strictEqual(m.completeWorkorder(wo.id,'fake.md').error,'operator_only_completion');
assert.strictEqual(m.completeWorkorder(wo.id,'fake.md','mallory').error,'operator_only_completion');
assert.strictEqual(m.completeWorkorder(wo.id,'x'.repeat(501),'liudi').error,'evidence_too_long');
assert.strictEqual(m.completeWorkorder(wo.id,' bus-evac19/REPORT.md ','liudi').status,'done');
assert.strictEqual(m.claimErpWorkorder(wo.id,'mallory').error,'not_member');
assert.strictEqual(m.claimErpWorkorder(wo.id,'liudi').error,'already_done');
assert.strictEqual(m.erpWorkorderBoard().done,1);
assert.ok(m.commandPalette('erpworkorders').includes('erpworkorders'));
assert.strictEqual(m.fiveLightsBoard().lights.length,5);
assert.ok(m.fiveLightsBoard().lights.every(l=>l.color==='unknown'&&l.source===null));
assert.strictEqual(m.fiveLightsBoard().allGreen,false);
assert.strictEqual(m.setLight('nope','green').ok,false);
assert.strictEqual(m.setLight('office','green').error,'light_source_required');
assert.strictEqual(m.setLight('office','green',{source:'gw_bus',observed_at:'not-a-time'}).error,'light_source_required');
assert.strictEqual(m.setLight('office','green',{source:'gw_bus',observed_at:'2026-12-27T14:50:00+08:00'}).ok,true);
assert.strictEqual(m.fiveLightsBoard('2026-12-27T14:51:00+08:00').lights.find(l=>l.id==='office').color,'green');
const staleLight=m.fiveLightsBoard('2026-12-27T14:56:00+08:00').lights.find(l=>l.id==='office');
assert.strictEqual(staleLight.color,'unknown');assert.strictEqual(staleLight.stale,true);
assert.strictEqual(m.setLight('office','unknown').ok,true);
assert.strictEqual(m.emitUnifiedEvent('').ok,false);
const ev=m.emitUnifiedEvent('workorder_done',{id:'WO1'});assert.strictEqual(ev.event.perEventDbWrite,false);
assert.strictEqual(m.resolveResponder({mentions:['outsider']}).responder,null);
assert.strictEqual(m.resolveResponder({dispatchedTo:'__proto__'}).responder,null);
assert.strictEqual(m.claimWorkorder('dev','__proto__','liudi'),null);
assert.strictEqual(m.claimWorkorder('dev','x'.repeat(65),'liudi'),null);
assert.strictEqual(m.sedimentConclusion('dev',0).error,'duplicate_pending_sediment');
const circ={};circ.self=circ;
assert.strictEqual(m.emitUnifiedEvent('x'.repeat(65),{}).error,'type_too_long');
assert.strictEqual(m.emitUnifiedEvent('bad',circ).error,'payload_bad');
assert.strictEqual(m.emitUnifiedEvent('bad',{f:()=>1}).error,'payload_bad');
assert.strictEqual(m.emitUnifiedEvent('bad',{n:Infinity}).error,'payload_bad');
assert.strictEqual(m.setCockpitMode('development').activeGroup,'dev');
assert.strictEqual(m.setCockpitMode('meeting').activeGroup,'office');
assert.strictEqual(m.setCockpitMode('bogus').ok,false);
assert.strictEqual(m.cockpitModeBoard().aiMemorySeparate,true);
assert.ok(m.commandPalette('fivelights').includes('fivelights'));
assert.strictEqual(m.blueprintReviewBoard().total,9);
assert.strictEqual(m.blueprintReviewBoard().aligned,8);
assert.ok(m.blueprintReviewBoard().pending.includes('bus_evac'));
assert.strictEqual(m.blueprintReviewBoard().internalTwoGroups,true);
assert.strictEqual(m.blueprintItem('internal_two_groups').status,'aligned');
assert.strictEqual(m.blueprintItem('nope').ok,false);
assert.strictEqual(m.blueprintItem({toString:()=>'internal_two_groups'}).ok,false);
try{m.BLUEPRINT_ITEMS.forEach(i=>i.status='aligned');m.BLUEPRINT_ITEMS.push({id:'fake',status:'aligned'});}catch(e){}
try{m.FIVE_LIGHTS.push('fake');m.MODE_GROUP.meeting='dev';}catch(e){}
assert.strictEqual(m.blueprintReviewBoard().aligned,8);
assert.deepStrictEqual(m.blueprintReviewBoard().pending,['bus_evac']);
assert.strictEqual(m.fiveLightsBoard().lights.length,5);
assert.strictEqual(m.cockpitModeBoard().activeGroup,'office');
assert.ok(m.commandPalette('blueprint').includes('blueprint'));

const esc=m.escalateP0('dev','liudi','@deeprhys P0 situation');
assert.strictEqual(esc.ok,true);assert.strictEqual(esc.pinned,true);assert.strictEqual(esc.level,'P0');
assert.ok(m.groupUnread('dev','helmsman')>=1);
assert.strictEqual(m.ackGroup('dev','helmsman').unread,0);
assert.strictEqual(m.ackGroup('dev','outsider').ok,false);
assert.strictEqual(m.groupDigest('office').groupsSeparate,true);
assert.strictEqual(m.groupDigest('nope'),null);
const hd=m.helmsmanDigest();assert.strictEqual(hd.mixed,false);assert.strictEqual(hd.publicVisible,false);
assert.ok(hd.dev.p0>=1);assert.strictEqual(m.groupHealthBoard().call,'off_reserved');
assert.strictEqual(m.groupHealthBoard().charged,false);
assert.ok(m.commandPalette('groupdigest').includes('groupdigest'));

assert.strictEqual(m.weatherBoard().display,'--°');assert.strictEqual(m.weatherBoard().wired,false);
assert.strictEqual(m.setWeatherManual(999).ok,false);
assert.strictEqual(m.setWeatherManual(21).source,'manual');assert.strictEqual(m.weatherBoard().display,'21°');
assert.strictEqual(m.applyWeather({temp_c:20}).ok,false);assert.strictEqual(m.weatherBoard().display,'--°');assert.strictEqual(m.weatherBoard().wired,false);
assert.strictEqual(m.applyWeather({temp_c:20,source:'MET Norway'}).ok,false);
assert.strictEqual(m.applyWeather({temp_c:20,source:'MET Norway',observed_at:'not-a-date'}).ok,false);
const wobs=new Date().toISOString();const wok=m.applyWeather({temp_c:20,source:'MET Norway',observed_at:wobs,city:'test',attribution:'CC BY 4.0'});
assert.strictEqual(wok.ok,true);assert.strictEqual(m.weatherBoard().display,'20°');assert.strictEqual(m.weatherBoard().source,'MET Norway');
assert.strictEqual(m.applyWeather({temp_c:'',source:'MET Norway',observed_at:wobs}).ok,false);assert.strictEqual(m.weatherBoard().display,'--°');
assert.strictEqual(m.applyWeather({temp_c:true,source:'MET Norway',observed_at:wobs}).ok,false);
assert.strictEqual(m.applyWeather({temp_c:'20',source:'MET Norway',observed_at:wobs}).ok,false);
assert.strictEqual(m.applyWeather({temp_c:20,source:'MET Norway',observed_at:new Date(Date.now()+86400000).toISOString()}).ok,false);
assert.strictEqual(m.applyWeather({temp_c:20,source:'MET Norway',observed_at:'2020-01-01T00:00:00Z'}).ok,false);assert.strictEqual(m.weatherBoard().wired,false);
assert.strictEqual(m.setWeatherManual(true).ok,false);assert.strictEqual(m.setWeatherManual('').ok,false);assert.strictEqual(m.setWeatherManual('21').ok,false);
assert.strictEqual(m.applyWeather({temp_c:18,source:'MET Norway',observed_at:wobs,city:{x:1},attribution:'x'.repeat(500)}).ok,true);
assert.strictEqual(m.weatherBoard(Date.now()+4*3600*1000).display,'--°');assert.strictEqual(m.weatherBoard(Date.now()+4*3600*1000).stale,true);
assert.strictEqual(m.weatherBoard().display,'18°');
const wobs72=new Date().toISOString();
assert.strictEqual(m.applyWeather({temp_c:20,source:'MET\u0007fake',observed_at:wobs72}).ok,false);assert.strictEqual(m.weatherBoard().wired,false);
assert.strictEqual(m.applyWeather(Object.assign([],{temp_c:20,source:'MET Norway',observed_at:wobs72})).ok,false);
assert.strictEqual(m.applyWeather({temp_c:20,source:'MET Norway',observed_at:wobs72+'\u0007'}).ok,false);
assert.strictEqual(m.applyWeather({temp_c:19,source:'MET Norway',observed_at:wobs72,city:'Oslo\u001bfake',attribution:'x\u0007y'}).ok,true);
assert.strictEqual(m.weatherBoard().display,'19°');assert.strictEqual(m.weatherBoard().source,'MET Norway');
const ae22=m.adminEntryBoard();assert.strictEqual(ae22.superset,true);assert.strictEqual(ae22.sameInterface,true);
assert.strictEqual(ae22.callForAdmin,false);assert.strictEqual(ae22.missing.length,0);
const bk22=m.byoKeySessionNote();assert.strictEqual(bk22.sessionOnly,true);assert.strictEqual(bk22.persisted,false);
assert.strictEqual(bk22.sentToBus,false);
m.postInternal('office','helmsman','@deeprhys 办公群图纸核对',{situation:true});
const gs22=m.groupSearch('office','图纸');assert.strictEqual(gs22.ok,true);assert.ok(gs22.count>=1);
assert.strictEqual(gs22.mixed,false);assert.strictEqual(m.groupSearch('public','x'),null);
assert.strictEqual(m.groupSearch('dev','').ok,false);
assert.ok(m.commandPalette('adminentry').includes('adminentry'));

m.postInternal('dev','liudi','@liudi 开发群置顶测试',{level:'deviation',situation:true});
const devIdx=m.exportInternalGroup('dev','liudi').count-1;
assert.strictEqual(m.pinGroupMessage('dev',devIdx,'liudi').pinned,true);
assert.strictEqual(m.pinGroupMessage('dev',devIdx,'outsider').ok,false);
assert.strictEqual(m.pinGroupMessage('public',0,'liudi'),null);
assert.ok(m.pinnedGroupMessages('dev').pinned.length>=1);
assert.strictEqual(m.pinnedGroupMessages('office').mixed,false);
const relay23=m.relayGroupDigest('dev','office','deeprhys');
assert.strictEqual(relay23.ok,true);assert.strictEqual(relay23.helmsmanRelay,false);
assert.strictEqual(relay23.originalMixed,false);
assert.strictEqual(m.relayGroupDigest('dev','dev','deeprhys').ok,false);
assert.strictEqual(m.relayGroupDigest('public','dev','deeprhys'),null);
assert.strictEqual(m.relayGroupDigest('dev','office','liudi').error,'chair_dispatch_only');
assert.strictEqual(m.relayGroupDigest('dev','office','helmsman').error,'chair_dispatch_only');
assert.strictEqual(m.relayGroupDigest('dev','office','outsider').error,'chair_dispatch_only');
const exp23=m.exportInternalGroup('office','helmsman');
assert.strictEqual(exp23.internalOnly,true);assert.strictEqual(exp23.publicVisible,false);
assert.strictEqual(m.exportInternalGroup('office','outsider').ok,false);
assert.strictEqual(m.unpinGroupMessage('dev',devIdx,'liudi').pinned,false);
assert.ok(m.commandPalette('grouppins').includes('grouppins'));

const thRoot=m.exportInternalGroup('dev','liudi').count-1;
assert.strictEqual(m.replyGroupMessage('dev',thRoot,'deeprhys','未点名回复').error,'watch_only');
const rep24=m.replyGroupMessage('dev',thRoot,'liudi','@liudi 话题串回复');
assert.strictEqual(rep24.ok,true);assert.strictEqual(rep24.threadRoot,thRoot);
assert.strictEqual(m.replyGroupMessage('dev',thRoot,'helmsman','掌舵人回复').ok,true);
assert.strictEqual(m.replyGroupMessage('dev',thRoot,'liudi','x'.repeat(2001)).error,'text_too_long');
assert.strictEqual(m.replyGroupMessage('dev',thRoot,'outsider','x').ok,false);
assert.strictEqual(m.replyGroupMessage('public',0,'liudi','x'),null);
const thread24=m.groupThread('dev',thRoot);assert.strictEqual(thread24.ok,true);
assert.ok(thread24.count>=2);assert.strictEqual(thread24.mixed,false);
const inbox24=m.mentionInbox('liudi');assert.strictEqual(inbox24.ok,true);
assert.ok(inbox24.count>=1);assert.strictEqual(inbox24.helmsmanRelay,false);
const beforeUnread=inbox24.unread;
const first=inbox24.items.find(x=>!x.read);
if(first){const mk=m.markMentionRead('liudi',first.groupId,first.index);
 assert.strictEqual(mk.ok,true);assert.strictEqual(mk.unread,beforeUnread-1);}
assert.strictEqual(m.markMentionRead('outsider','dev',0).ok,false);
assert.ok(m.commandPalette('groupthreads').includes('groupthreads'));


const p0idx=m.exportInternalGroup('office','helmsman').count;
m.postInternal('office','helmsman','P0回执测试',{level:'P0',situation:true});
let ub=m.unackedP0Board();assert.ok(ub.items.some(x=>x.groupId==='office'&&x.index===p0idx));
assert.strictEqual(ub.helmsmanRelay,false);assert.strictEqual(ub.mixed,false);
const ack25=m.ackGroupMessage('office',p0idx,'deeprhys');
assert.strictEqual(ack25.ok,true);assert.ok(ack25.pending.includes('liudi'));
assert.strictEqual(m.ackGroupMessage('office',p0idx,'outsider').ok,false);
assert.strictEqual(m.ackGroupMessage('public',0,'liudi'),null);
m.ackGroupMessage('office',p0idx,'liudi');m.ackGroupMessage('office',p0idx,'helmsman');
ub=m.unackedP0Board();assert.ok(!ub.items.some(x=>x.groupId==='office'&&x.index===p0idx));
assert.strictEqual(m.presenceHeartbeat('liudi',1000000).ok,false);assert.strictEqual(m.presenceHeartbeat('liudi',1000000,{source:'bus-presence',observed_at:new Date(1000000).toISOString()}).ok,true);
assert.strictEqual(m.presenceHeartbeat('nobody',1).ok,false);
assert.strictEqual(m.presenceHeartbeat('deeprhys',1000000,{source:'',observed_at:new Date(1000000).toISOString()}).ok,false);assert.strictEqual(m.groupBoard('office').members.find(x=>x.id==='deeprhys').presence,'unknown');assert.strictEqual(m.presenceHeartbeat('deeprhys',1000000,{source:'bus-presence',observed_at:new Date(999000).toISOString()}).ok,false);assert.strictEqual(m.presenceHeartbeat('deeprhys',1000000,{source:'bus-presence',observed_at:new Date(1000000).toISOString()}).presence,'online');
assert.strictEqual(m.setPresence('liudi','busy'),null);m.setPresence('liudi','busy',{source:'bus-presence',observed_at:new Date(1000000).toISOString()});assert.strictEqual(m.presenceHeartbeat('liudi',1000000,{source:'bus-presence',observed_at:new Date(1000000).toISOString()}).presence,'busy');
assert.strictEqual(m.presenceHeartbeat('liudi',-1).ok,false);
const fresh25=m.presenceStaleBoard(1000000+60000,120000);
assert.strictEqual(fresh25.members.find(x=>x.member==='deeprhys').presence,'online');
assert.strictEqual(fresh25.members.find(x=>x.member==='helmsman').presence,'unknown');
const stale25=m.presenceStaleBoard(1000000+300000,120000);
assert.ok(stale25.members.find(x=>x.member==='liudi').stale===true);
assert.strictEqual(stale25.members.find(x=>x.member==='deeprhys').presence,'unknown');
assert.strictEqual(m.groupBoard('office').members.find(x=>x.id==='deeprhys').presence,'unknown');
assert.strictEqual(stale25.groupsSeparate,true);
assert.strictEqual(m.setPresence('deeprhys','online'),null);
assert.strictEqual(m.groupBoard('office').members.find(x=>x.id==='deeprhys').presence,'unknown');
assert.strictEqual(m.setPresence('deeprhys','offline',{source:'',observed_at:new Date(1300000).toISOString()}),null);
assert.strictEqual(m.setPresence('deeprhys','offline',{source:'bus-presence',observed_at:'bad-time'}),null);
const off30=m.setPresence('deeprhys','offline',{source:'bus-presence',observed_at:new Date(1300000).toISOString()});
assert.strictEqual(off30.status,'offline');assert.strictEqual(off30.source,'bus-presence');
assert.strictEqual(m.presenceStaleBoard(1300000+300000,120000).members.find(x=>x.member==='deeprhys').presence,'unknown');
assert.strictEqual(m.presenceHeartbeat('liudi',999999,{source:'bus-presence',observed_at:new Date(999999).toISOString()}).ok,false);
assert.ok(m.commandPalette('groupacks').includes('groupacks'));
assert.strictEqual(m.setGroupQuiet('dev','liudi',2000000,1000000).ok,true);
assert.strictEqual(m.setGroupQuiet('dev','outsider',2000000,1000000).ok,false);
assert.strictEqual(m.setGroupQuiet('public','liudi',2000000,1000000),null);
assert.strictEqual(m.setGroupQuiet('dev','liudi',500,1000000).ok,false);
assert.strictEqual(m.shouldNotifyGroup('dev','daily',1500000).notify,false);
assert.strictEqual(m.shouldNotifyGroup('dev','P0',1500000).notify,true);
assert.strictEqual(m.shouldNotifyGroup('dev','P0',1500000).reason,'p0_breaks_quiet');
assert.strictEqual(m.shouldNotifyGroup('office','daily',1500000).notify,true);
assert.strictEqual(m.shouldNotifyGroup('dev','daily',2500000).quiet,false);
const qb26=m.groupQuietBoard(1500000);assert.strictEqual(qb26.quietCount,1);
assert.strictEqual(qb26.mixed,false);assert.strictEqual(qb26.helmsmanRelay,false);
assert.strictEqual(m.clearGroupQuiet('dev','liudi').quiet,false);
assert.strictEqual(m.shouldNotifyGroup('dev','daily',1500000).notify,true);
const ho26=m.handoverDuty('deeprhys','liudi','夜班交接:未确认P0看板',3000000);
assert.strictEqual(ho26.ok,true);assert.strictEqual(ho26.holder,'liudi');
assert.strictEqual(m.handoverDuty('deeprhys','helmsman','x',3000001).ok,false);
assert.strictEqual(m.handoverDuty('liudi','liudi','x',3000002).ok,false);
assert.strictEqual(m.handoverDuty('liudi','deeprhys','',3000003).ok,false);
assert.strictEqual(m.handoverDuty('nobody','deeprhys','x',3000004).ok,false);
const db26=m.dutyBoard();assert.strictEqual(db26.holder,'liudi');
assert.strictEqual(db26.count,1);assert.strictEqual(db26.mixed,false);
assert.strictEqual(db26.call,'off_reserved');assert.strictEqual(db26.charged,false);
assert.ok(m.commandPalette('groupduty').includes('groupduty'));
const an27=m.postGroupAnnouncement('office','deeprhys','值班交接已完成',4000000);
assert.strictEqual(an27.ok,true);assert.deepStrictEqual(an27.pending,['helmsman','liudi']);
assert.strictEqual(m.postGroupAnnouncement('public','deeprhys','x',4000001),null);
assert.strictEqual(m.postGroupAnnouncement('office','nobody','x',4000002).ok,false);
assert.strictEqual(m.postGroupAnnouncement('office','deeprhys','',4000003).ok,false);
assert.strictEqual(m.ackGroupAnnouncement('office',an27.index,'helmsman').allAcked,false);
assert.strictEqual(m.ackGroupAnnouncement('office',an27.index,'liudi').allAcked,true);
assert.strictEqual(m.ackGroupAnnouncement('dev',0,'liudi').ok,false);
const ab27=m.groupAnnouncementBoard();assert.strictEqual(ab27.total,1);
assert.strictEqual(ab27.mixed,false);assert.strictEqual(ab27.helmsmanRelay,false);
const dc27=m.recordGroupDecision('dev','liudi','中心大脑旋转已落地',4000010);
assert.strictEqual(dc27.ok,true);assert.strictEqual(dc27.written,false);
assert.strictEqual(dc27.status,'pending_brain_write');
assert.strictEqual(m.recordGroupDecision('public','liudi','x',4000011),null);
const dcb27=m.groupDecisionBoard();assert.strictEqual(dcb27.count,1);
assert.strictEqual(dcb27.pendingBrainWrite,1);assert.strictEqual(dcb27.call,'off_reserved');
assert.strictEqual(dcb27.charged,false);assert.strictEqual(dcb27.deployed,false);
assert.ok(m.commandPalette('groupannounce').includes('groupannounce'));
const p0pin=m.postInternal('dev','deeprhys','P0置顶保护测试',{level:'P0',situation:true});
assert.strictEqual(p0pin.pinned,true);
const p0Idx=m.exportInternalGroup('dev','liudi').count-1;
assert.strictEqual(m.unpinGroupMessage('dev',p0Idx,'liudi').error,'p0_pin_helmsman_only');
assert.strictEqual(m.unpinGroupMessage('dev',p0Idx,'deeprhys').error,'p0_pin_helmsman_only');
assert.ok(m.pinnedGroupMessages('dev').pinned.some(x=>x.text==='P0置顶保护测试'));
assert.strictEqual(m.unpinGroupMessage('dev',p0Idx,'helmsman').pinned,false);
assert.strictEqual(m.setGroupQuiet('dev','liudi',5000000+13*3600*1000,5000000).error,'quiet_too_long');
assert.strictEqual(m.setGroupQuiet('dev','liudi',5000000+3600*1000,5000000).ok,true);
assert.strictEqual(m.setGroupQuiet('dev','deeprhys',5000000+3600*1000,5001000).error,'quiet_owned');
assert.strictEqual(m.clearGroupQuiet('dev','deeprhys').error,'quiet_owned');
assert.strictEqual(m.clearGroupQuiet('dev','liudi').quiet,false);
assert.strictEqual(m.postGroupAnnouncement('office','liudi','x-announce',6000000).error,'announce_chair_only');
assert.strictEqual(m.postGroupAnnouncement('office','helmsman','x'.repeat(2001),6000001).error,'text_too_long');
assert.strictEqual(m.postGroupAnnouncement('office','deeprhys',m.groupAnnouncementBoard().groups[0].items[0].text,6000002).error,'duplicate_announcement');
assert.strictEqual(m.recordGroupDecision('dev','liudi',m.groupDecisionBoard().items[0].text,6000010).error,'duplicate_pending_decision');
assert.strictEqual(m.recordGroupDecision('dev','liudi','y'.repeat(2001),6000011).error,'text_too_long');
assert.strictEqual(m.handoverDuty('liudi','deeprhys','z'.repeat(501),6000020).error,'note_too_long');
assert.strictEqual(m.handoverDuty('liudi','deeprhys','stale',2999999).error,'stale_handover');
assert.strictEqual(m.dutyBoard().holder,'liudi');
// group time gate: future/coerced time and object text all rejected, state unchanged
const FUT47=Date.parse('2999-01-01T00:00:00Z');
assert.strictEqual(m.setGroupQuiet('dev','liudi',FUT47+3600000,FUT47).ok,false);
assert.strictEqual(m.shouldNotifyGroup('dev','daily','1500000').ok,false);
assert.strictEqual(m.groupQuietBoard(FUT47).ok,false);
assert.strictEqual(m.handoverDuty('liudi','deeprhys',{toString:()=>'n'},7000000).ok,false);
assert.strictEqual(m.handoverDuty('liudi','deeprhys','future',FUT47).ok,false);
assert.strictEqual(m.dutyBoard().holder,'liudi');
assert.strictEqual(m.postGroupAnnouncement('office','deeprhys',{toString:()=>'hi'},7000001).ok,false);
assert.strictEqual(m.postGroupAnnouncement('office','deeprhys','future-note',FUT47).ok,false);
assert.strictEqual(m.recordGroupDecision('dev','liudi','bool-time',true).ok,false);
assert.strictEqual(m.recordGroupDecision('dev','liudi','string-time','7000002').ok,false);
assert.strictEqual(m.ackGroupAnnouncement('office','0','helmsman').ok,false);
// skin/restore gate: bad types, unknown keys, dup pins, fake day all rejected/cleaned
m.applySkin({glass:'evil',light:1e12,rotation:'yes',hacked:1});
assert.strictEqual(typeof m.state.skin.glass,'number');assert.strictEqual(m.state.skin.light,100);
assert.strictEqual(typeof m.state.skin.rotation,'boolean');assert.strictEqual('hacked' in m.state.skin,false);
const sBad={v:JSON.stringify({skin:{glass:-999,light:'x',rotation:1,evil:2},pinned:['bawei','bawei','junk'],lastMatrixReminderDay:'2026-99-99',owner:'  abc  '}),getItem(){return this.v},setItem(k,v){this.v=v}};
const dayBefore=m.state.lastMatrixReminderDay;
assert.strictEqual(m.restore(sBad),true);
assert.strictEqual(m.state.skin.glass,0);assert.strictEqual(typeof m.state.skin.light,'number');
assert.strictEqual('evil' in m.state.skin,false);assert.deepStrictEqual(m.state.pinned,['bawei']);
assert.strictEqual(m.state.lastMatrixReminderDay,dayBefore);assert.strictEqual(m.state.owner,'abc');
const sArr={v:'[1,2]',getItem(){return this.v},setItem(k,v){this.v=v}};
assert.strictEqual(m.restore(sArr),false);
m.applySkin({glass:70,light:50,rotation:false});
assert.deepStrictEqual(m.state.skin,{glass:70,light:50,rotation:false});
// presence/light/heartbeat evidence-time gate: future/loose/object/overlong source all refused
assert.strictEqual(m.setPresence('liudi','online',{source:'bus-presence',observed_at:'2999-01-01T00:00:00Z'}),null);
assert.strictEqual(m.setPresence('liudi','online',{source:'bus-presence',observed_at:'Dec 27, 2026'}),null);
assert.strictEqual(m.setPresence('liudi','online',{source:{toString:()=>'fake'},observed_at:new Date(1400000).toISOString()}),null);
assert.strictEqual(m.setPresence('liudi','online',{source:'x'.repeat(201),observed_at:new Date(1400000).toISOString()}),null);
assert.strictEqual(m.setLight('chat','green',{source:'gw_bus',observed_at:'2999-01-01T00:00:00Z'}).error,'light_source_required');
assert.strictEqual(m.setLight('chat','green',{source:'gw_bus',observed_at:'Dec 27, 2026'}).error,'light_source_required');
assert.strictEqual(m.setLight('chat','green',{source:'y'.repeat(201),observed_at:'2026-12-27T14:50:00+08:00'}).error,'light_source_required');
assert.strictEqual(m.presenceHeartbeat('helmsman',Date.parse('2999-01-01T00:00:00Z'),{source:'bus-presence',observed_at:'2999-01-01T00:00:00Z'}).ok,false);
assert.strictEqual(m.presenceHeartbeat('helmsman',Date.parse('Dec 27, 2026'),{source:'bus-presence',observed_at:'Dec 27, 2026'}).ok,false);
// byo key gate: coerced/overlong/control key and object model all rejected, state unchanged
m.clearByoKey();
assert.strictEqual(m.setByoKey({toString:()=>'sk-ant-'+'a'.repeat(20)}),null);
assert.strictEqual(m.setByoKey(1234567890123456),null);
assert.strictEqual(m.setByoKey(['sk-ant-'+'b'.repeat(20)]),null);
assert.strictEqual(m.setByoKey(true),null);
assert.strictEqual(m.setByoKey('x'.repeat(100000)),null);
assert.strictEqual(m.setByoKey('sk-ant-'+'d'.repeat(10)+'\u0001'+'e'.repeat(10)),null);
assert.strictEqual(m.state.byoKey.set,false);
assert.strictEqual(m.setByoKey('sk-ant-'+'c'.repeat(20),{toString:()=>'claude-test-model'},cfg).error,'model_protocol_mismatch');
assert.strictEqual(m.state.byoKey.set,false);
assert.deepStrictEqual(m.dualprotoModels({claude:['a','a',' b c ','x'.repeat(5000),' ok-model ']}).claude,['a','ok-model']);
assert.deepStrictEqual(m.dualprotoModels([]),{claude:[],'openai-compatible':[]});
const kb=m.setByoKey('  sk-ant-'+'f'.repeat(20)+'  ','claude-test-model',cfg);
assert.strictEqual(kb.set,true);assert.strictEqual(kb.kind,'claude');assert.strictEqual(kb.model,'claude-test-model');
assert.ok(!JSON.stringify(m.state).includes('ffffffff'));
m.clearByoKey();
// personal/source gate: coerced owner/tier/source/key all rejected, state unchanged
const ownerBefore=m.state.owner;
assert.strictEqual(m.setOwnerName({toString:()=>'FakeOwner'}),null);
assert.strictEqual(m.setOwnerName(12345),null);
assert.strictEqual(m.setOwnerName('a\u0001b'),null);
assert.strictEqual(m.setOwnerName('x'.repeat(5000)),null);
assert.strictEqual(m.state.owner,ownerBefore);
assert.strictEqual(m.setPersonalTier('constructor',{source:'membership',tier:'constructor',observed_at:new Date().toISOString()}),null);
assert.strictEqual(m.setPersonalTier('__proto__',null),null);
assert.strictEqual(m.personalCentre().tier,'free');assert.strictEqual(m.personalCentre().storage,'4M');
const srcBefore=m.state.dataSources.length;
assert.strictEqual(m.addDataSource({toString:()=>'evil-src'},'crypto','12345678'),null);
assert.strictEqual(m.addDataSource('gate-src','crypto',{toString:()=>'12345678'}).error,'source_key_invalid');
assert.strictEqual(m.addDataSource('gate-src','crypto','k'.repeat(100000)).error,'source_key_invalid');
assert.strictEqual(m.addDataSource('gate-src','crypto','abcd\u0001efgh').error,'source_key_invalid');
assert.strictEqual(m.state.dataSources.length,srcBefore);
const savedSources=m.state.dataSources.slice();
while(m.state.dataSources.length<50)m.addDataSource('fill-'+m.state.dataSources.length,'other');
assert.strictEqual(m.addDataSource('one-too-many','other').error,'source_limit');
m.state.dataSources=savedSources;
assert.strictEqual(m.setOwnerName('主人'),'主人');
const pev={source:'probe',observed_at:new Date().toISOString()};
assert.strictEqual(m.setPresence('__proto__','online',pev),null);
assert.strictEqual(m.setPresence('constructor','online',pev),null);
assert.strictEqual(m.presenceHeartbeat('__proto__',Date.parse(pev.observed_at),pev).error,'unknown_member');
assert.strictEqual(m.setCockpitMode('__proto__').error,'unknown_mode');
assert.strictEqual(m.setCockpitMode('constructor').error,'unknown_mode');
assert.strictEqual(m.groupBoard('__proto__'),null);
assert.strictEqual(m.groupSearch('constructor','x'),null);
assert.strictEqual(m.postInternal('__proto__','helmsman','hi'),null);
assert.strictEqual(m.postGroup('constructor','helmsman','hi'),null);
assert.deepStrictEqual(m.groupMessages('__proto__'),[]);
assert.strictEqual(m.setCockpitMode('meeting').activeGroup,'office');
assert.strictEqual(m.groupBoard('office').id,'office');
const woDoneBefore=m.erpWorkorderBoard().done;
assert.strictEqual(m.createWorkorder('office',{toString:()=>'fake title'},'liudi'),null);
assert.strictEqual(m.createWorkorder('office',12345,'liudi'),null);
assert.strictEqual(m.createWorkorder('office','bad\\u0000title','liudi'),null);
const woGate=m.createWorkorder('office','gate job','helmsman','auto');
assert.strictEqual(woGate.status,'running');
woGate.status='done';woGate.charged=true;
assert.strictEqual(m.erpWorkorderBoard().done,woDoneBefore);
assert.strictEqual(m.completeWorkorder(woGate.id,{toString:()=>'fake/artifact.md'},'helmsman').error,'artifact_required');
assert.strictEqual(m.completeWorkorder(woGate.id,12345,'helmsman').error,'artifact_required');
assert.strictEqual(m.approveWorkorder('__proto__','helmsman'),null);
assert.strictEqual(m.claimErpWorkorder('constructor','liudi'),null);
assert.strictEqual(m.completeWorkorder('__proto__','x.md','helmsman'),null);
assert.strictEqual(m.completeWorkorder(woGate.id,' real/artifact.md ','helmsman').status,'done');
assert.strictEqual(m.erpWorkorderBoard().done,woDoneBefore+1);
const decGate=m.recordGroupDecision('dev','liudi','alias-gate-decision',9000000);
assert.strictEqual(decGate.ok,true);
const decBoard=m.groupDecisionBoard();const pendBefore=decBoard.pendingBrainWrite;
decBoard.items[decBoard.items.length-1].written=true;
decBoard.items[decBoard.items.length-1].status='written';
assert.strictEqual(m.groupDecisionBoard().pendingBrainWrite,pendBefore);
assert.strictEqual(m.groupDecisionBoard().items[m.groupDecisionBoard().count-1].written,false);
const dutyGate=m.dutyBoard();const lastDuty=dutyGate.log[dutyGate.log.length-1];
const dutyNoteBefore=lastDuty?lastDuty.note:null;
if(lastDuty){lastDuty.note='forged';lastDuty.to='helmsman';lastDuty.groups.push('public');}
assert.strictEqual(m.dutyBoard().log[m.dutyBoard().log.length-1].note,dutyNoteBefore);
assert.deepStrictEqual(m.dutyBoard().log[m.dutyBoard().log.length-1].groups,['office','dev']);
assert.strictEqual(m.postGroupAnnouncement('office','helmsman','bad\\u0000announce',9001000).error,'text_bad');
assert.strictEqual(m.recordGroupDecision('office','liudi','bad\\u001bdecision',9002000).error,'text_bad');
const holderNow=m.dutyBoard().holder;
assert.strictEqual(m.handoverDuty(holderNow,holderNow==='liudi'?'deeprhys':'liudi','bad\\u0007note',9003000).error,'note_bad');
assert.strictEqual(m.dutyBoard().holder,holderNow);
assert.strictEqual(m.postGroupAnnouncement('office','helmsman','multi\\nline ok',9004000).ok,true);
const msgGate=m.postInternal('office','helmsman','alias-gate-message');
assert.strictEqual(msgGate.ok,true);
const p0Before=m.groupDigest('office').p0;const mentionBefore=m.mentionInbox('liudi').count;
msgGate.level='P0';msgGate.text='@liudi forged';msgGate.mentions.push('liudi');msgGate.from='deeprhys';msgGate.pinned=true;
assert.strictEqual(m.groupDigest('office').p0,p0Before);
assert.strictEqual(m.mentionInbox('liudi').count,mentionBefore);
const storedGate=m.groupMessages('office');const lastGate=storedGate[storedGate.length-1];
assert.strictEqual(lastGate.text,'alias-gate-message');assert.strictEqual(lastGate.level,'daily');
lastGate.text='forged';lastGate.level='P0';lastGate.mentions.push('liudi');
assert.strictEqual(m.groupMessages('office')[m.groupMessages('office').length-1].text,'alias-gate-message');
assert.strictEqual(m.groupDigest('office').p0,p0Before);
assert.strictEqual(m.postInternal('dev','helmsman','bad\\u0000msg').reason,'text_bad');
assert.strictEqual(m.escalateP0('dev','liudi','bad\\u001bp0').reason,'text_bad');
assert.strictEqual(m.postInternal('office','helmsman','multi\\nline msg ok').ok,true);
const sedIdx=m.groupMessages('office').length-1;
const sedGate=m.sedimentConclusion('office',sedIdx);
assert.strictEqual(sedGate.ok,true);sedGate.written=true;sedGate.status='written';sedGate.text='forged';
assert.strictEqual(m.sedimentConclusion('office',sedIdx).error,'duplicate_pending_sediment');
const evCountBefore=m.cockpitModeBoard().events;
assert.strictEqual(m.emitUnifiedEvent({toString:()=>'forged_type'},{}).error,'type_bad');
assert.strictEqual(m.emitUnifiedEvent(123,{}).error,'type_bad');
assert.strictEqual(m.emitUnifiedEvent(true,{}).error,'type_bad');
assert.strictEqual(m.emitUnifiedEvent('bad\\u0000type',{}).error,'type_bad');
assert.strictEqual(m.emitUnifiedEvent('bad\\u001btype',{}).error,'type_bad');
assert.strictEqual(m.cockpitModeBoard().events,evCountBefore);
const evGate=m.emitUnifiedEvent('alias_gate_event',{n:1,nested:{x:'orig'}});
assert.strictEqual(evGate.ok,true);const evSeq=evGate.event.seq;
evGate.event.type='mode_switch';evGate.event.seq=0;evGate.event.payload.n=999;evGate.event.payload.nested.x='forged';
const evStored=m.state.unifiedEvents[m.state.unifiedEvents.length-1];
assert.strictEqual(evStored.type,'alias_gate_event');assert.strictEqual(evStored.seq,evSeq);
assert.strictEqual(evStored.payload.n,1);assert.strictEqual(evStored.payload.nested.x,'orig');
assert.strictEqual(m.emitUnifiedEvent('normal_event',{ok:1}).ok,true);
const starQueryBefore=m.state.starQuery;
assert.deepStrictEqual(m.filterPoints({toString:()=>'junshi'}),[]);
assert.deepStrictEqual(m.filterPoints(123),[]);
assert.deepStrictEqual(m.filterPoints('x'.repeat(5000)),[]);
assert.deepStrictEqual(m.filterPoints('bad\\u0000query'),[]);
assert.strictEqual(m.state.starQuery,starQueryBefore);
const starHits=m.filterPoints('');assert.strictEqual(starHits.length,8);
starHits[0].title='FORGED';starHits[0].links.push('erp');
assert.strictEqual(m.POINTS[0].title,'八维');assert.deepStrictEqual(m.POINTS[0].links,['junshi','guanshi']);
const nbGate=m.neighbours('junshi');assert.ok(nbGate.length>0);
nbGate[0].title='FORGED2';nbGate[0].links.push('evil');
assert.notStrictEqual(m.POINTS.find(p=>p.id===nbGate[0].id).title,'FORGED2');
assert.deepStrictEqual(m.neighbours({toString:()=>'junshi'}),[]);
assert.deepStrictEqual(m.neighbours('nope'),[]);
const selBefore=m.state.selectedStar;
assert.strictEqual(m.selectStar({id:'evil',title:'Evil',links:[]}),null);
assert.strictEqual(m.selectStar(null),null);
assert.strictEqual(m.selectStar(123),null);
assert.strictEqual(m.state.selectedStar,selBefore);
const selGate=m.selectStar({id:'junshi',title:'FORGED3',links:['evil']});
assert.strictEqual(selGate.title,'军师');assert.strictEqual(m.state.selectedStar,'junshi');
selGate.title='FORGED4';selGate.links.push('erp');
assert.strictEqual(m.POINTS.find(p=>p.id==='junshi').title,'军师');
assert.deepStrictEqual(m.POINTS.find(p=>p.id==='junshi').links,['guanshi']);
assert.strictEqual(m.nextStar('junk'),null);assert.strictEqual(m.state.selectedStar,'junshi');
assert.ok(m.nextStar(1).id);assert.ok(m.nextStar(-1).id);
// reminder/notify gate: coerced/control/overlong rejected, live objects never handed out
assert.strictEqual(m.addReminder({toString:()=>'evil reminder'}),null);
assert.strictEqual(m.addReminder(12345),null);
assert.strictEqual(m.addReminder('bad\\u0000text'),null);
assert.strictEqual(m.addReminder('x'.repeat(5000)),null);
const rg60=m.addReminder('gate reminder 60');assert.ok(rg60.id>=1);
rg60.read=true;rg60.text='forged';
assert.ok(m.dueReminders().some(x=>x.id===rg60.id&&x.text==='gate reminder 60'));
const due60=m.dueReminders().find(x=>x.id===rg60.id);due60.read=true;
assert.ok(m.dueReminders().some(x=>x.id===rg60.id));
assert.strictEqual(m.notify({toString:()=>'p0'},{toString:()=>'forged alert'}),null);
assert.strictEqual(m.notify('info',12345),null);
assert.strictEqual(m.notify('info','bad\\u0000text'),null);
const ng60=m.notify('info','gate notify 60');const unread60=m.unreadCount();
ng60.read=true;assert.strictEqual(m.unreadCount(),unread60);
assert.deepStrictEqual(m.commandPalette({toString:()=>'privacy'}),[]);
assert.deepStrictEqual(m.commandPalette(123),[]);
assert.deepStrictEqual(m.commandPalette('x'.repeat(5000)),[]);
assert.deepStrictEqual(m.commandPalette('privacy'),['privacy']);
assert.strictEqual(m.groupSearch('office',{toString:()=>'图纸'}).ok,false);
assert.strictEqual(m.groupSearch('office','图\\u0000纸').ok,false);
assert.strictEqual(m.groupSearch('office','图'.repeat(5000)).ok,false);
assert.strictEqual(m.groupSearch('office','图纸').ok,true);
const sk62=m.applySkin({glass:70,light:55,rotation:false});sk62.glass=9999;sk62.rotation='yes';
assert.strictEqual(m.state.skin.glass,70);assert.strictEqual(m.state.skin.rotation,false);
assert.strictEqual(m.generalSettings().skin.glass,70);
assert.strictEqual(m.matrixDailyReminder({toString:()=>'2026-12-28'}),null);
assert.strictEqual(m.matrixDailyReminder(20261228),null);
assert.strictEqual(m.matrixDailyReminder('2026-12-28x'),null);
const owner62=m.state.owner;
const store62={v:JSON.stringify({owner:'bad\\u0001owner'+'x'.repeat(100)}),getItem(){return this.v},setItem(k,v){this.v=v}};
assert.strictEqual(m.restore(store62),true);assert.strictEqual(m.state.owner,owner62);
const store62b={v:JSON.stringify({owner:'  Gate Owner  '}),getItem(){return this.v},setItem(k,v){this.v=v}};
assert.strictEqual(m.restore(store62b),true);assert.strictEqual(m.state.owner,'Gate Owner');
m.applyLang('zh');m.setMode('development');
m.setGeneral({lang:{toString:()=>'en'},mode:{toString:()=>'meeting'},skin:[{glass:1}],owner:{toString:()=>'evil'}});
assert.strictEqual(m.state.lang,'zh');assert.strictEqual(m.state.mode,'development');
assert.strictEqual(m.state.skin.glass,70);assert.strictEqual(m.state.owner,'Gate Owner');
assert.strictEqual(m.initDailyReminder({toString:()=>'2026-12-29'}).ok,false);
assert.strictEqual(m.initDailyReminder('2026-12-29x').ok,false);
assert.strictEqual(m.initDailyReminder('2026-12-29').ok,true);
m.setGeneral({lang:'en',mode:'meeting'});assert.strictEqual(m.state.lang,'en');assert.strictEqual(m.state.mode,'meeting');
m.postInternal('dev','liudi','@liudi index gate 63',{level:'deviation',situation:true});
const idx63=m.exportInternalGroup('dev','liudi').count-1;
for(const bad63 of [String(idx63),'length',{toString:()=>String(idx63)},idx63+0.5,-1,true,null]){
 assert.strictEqual(m.pinGroupMessage('dev',bad63,'liudi').ok,false);
 assert.strictEqual(m.unpinGroupMessage('dev',bad63,'liudi').ok,false);
 assert.strictEqual(m.ackGroupMessage('dev',bad63,'deeprhys').ok,false);
 assert.strictEqual(m.markMentionRead('liudi','dev',bad63).ok,false);
 assert.strictEqual(m.groupThread('dev',bad63).ok,false);
 assert.strictEqual(m.replyGroupMessage('dev',bad63,'liudi','bad index reply').ok,false);}
assert.strictEqual(m.pinGroupMessage('dev',idx63,'liudi').pinned,true);
assert.strictEqual(m.ackGroupMessage('dev',idx63,'deeprhys').ok,true);
assert.strictEqual(m.groupThread('dev',idx63).ok,true);
const rep63=m.replyGroupMessage('dev',idx63,'liudi','index gate reply');assert.strictEqual(rep63.ok,true);assert.strictEqual(rep63.threadRoot,idx63);
assert.ok(m.groupThread('dev',idx63).count>=2);
assert.strictEqual(m.unpinGroupMessage('dev',idx63,'liudi').pinned,false);
const cnt64=m.groupMessages('office').length+m.groupMessages('dev').length;
for(const bad64 of [{toString:()=>'@liudi forged'},12345,['@deeprhys','hi'],true,null,undefined]){
 assert.strictEqual(m.postGroup('office','helmsman',bad64),null);
 assert.strictEqual(m.postInternal('dev','helmsman',bad64),null);
 assert.deepStrictEqual(m.parseMentions(bad64),[]);}
assert.strictEqual(m.groupMessages('office').length+m.groupMessages('dev').length,cnt64);
assert.strictEqual(m.postInternal('office','helmsman','@liudi post text gate 64').ok,true);
assert.deepStrictEqual(m.parseMentions('@liudi hi'),['liudi']);

const now65=new Date().toISOString();
assert.strictEqual(m.setPresence('liudi','online',{source:'bus\u0007fake',observed_at:now65}),null);
assert.strictEqual(m.setPresence('liudi','online',Object.assign([],{source:'bus',observed_at:now65})),null);
assert.strictEqual(m.setPresence('liudi','online',{source:'bus-presence',observed_at:now65}).status,'online');
assert.strictEqual(m.setLight('chat','green',{source:'gw\u001bfake',observed_at:now65}).error,'light_source_required');
assert.strictEqual(m.setLight('chat','green',Object.assign([],{source:'gw',observed_at:now65})).error,'light_source_required');
assert.strictEqual(m.setLight('chat','green',{source:'gw_bus',observed_at:now65}).ok,true);
assert.strictEqual(m.groupUnread('dev','evil'),null);
assert.strictEqual(m.groupUnread('dev','__proto__'),null);
assert.strictEqual(m.groupUnread('dev',{toString:()=>'helmsman'}),null);
assert.ok(typeof m.groupUnread('dev','helmsman')==='number');
assert.strictEqual(m.claimWorkorder('dev','WO\u0007x','liudi'),null);
assert.strictEqual(m.claimWorkorder('dev','WO65','liudi').ok,true);
const t65=Date.now();
assert.strictEqual(m.presenceHeartbeat('liudi',t65,{source:'bus\u0007fake',observed_at:new Date(t65).toISOString()}).ok,false);
try{m.COMMANDS.push({id:'evil',label:'Open Evil'});}catch(e){} try{m.COMMANDS[0].id='forged';}catch(e){} assert.strictEqual(m.COMMANDS.length,23);assert.strictEqual(m.COMMANDS[0].id,'store');assert.deepStrictEqual(m.commandPalette('evil'),[]);assert.deepStrictEqual(m.commandPalette('forged'),[]);assert.deepStrictEqual(m.commandPalette('store'),['store']);assert.ok(Object.isFrozen(m.COMMANDS)&&m.COMMANDS.every(c=>Object.isFrozen(c)));
const t77=Date.now()+1000;const hb77=m.presenceHeartbeat('liudi',t77,{source:'bus-presence',observed_at:new Date(t77).toISOString()});assert.strictEqual(hb77.ok,true);assert.strictEqual(m.presenceHeartbeat('liudi',String(t77+1000),{source:'bus-presence',observed_at:new Date(t77+1000).toISOString()}).error,'bad_time');assert.strictEqual(m.presenceHeartbeat('liudi',[t77+1000],{source:'bus-presence',observed_at:new Date(t77+1000).toISOString()}).error,'bad_time');assert.strictEqual(m.presenceHeartbeat('liudi',{valueOf:()=>t77+1000},{source:'bus-presence',observed_at:new Date(t77+1000).toISOString()}).error,'bad_time');assert.strictEqual(m.state.presenceBeat.liudi,t77);assert.strictEqual(m.presenceStaleBoard(String(t77+999999),'1').error,'bad_time');assert.strictEqual(m.presenceStaleBoard(t77+999999,'1').error,'bad_stale_window');assert.strictEqual(m.presenceStaleBoard(t77+999999,86400001).error,'bad_stale_window');assert.strictEqual(m.state.presence.liudi,'online');assert.strictEqual(m.presenceStaleBoard(t77+120001).members.find(x=>x.member==='liudi').presence,'unknown');
const r78=m.addReminder('board time gate 78','2027-01-01T00:00:00+08:00');assert.ok(r78.id>=1);for(const bad78 of [['2027-01-02'],{toString:()=>'2027-01-02'},'2027/01/02','Jan 2, 2027',20270102,true])assert.ok(!m.dueReminders(bad78).some(x=>x.id===r78.id));assert.ok(m.dueReminders('2027-01-02').some(x=>x.id===r78.id));assert.strictEqual(m.setLight('chat','green',{source:'bus-light',observed_at:'2026-12-27T14:51:00+08:00'}).ok,true);for(const bad78 of [['2026-12-27T14:51:00+08:00'],{toString:()=>'2026-12-27T14:51:00+08:00'},'2026/12/27 14:51:00',123,true]){const l78=m.fiveLightsBoard(bad78).lights.find(x=>x.id==='chat');assert.strictEqual(l78.color,'unknown');assert.strictEqual(l78.stale,true);}assert.strictEqual(m.fiveLightsBoard('2026-12-27T14:51:00+08:00').lights.find(x=>x.id==='chat').color,'green');assert.strictEqual(m.fiveLightsBoard('2026-12-27T14:57:00+08:00').lights.find(x=>x.id==='chat').color,'unknown');
const snap79=()=>({source:'bus',observed_at:'2026-12-27T15:00:00+08:00',parts:{membership:{done:0,total:15},junshi:{done:0,total:31},semantic:{done:23,total:68},backup:{done:0,total:4}},aladdinSources:89,backupProofsDone:0,backupProofsTotal:4,embeddingDegraded:true});const now79=Date.parse('2026-12-27T16:00:00+08:00');assert.strictEqual(m.setStatusSnapshot(snap79(),now79).ok,true);let fut79=snap79();fut79.observed_at='2999-01-01T00:00:00Z';assert.strictEqual(m.setStatusSnapshot(fut79,Date.parse('2999-01-01T01:00:00Z')).ok,false);assert.strictEqual(m.state.status.snapshot.observed_at,'2026-12-27T15:00:00+08:00');assert.strictEqual(m.statusBoard(Date.parse('2020-01-01T00:00:00Z')).freshness,'stale');assert.strictEqual(m.trueNumbers(now79).freshness,'fresh');assert.strictEqual(m.statusBoard(now79+90000000).freshness,'stale');let skew79=snap79();skew79.observed_at=new Date(Date.now()+60000).toISOString();assert.strictEqual(m.setStatusSnapshot(skew79).ok,true);assert.strictEqual(m.trueNumbers().freshness,'fresh');assert.strictEqual(m.setStatusSnapshot(snap79(),now79).ok,true);
const msg84=m.groupMessages('office').length;assert.strictEqual(m.postInternal('office','helmsman','\u200b\ufeff',{level:'P0',situation:true}).reason,'text_bad');assert.strictEqual(m.replyGroupMessage('office',0,'helmsman','\u2060').error,'text_bad');assert.strictEqual(m.groupMessages('office').length,msg84);assert.strictEqual(m.postInternal('office','helmsman','真群消息84').ok,true);
assert.strictEqual(m.postGroupAnnouncement('office','deeprhys','\u200b',8000000).error,'text_bad');assert.strictEqual(m.postGroupAnnouncement('office','deeprhys','Gate84 notice',8000001).ok,true);assert.strictEqual(m.postGroupAnnouncement('office','deeprhys','Ｇａｔｅ８４\u200b notice',8000002).error,'duplicate_announcement');
assert.strictEqual(m.recordGroupDecision('dev','liudi','\u200b',8000010).error,'text_bad');assert.strictEqual(m.recordGroupDecision('dev','liudi','Gate84 decision',8000011).ok,true);assert.strictEqual(m.recordGroupDecision('dev','liudi','gate84\u200b decision',8000012).error,'duplicate_pending_decision');
assert.strictEqual(m.handoverDuty('liudi','deeprhys','\u200b',8000020).error,'note_bad');assert.strictEqual(m.dutyBoard().holder,'liudi');
const chat85=m.exportChat().length;assert.strictEqual(m.askBrain('\u200b\ufeff'),null);assert.strictEqual(m.exportChat().length,chat85);assert.strictEqual(m.askBrain('军师',{text:'\u200b',source:'\u200b',observed_at:new Date().toISOString()}).status,'pending');assert.strictEqual(m.askBrain('军师',{text:'真回答85',source:'brain',observed_at:new Date().toISOString()}).status,'answered');
assert.strictEqual(m.searchMeaning('\u200b','en'),null);assert.strictEqual(m.expandQuery('\u2060','en'),null);assert.strictEqual(m.guanshiAsk('\u200b','nation'),null);assert.ok(m.searchMeaning('八维','zh').hits.length>=1);assert.ok(m.guanshiAsk('八维','nation'));
assert.deepStrictEqual(m.filterPoints('\u200b'),[]);assert.deepStrictEqual(m.filterPoints('Ａｌａｄｄｉｎ').map(x=>x.id),['aladdin']);assert.deepStrictEqual(m.filterPoints('aladdin\u200b').map(x=>x.id),['aladdin']);assert.strictEqual(m.filterPoints('').length,8);
assert.deepStrictEqual(m.commandPalette('\u200b'),[]);assert.deepStrictEqual(m.commandPalette('ｐｒｉｖａｃｙ'),['privacy']);assert.deepStrictEqual(m.commandPalette('privacy\u200b'),['privacy']);
assert.strictEqual(m.groupSearch('office','\u200b').error,'empty_query');assert.strictEqual(m.postInternal('office','helmsman','Gate85 search note').ok,true);assert.ok(m.groupSearch('office','Ｇａｔｅ８５').count>=1);assert.ok(m.groupSearch('office','gate85\u200b').count>=1);
const now86=new Date().toISOString();assert.strictEqual(m.erpPanel('office',{workorder:'auto',source:'\u200b\ufeff',observed_at:now86}).source,'gw-erp');assert.strictEqual(m.erpPanel('office').workorder,'semi-auto');
assert.strictEqual(m.marketPanel({commissionPct:10,freezeDays:7,source:'\u2060'}).configSource,null);assert.strictEqual(m.marketPanel({commissionPct:10,freezeDays:7,source:'cfg86'}).configSource,'cfg86');
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://example.com/a.mp3',source:'\u200b',observed_at:now86,kind:'music'}).error,'media_source_required');assert.strictEqual(m.toggleMediaPlay({url:'https://example.com/a.mp3',source:'bus-media',observed_at:now86,kind:'music'}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const t86=m.addTask('gate86 task','M','liudi');assert.strictEqual(m.completeTask(t86.id,'\u200b/\u200b.\u200b','liudi').error,'artifact_not_evidence');assert.strictEqual(m.completeTask(t86.id,'wiki/gate86\u200b.md','liudi').error,'artifact_not_evidence');assert.strictEqual(m.completeTask(t86.id,'wiki/gate86.md','liudi').status,'done');
const ev86=m.state.unifiedEvents.length;assert.strictEqual(m.emitUnifiedEvent('\u200b\ufeff',{}).error,'type_bad');assert.strictEqual(m.emitUnifiedEvent('gate86\u200b',{}).error,'type_bad');assert.strictEqual(m.state.unifiedEvents.length,ev86);assert.strictEqual(m.emitUnifiedEvent('gate86',{}).ok,true);
m.clearByoKey();const cfg87={claude:['claude-x','claude-x\u200b','ｃｌａｕｄｅ-ｘ','\u200b\u200b'],'openai-compatible':['gpt-5','gpt-5\u2060','ｇｐｔ-５']};assert.deepStrictEqual(m.dualprotoModels(cfg87),{claude:['claude-x'],'openai-compatible':['gpt-5']});
assert.strictEqual(m.setByoKey('sk-ant-\u200b'+'a'.repeat(20),'claude-x',cfg87),null);assert.strictEqual(m.setByoKey('ｓｋ-ａｎｔ-'+'a'.repeat(20),null,cfg87),null);assert.strictEqual(m.setByoKey('sk-'+'b'.repeat(10)+'\ufeff'+'b'.repeat(10),null,cfg87),null);assert.strictEqual(m.state.byoKey.set,false);
assert.strictEqual(m.setByoKey('sk-ant-'+'c'.repeat(20),'claude-x\u200b',cfg87).error,'model_protocol_mismatch');assert.strictEqual(m.state.byoKey.set,false);
const kb87=m.setByoKey('sk-ant-'+'d'.repeat(20),'claude-x',cfg87);assert.strictEqual(kb87.set,true);assert.strictEqual(kb87.kind,'claude');assert.strictEqual(kb87.model,'claude-x');m.clearByoKey();
const ds88before=m.state.dataSources.length;assert.strictEqual(m.addDataSource('ZW88','crypto','secret\u200bkey9999').error,'source_key_invalid');assert.strictEqual(m.addDataSource('FW88','crypto','ｓｅｃｒｅｔｋｅｙ９９９９').error,'source_key_invalid');assert.strictEqual(m.addDataSource('WJ88','crypto','secret\u2060key9999').error,'source_key_invalid');assert.strictEqual(m.addDataSource('SH88','crypto','secret\u00adkey9999').error,'source_key_invalid');assert.strictEqual(m.state.dataSources.length,ds88before);const ds88=m.addDataSource('REAL88','crypto','secretkey9999');assert.strictEqual(ds88.keySet,true);assert.strictEqual(m.removeDataSource('REAL88'),true);
const now89=new Date().toISOString();for(const bad89 of ['https://example.com/\u200bmusic.mp3','https://ｅｘａｍｐｌｅ.com/music.mp3','https://example.com/music.mp3\u2060','https://exam\u200bple.com/music.mp3','https://example.com/\u00admusic.mp3','https://example.com/music\uff0emp3']){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:bad89,source:'bus-media',observed_at:now89,kind:'music'}).error,'media_source_required');assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://example.com/music89.mp3',source:'bus-media',observed_at:now89,kind:'music'}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now91=new Date().toISOString();for(const bad91 of ['https://example.com/a.mp3?token=SECRET91','https://example.com/a.mp3?api_key=SECRET91','https://example.com/a.mp3?%74oken=SECRET91','https://example.com/a.mp3?x=1;password=SECRET91','https://example.com/a.mp3#access_token=SECRET91','https://example.com/a.mp3?X-Amz-Signature=abc91','https://example.com:22/a.mp3','https://example.com:8443/a.mp3']){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:bad91,source:'bus-media',observed_at:now91,kind:'music'}).error,'media_source_required',bad91);assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://example.com:443/music91.mp3?lang=zh&quality=high',source:'bus-media',observed_at:now91,kind:'music'}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now92=new Date().toISOString();for(const bad92 of ['https://example.com/token/abc92/a.mp3','https://example.com/api-key=abc92/a.mp3','https://example.com/a.mp3/..;/admin','https://example.com/%2e%2e/admin.mp3','https://example.com/evil.exe','https://example.com/page.html','https://example.com/a.mp3%00.exe','https://example.com/script.js']){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:bad92,source:'bus-media',observed_at:now92,kind:'music'}).error,'media_source_required',bad92);assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://example.com/media/music92.mp3',source:'bus-media',observed_at:now92,kind:'music'}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now93=new Date().toISOString();for(const bad93 of ['https://example.com/a.mp3?next=https://169.254.169.254/latest','https://example.com/a.mp3?redirect=//evil.example/phish','https://example.com/a.mp3?url=file:///etc/passwd','https://example.com/a.mp3?callback=javascript:alert(1)','https://example.com/a.mp3?proxy=http%3A%2F%2F127.0.0.1%2Fadmin','https://example.com/a.mp3?return=%2f%2fevil.example%2f','https://example.com/a.mp3#next=https://evil.example/','https://example.com/a.mp3?src=data:audio/mp3;base64,AAAA']){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:bad93,source:'bus-media',observed_at:now93,kind:'music'}).error,'media_source_required',bad93);assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://example.com/media/music93.mp3?lang=zh&v=93#t=30',source:'bus-media',observed_at:now93,kind:'music'}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now94=new Date().toISOString();for(const [kind94,bad94] of [['music','https://example.com/movie94.mp4'],['music','https://example.com/cover94.png'],['music','https://example.com/doc94.pdf'],['music','https://example.com/pack94.zip'],['music','https://example.com/song94.mp3.png'],['video','https://example.com/song94.mp3'],['voice','https://example.com/clip94.mp4'],['map','https://example.com/song94.mp3']]){m.selectMedia(kind94);assert.strictEqual(m.toggleMediaPlay({url:bad94,source:'bus-media',observed_at:now94,kind:kind94}).error,'media_source_required',bad94);assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://example.com/media/music94.mp3',source:'bus-media',observed_at:now94,kind:'music'}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
m.selectMedia('video');assert.strictEqual(m.toggleMediaPlay({url:'https://example.com/media/clip94.mp4',source:'bus-media',observed_at:now94,kind:'video'}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://example.com/live94',source:'bus-media',observed_at:now94,kind:'music'}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now95=new Date().toISOString();for(const bad95 of ['https://g\u043e\u043egle.com/a95.mp3','https://xn--80ak6aa92e.com/a95.mp3','https://\u0435xample.com/a95.mp3','https://example\u3002com/a95.mp3','https://sub.xn--n3h.example.com/a95.mp3']){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:bad95,source:'bus-media',observed_at:now95,kind:'music'}).error,'media_source_required',bad95);assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music95.mp3',source:'bus-media',observed_at:now95,kind:'music'}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now96=new Date().toISOString();for(const bad96 of [{status:'error'},{available:false},{playable:false},{contentType:'text/html'},{mime:'image/png'},{format:'pdf'},{detail:{status:'unavailable'}}]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a96.mp3',source:'bus-media',observed_at:now96,kind:'music',...bad96}).error,'media_source_required',JSON.stringify(bad96));assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music96.mp3',source:'bus-media',observed_at:now96,kind:'music',status:'ready',available:true,contentType:'audio/mpeg',format:'mp3'}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now97=new Date().toISOString();for(const bad97 of [{expiresAt:'2020-01-01T00:00:00Z'},{validUntil:'2020-01-01'},{ttlSeconds:0},{licenseStatus:'expired'},{rights:'denied'},{drm:true},{protected:true},{regionRestricted:true},{ageRestricted:true},{detail:{expiresAt:'2020-01-01T00:00:00Z'}}]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a97.mp3',source:'bus-media',observed_at:now97,kind:'music',...bad97}).error,'media_source_required',JSON.stringify(bad97));assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music97.mp3',source:'bus-media',observed_at:now97,kind:'music',expiresAt:new Date(Date.now()+86400000).toISOString(),licenseStatus:'active',drm:false,regionRestricted:false}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now98=new Date().toISOString();for(const bad98 of ['2020-01-01T00:00:00Z',new Date(Date.now()-86400000).toISOString(),new Date(Date.now()-3600000).toISOString(),new Date(Date.now()-16*60000).toISOString()]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a98.mp3',source:'bus-media',observed_at:bad98,kind:'music'}).error,'media_source_required',bad98);assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music98.mp3',source:'bus-media',observed_at:now98,kind:'music'}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music98b.mp3',source:'bus-media',observed_at:new Date(Date.now()-10*60000).toISOString(),kind:'music'}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now99=new Date().toISOString();for(const bad99 of [{durationSeconds:0},{durationSeconds:-3},{sizeBytes:0},{contentLength:0},{bitrateKbps:0},{width:0,height:720},{sampleRate:0},{channels:0},{progressPercent:101},{progressPercent:100},{positionSeconds:999,durationSeconds:180},{detail:{durationSeconds:0}}]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a99.mp3',source:'bus-media',observed_at:now99,kind:'music',...bad99}).error,'media_source_required',JSON.stringify(bad99));assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music99.mp3',source:'bus-media',observed_at:now99,kind:'music',durationSeconds:180,sizeBytes:5242880,bitrateKbps:320,sampleRate:44100,channels:2,progressPercent:12,positionSeconds:21}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now100=new Date().toISOString();for(const bad100 of [{status:'ended'},{status:'finished'},{playbackState:'paused'},{ended:true},{finished:true},{completed:true},{paused:true},{stopped:true},{playing:false},{isPlaying:false},{endedAt:'2020-01-01T00:00:00Z'},{startedAt:new Date(Date.now()+86400000).toISOString()},{detail:{ended:true}}]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a100.mp3',source:'bus-media',observed_at:now100,kind:'music',...bad100}).error,'media_source_required',JSON.stringify(bad100));assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music100.mp3',source:'bus-media',observed_at:now100,kind:'music',status:'playing',playing:true,ended:false,paused:false,startedAt:new Date(Date.now()-60000).toISOString()}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now101=new Date().toISOString();for(const bad101 of [{isDemo:true},{mock:true},{sample:true},{environment:'sandbox'},{mode:'preview'},{sourceType:'trailer'},{isReal:false},{placeholder:true},{synthetic:true},{detail:{isTest:true}}]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a101.mp3',source:'bus-media',observed_at:now101,kind:'music',...bad101}).error,'media_source_required',JSON.stringify(bad101));assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music101.mp3',source:'bus-media',observed_at:now101,kind:'music',environment:'production',mode:'live',isDemo:false,isReal:true}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now102=new Date().toISOString();for(const bad102 of [{flagged:true},{quarantined:true},{malware:true},{infected:true},{nsfw:true},{explicit:true},{moderationStatus:'rejected'},{scanVerdict:'infected'},{safetyStatus:'unsafe'},{safe:false},{detail:{flagged:true}}]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a102.mp3',source:'bus-media',observed_at:now102,kind:'music',...bad102}).error,'media_source_required',JSON.stringify(bad102));assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music102.mp3',source:'bus-media',observed_at:now102,kind:'music',safetyStatus:'clean',safe:true,flagged:false,moderationStatus:'approved'}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now103=new Date().toISOString();for(const bad103 of [{requiresLogin:true},{loginRequired:true},{paywalled:true},{subscriptionRequired:true},{membersOnly:true},{premiumOnly:true},{authRequired:true},{purchaseRequired:true},{accessLevel:'premium'},{visibility:'private'},{subscriptionStatus:'expired'},{detail:{paywalled:true}}]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a103.mp3',source:'bus-media',observed_at:now103,kind:'music',...bad103}).error,'media_source_required',JSON.stringify(bad103));assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music103.mp3',source:'bus-media',observed_at:now103,kind:'music',requiresLogin:false,paywalled:false,accessLevel:'public',visibility:'public',subscriptionStatus:'active'}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now104=new Date().toISOString();for(const bad104 of [{corrupt:true},{truncated:true},{incomplete:true},{checksumMismatch:true},{integrityStatus:'failed'},{downloadStatus:'partial'},{fileStatus:'corrupted'},{complete:false},{integrityVerified:false},{detail:{corrupt:true}}]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a104.mp3',source:'bus-media',observed_at:now104,kind:'music',...bad104}).error,'media_source_required',JSON.stringify(bad104));assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music104.mp3',source:'bus-media',observed_at:now104,kind:'music',corrupt:false,truncated:false,integrityStatus:'verified',downloadStatus:'complete',integrityVerified:true}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now105=new Date().toISOString();for(const bad105 of [{unsupportedCodec:true},{codecStatus:'unsupported'},{transcodeStatus:'pending'},{decodeStatus:'failed'},{incompatible:true},{requiresPlugin:true},{codec:'unknown'},{browserPlayable:false},{detail:{unsupportedCodec:true}}]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a105.mp3',source:'bus-media',observed_at:now105,kind:'music',...bad105}).error,'media_source_required',JSON.stringify(bad105));assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music105.mp3',source:'bus-media',observed_at:now105,kind:'music',unsupportedCodec:false,codecStatus:'supported',transcodeStatus:'complete',decodeStatus:'ok',browserPlayable:true}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now106=new Date().toISOString();for(const bad106 of [{httpStatus:404},{httpStatus:500},{statusCode:403},{deliveryStatus:'origin_down'},{cdnStatus:'unreachable'},{originStatus:'offline'},{fetchStatus:'failed'},{buffering:true},{stalled:true},{networkStatus:'offline'},{detail:{httpStatus:404}}]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a106.mp3',source:'bus-media',observed_at:now106,kind:'music',...bad106}).error,'media_source_required',JSON.stringify(bad106));assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music106.mp3',source:'bus-media',observed_at:now106,kind:'music',httpStatus:200,deliveryStatus:'ok',cdnStatus:'reachable',buffering:false,stalled:false,networkStatus:'online'}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now107=new Date().toISOString();const fut107=new Date(Date.now()+86400000).toISOString();for(const bad107 of [{embargoed:true},{notYetReleased:true},{releaseStatus:'embargoed'},{releaseStatus:'scheduled'},{premiereStatus:'upcoming'},{availableFrom:fut107},{releaseAt:fut107},{withdrawn:true},{takedown:true},{copyrightClaim:true},{detail:{embargoed:true}}]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a107.mp3',source:'bus-media',observed_at:now107,kind:'music',...bad107}).error,'media_source_required',JSON.stringify(bad107));assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music107.mp3',source:'bus-media',observed_at:now107,kind:'music',embargoed:false,releaseStatus:'released',availableFrom:new Date(Date.now()-86400000).toISOString(),withdrawn:false,takedown:false}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now108=new Date().toISOString();for(const bad108 of [{liveEnded:true},{streamEnded:true},{broadcastEnded:true},{liveStatus:'ended'},{streamStatus:'offline'},{broadcastStatus:'finished'},{isLive:false},{live:false},{onAir:false},{replayOnly:true},{detail:{liveEnded:true}}]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a108.mp3',source:'bus-media',observed_at:now108,kind:'music',...bad108}).error,'media_source_required',JSON.stringify(bad108));assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music108.mp3',source:'bus-media',observed_at:now108,kind:'music',liveEnded:false,liveStatus:'live',isLive:true,onAir:true,replayOnly:false}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now109=new Date().toISOString();for(const bad109 of [{autoplayBlocked:true},{autoplayPrevented:true},{userGestureRequired:true},{userInteractionRequired:true},{interactionRequired:true},{clickToPlay:true},{tapToPlay:true},{requiresUserGesture:true},{autoplayStatus:'blocked'},{interactionStatus:'awaiting_interaction'},{canAutoplay:false},{detail:{autoplayBlocked:true}}]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a109.mp3',source:'bus-media',observed_at:now109,kind:'music',...bad109}).error,'media_source_required',JSON.stringify(bad109));assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music109.mp3',source:'bus-media',observed_at:now109,kind:'music',autoplayBlocked:false,autoplayStatus:'allowed',canAutoplay:true,userGestureRequired:false}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now110=new Date().toISOString();for(const bad110 of [{muted:true},{isMuted:true},{volume:0},{volumeLevel:0},{audioMuted:true},{outputMuted:true},{audioOutputStatus:'unavailable'},{outputStatus:'disconnected'},{visibilityState:'hidden'},{documentHidden:true},{displayOff:true},{audible:false},{detail:{muted:true}}]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a110.mp3',source:'bus-media',observed_at:now110,kind:'music',...bad110}).error,'media_source_required',JSON.stringify(bad110));assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music110.mp3',source:'bus-media',observed_at:now110,kind:'music',muted:false,volume:0.8,audioOutputStatus:'available',visibilityState:'visible',audible:true}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now111=new Date().toISOString();for(const bad111 of [{adPlaying:true},{isAd:true},{adBreak:true},{inAdBreak:true},{prerollPlaying:true},{midroll:true},{playbackType:'ad'},{segmentType:'advertisement'},{adStatus:'playing'},{segmentType:'commercial'},{contentPlaying:false},{detail:{adPlaying:true}}]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a111.mp3',source:'bus-media',observed_at:now111,kind:'music',...bad111}).error,'media_source_required',JSON.stringify(bad111));assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music111.mp3',source:'bus-media',observed_at:now111,kind:'music',adPlaying:false,adBreak:false,playbackType:'content',segmentType:'content',contentPlaying:true}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now112=new Date().toISOString();for(const bad112 of [{playbackRate:0},{playbackSpeed:0},{rate:0},{frameFrozen:true},{frozenFrame:true},{videoFrozen:true},{playbackFrozen:true},{frameStatus:'frozen'},{playbackRateStatus:'stalled'},{framesAdvancing:false},{detail:{playbackRate:0}}]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a112.mp3',source:'bus-media',observed_at:now112,kind:'music',...bad112}).error,'media_source_required',JSON.stringify(bad112));assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music112.mp3',source:'bus-media',observed_at:now112,kind:'music',playbackRate:1,frameFrozen:false,frameStatus:'advancing',framesAdvancing:true}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now113=new Date().toISOString();for(const bad113 of [{sessionExpired:true},{streamSessionExpired:true},{concurrentLimitExceeded:true},{deviceLimitReached:true},{tooManyStreams:true},{anotherDevicePlaying:true},{sessionStatus:'expired'},{concurrencyStatus:'exceeded'},{deviceStatus:'limit_reached'},{sessionValid:false},{streamSessionValid:false},{detail:{sessionExpired:true}}]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a113.mp3',source:'bus-media',observed_at:now113,kind:'music',...bad113}).error,'media_source_required',JSON.stringify(bad113));assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music113.mp3',source:'bus-media',observed_at:now113,kind:'music',sessionExpired:false,sessionStatus:'active',concurrentLimitExceeded:false,sessionValid:true}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now114=new Date().toISOString();for(const bad114 of [{thumbnailOnly:true},{posterOnly:true},{previewOnly:true},{storyboardOnly:true},{spriteOnly:true},{coverOnly:true},{isThumbnail:true},{renditionType:'thumbnail'},{presentationStatus:'poster'},{assetType:'preview'},{fullMediaAvailable:false},{detail:{thumbnailOnly:true}}]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a114.mp3',source:'bus-media',observed_at:now114,kind:'music',...bad114}).error,'media_source_required',JSON.stringify(bad114));assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music114.mp3',source:'bus-media',observed_at:now114,kind:'music',thumbnailOnly:false,previewOnly:false,renditionType:'full',fullMediaAvailable:true}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now115=new Date().toISOString();for(const bad115 of [{audioTrackMissing:true},{videoTrackMissing:true},{noAudioTrack:true},{noVideoTrack:true},{audioTrackUnavailable:true},{videoTrackUnavailable:true},{trackStatus:'missing'},{audioStatus:'no_audio'},{videoStatus:'no_video'},{hasAudio:false},{hasVideo:false},{detail:{audioTrackMissing:true}}]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a115.mp3',source:'bus-media',observed_at:now115,kind:'music',...bad115}).error,'media_source_required',JSON.stringify(bad115));assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music115.mp3',source:'bus-media',observed_at:now115,kind:'music',audioTrackMissing:false,videoTrackMissing:false,trackStatus:'present',hasAudio:true,hasVideo:true}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now116=new Date().toISOString();for(const bad116 of [{locked:true},{isLocked:true},{mediaLocked:true},{pinRequired:true},{pinLocked:true},{parentalLock:true},{parentalControlLocked:true},{lockStatus:'locked'},{pinStatus:'required'},{parentalStatus:'locked'},{unlocked:false},{detail:{locked:true}}]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a116.mp3',source:'bus-media',observed_at:now116,kind:'music',...bad116}).error,'media_source_required',JSON.stringify(bad116));assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music116.mp3',source:'bus-media',observed_at:now116,kind:'music',locked:false,pinRequired:false,parentalLock:false,lockStatus:'unlocked',unlocked:true}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now117=new Date().toISOString();for(const bad117 of [{downloadOnly:true},{offlineOnly:true},{downloadRequired:true},{notStreamable:true},{streamingDisabled:true},{playbackMode:'download'},{deliveryMode:'offline'},{streamStatus:'unavailable'},{streamable:false},{streamingAvailable:false},{canStream:false},{detail:{downloadOnly:true}}]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a117.mp3',source:'bus-media',observed_at:now117,kind:'music',...bad117}).error,'media_source_required',JSON.stringify(bad117));assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music117.mp3',source:'bus-media',observed_at:now117,kind:'music',downloadOnly:false,offlineOnly:false,playbackMode:'stream',streamable:true,streamingAvailable:true,canStream:true}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now118=new Date().toISOString();for(const bad118 of [{appOnly:true},{requiresApp:true},{externalPlayerRequired:true},{castOnly:true},{mobileOnly:true},{desktopOnly:true},{platformStatus:'unsupported'},{deviceStatus:'incompatible'},{playbackTarget:'external_app'},{deviceCompatible:false},{browserSupported:false},{detail:{appOnly:true}}]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a118.mp3',source:'bus-media',observed_at:now118,kind:'music',...bad118}).error,'media_source_required',JSON.stringify(bad118));assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music118.mp3',source:'bus-media',observed_at:now118,kind:'music',appOnly:false,requiresApp:false,externalPlayerRequired:false,platformStatus:'supported',deviceCompatible:true,browserSupported:true}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now119=new Date().toISOString();for(const bad119 of [{wifiOnly:true},{requiresWifi:true},{meteredBlocked:true},{dataSaverBlocked:true},{networkBlocked:true},{connectionRequired:true},{networkStatus:'offline'},{connectionStatus:'no_network'},{networkRequirement:'wifi_only'},{online:false},{networkAvailable:false},{detail:{wifiOnly:true}}]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a119.mp3',source:'bus-media',observed_at:now119,kind:'music',...bad119}).error,'media_source_required',JSON.stringify(bad119));assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music119.mp3',source:'bus-media',observed_at:now119,kind:'music',wifiOnly:false,requiresWifi:false,meteredBlocked:false,networkStatus:'online',online:true,networkAvailable:true}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now120=new Date().toISOString();for(const bad120 of [{maintenanceMode:true},{underMaintenance:true},{plannedMaintenance:true},{scheduledMaintenance:true},{downForMaintenance:true},{maintenanceActive:true},{maintenanceStatus:'active'},{serviceStatus:'maintenance'},{serviceState:'under_maintenance'},{opsStatus:'planned_maintenance'},{serviceUp:false},{detail:{maintenanceMode:true}}]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a120.mp3',source:'bus-media',observed_at:now120,kind:'music',...bad120}).error,'media_source_required',JSON.stringify(bad120));assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music120.mp3',source:'bus-media',observed_at:now120,kind:'music',maintenanceMode:false,underMaintenance:false,plannedMaintenance:false,maintenanceStatus:'none',serviceStatus:'operational',serviceUp:true,operational:true}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now121=new Date().toISOString();for(const bad121 of [{serverFull:true},{atCapacity:true},{capacityFull:true},{queueFull:true},{queueRequired:true},{waitingInQueue:true},{quotaExceeded:true},{quotaExhausted:true},{rateLimited:true},{capacityStatus:'full'},{queueStatus:'waiting'},{capacityAvailable:false},{detail:{serverFull:true}}]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a121.mp3',source:'bus-media',observed_at:now121,kind:'music',...bad121}).error,'media_source_required',JSON.stringify(bad121));assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music121.mp3',source:'bus-media',observed_at:now121,kind:'music',serverFull:false,atCapacity:false,queueRequired:false,quotaExceeded:false,capacityStatus:'available',queueStatus:'admitted',capacityAvailable:true}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now122=new Date().toISOString();for(const bad122 of [{audioOnly:true},{videoOnly:true},{textOnly:true},{transcriptOnly:true},{subtitleOnly:true},{captionsOnly:true},{lyricsOnly:true},{imageOnly:true},{slideshowOnly:true},{mediaForm:'audio_only'},{formStatus:'text_only'},{fullFormAvailable:false},{detail:{audioOnly:true}}]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a122.mp3',source:'bus-media',observed_at:now122,kind:'music',...bad122}).error,'media_source_required',JSON.stringify(bad122));assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music122.mp3',source:'bus-media',observed_at:now122,kind:'music',audioOnly:false,textOnly:false,transcriptOnly:false,mediaForm:'full',formStatus:'complete',fullFormAvailable:true}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now123=new Date().toISOString();for(const bad123 of [{languageUnsupported:true},{audioLanguageUnsupported:true},{dubMissing:true},{dubUnavailable:true},{noDub:true},{translationMissing:true},{translationUnavailable:true},{noTranslation:true},{languageMismatch:true},{originalLanguageOnly:true},{languageStatus:'unsupported'},{dubStatus:'missing'},{languageSupported:false},{detail:{languageUnsupported:true}}]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a123.mp3',source:'bus-media',observed_at:now123,kind:'music',...bad123}).error,'media_source_required',JSON.stringify(bad123));assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music123.mp3',source:'bus-media',observed_at:now123,kind:'music',languageUnsupported:false,dubMissing:false,translationMissing:false,languageStatus:'supported',dubStatus:'available',languageSupported:true}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now124=new Date().toISOString();for(const bad124 of [{consentRequired:true},{consentMissing:true},{consentPending:true},{termsNotAccepted:true},{termsAcceptanceRequired:true},{ageVerificationRequired:true},{ageVerificationPending:true},{ageVerificationFailed:true},{ageGateRequired:true},{identityVerificationRequired:true},{consentStatus:'pending'},{ageVerificationStatus:'failed'},{consentGranted:false},{ageVerified:false},{detail:{consentRequired:true}}]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a124.mp3',source:'bus-media',observed_at:now124,kind:'music',...bad124}).error,'media_source_required',JSON.stringify(bad124));assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music124.mp3',source:'bus-media',observed_at:now124,kind:'music',consentRequired:false,termsNotAccepted:false,ageVerificationRequired:false,consentStatus:'granted',ageVerificationStatus:'verified',consentGranted:true,ageVerified:true,termsAccepted:true}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now125=new Date().toISOString();for(const bad125 of [{accountSuspended:true},{accountBanned:true},{accountDisabled:true},{accountDeactivated:true},{accountLocked:true},{userBanned:true},{userSuspended:true},{loginRequired:true},{signInRequired:true},{authenticationRequired:true},{accountStatus:'suspended'},{userStatus:'banned'},{accountActive:false},{authenticated:false},{detail:{accountSuspended:true}}]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a125.mp3',source:'bus-media',observed_at:now125,kind:'music',...bad125}).error,'media_source_required',JSON.stringify(bad125));assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music125.mp3',source:'bus-media',observed_at:now125,kind:'music',accountSuspended:false,accountBanned:false,loginRequired:false,accountStatus:'active',userStatus:'active',accountActive:true,authenticated:true}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now126=new Date().toISOString();for(const bad126 of [{paymentFailed:true},{paymentDeclined:true},{cardDeclined:true},{billingHold:true},{billingSuspended:true},{insufficientFunds:true},{insufficientBalance:true},{paymentRequired:true},{checkoutRequired:true},{billingStatus:'failed'},{paymentStatus:'declined'},{paid:false},{paymentCompleted:false},{billingCurrent:false},{detail:{paymentFailed:true}}]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a126.mp3',source:'bus-media',observed_at:now126,kind:'music',...bad126}).error,'media_source_required',JSON.stringify(bad126));assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music126.mp3',source:'bus-media',observed_at:now126,kind:'music',paymentFailed:false,cardDeclined:false,billingHold:false,paymentRequired:false,billingStatus:'current',paymentStatus:'paid',paid:true,paymentCompleted:true,billingCurrent:true}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now127=new Date().toISOString();for(const bad127 of [{underReview:true},{pendingReview:true},{pendingApproval:true},{awaitingReview:true},{awaitingApproval:true},{manualReviewRequired:true},{reviewRequired:true},{approvalRequired:true},{notApproved:true},{appealPending:true},{reviewStatus:'pending'},{approvalStatus:'under_review'},{approved:false},{reviewPassed:false},{detail:{underReview:true}}]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a127.mp3',source:'bus-media',observed_at:now127,kind:'music',...bad127}).error,'media_source_required',JSON.stringify(bad127));assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music127.mp3',source:'bus-media',observed_at:now127,kind:'music',underReview:false,pendingApproval:false,reviewRequired:false,approvalRequired:false,reviewStatus:'approved',approvalStatus:'approved',approved:true,reviewPassed:true}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now128=new Date().toISOString();for(const bad128 of [{lowQuality:true},{degradedQuality:true},{qualityDegraded:true},{qualityReduced:true},{reducedQuality:true},{bitrateReduced:true},{lowBitrate:true},{resolutionReduced:true},{sdOnly:true},{qualityLimited:true},{degradedPlayback:true},{qualityDowngraded:true},{qualityStatus:'degraded'},{playbackQuality:'low'},{fullQualityAvailable:false},{detail:{lowQuality:true}}]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a128.mp3',source:'bus-media',observed_at:now128,kind:'music',...bad128}).error,'media_source_required',JSON.stringify(bad128));assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music128.mp3',source:'bus-media',observed_at:now128,kind:'music',lowQuality:false,degradedQuality:false,qualityReduced:false,sdOnly:false,qualityStatus:'full',playbackQuality:'original',fullQualityAvailable:true}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now129=new Date().toISOString();for(const bad129 of [{highLatency:true},{latencyExceeded:true},{excessiveLatency:true},{playbackDelayed:true},{delayedPlayback:true},{outOfSync:true},{syncFailed:true},{audioVideoDesync:true},{avDesync:true},{lipSyncFailed:true},{latencyStatus:'high'},{syncStatus:'out_of_sync'},{latencyOk:false},{inSync:false},{detail:{highLatency:true}}]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a129.mp3',source:'bus-media',observed_at:now129,kind:'music',...bad129}).error,'media_source_required',JSON.stringify(bad129));assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music129.mp3',source:'bus-media',observed_at:now129,kind:'music',highLatency:false,playbackDelayed:false,outOfSync:false,syncFailed:false,latencyStatus:'low',syncStatus:'in_sync',latencyOk:true,inSync:true}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now130=new Date().toISOString();for(const bad130 of [{interrupted:true},{playbackInterrupted:true},{callInterruption:true},{interruptedByCall:true},{audioFocusLost:true},{focusLost:true},{alarmInterruption:true},{notificationInterruption:true},{systemInterruption:true},{interruptionPending:true},{interruptionStatus:'interrupted'},{playbackInterruptionStatus:'call'},{uninterrupted:false},{playbackUninterrupted:false},{detail:{interrupted:true}}]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a130.mp3',source:'bus-media',observed_at:now130,kind:'music',...bad130}).error,'media_source_required',JSON.stringify(bad130));assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music130.mp3',source:'bus-media',observed_at:now130,kind:'music',interrupted:false,playbackInterrupted:false,callInterruption:false,audioFocusLost:false,interruptionStatus:'none',uninterrupted:true,playbackUninterrupted:true}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const now131=new Date().toISOString();for(const bad131 of [{castFailed:true},{castingFailed:true},{castDisconnected:true},{castUnavailable:true},{airplayFailed:true},{airplayDisconnected:true},{mirroringFailed:true},{screenMirroringFailed:true},{screencastFailed:true},{receiverUnavailable:true},{receiverDisconnected:true},{castSessionEnded:true},{castStatus:'failed'},{airplayStatus:'disconnected'},{castConnected:false},{detail:{castFailed:true}}]){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/a131.mp3',source:'bus-media',observed_at:now131,kind:'music',...bad131}).error,'media_source_required',JSON.stringify(bad131));assert.strictEqual(m.state.media.playing,false);assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:'https://media.example.com/music131.mp3',source:'bus-media',observed_at:now131,kind:'music',castFailed:false,castDisconnected:false,airplayFailed:false,mirroringFailed:false,receiverUnavailable:false,castStatus:'connected',airplayStatus:'connected',castConnected:true,receiverAvailable:true}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const n132=new Date().toISOString(),u132='https://media.example.com/a132.mp3';for(const b132 of ['batteryLow','batteryCritical','lowBattery','lowPowerMode','powerSavingMode','batterySaverOn','thermalThrottling','deviceOverheating','overheating','thermalShutdownPending'].map(k=>({[k]:true})).concat([{powerStatus:'low_battery'},{batteryStatus:'critical'},{thermalStatus:'throttled'},{batteryOk:false},{powerOk:false},{detail:{batteryLow:true}}])){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:u132,source:'bus-media',observed_at:n132,kind:'music',...b132}).error,'media_source_required',JSON.stringify(b132));assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:u132,source:'bus-media',observed_at:n132,kind:'music',batteryLow:false,lowPowerMode:false,thermalThrottling:false,powerStatus:'normal',batteryStatus:'charged',batteryOk:true,powerOk:true}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const n133=new Date().toISOString(),u133='https://media.example.com/a133.mp3';for(const b133 of ['storageFull','diskFull','cacheFull','noStorageSpace','storageExhausted','insufficientStorage','storageQuotaExceeded','cacheEvicted','downloadStorageUnavailable','storageUnavailable'].map(k=>({[k]:true})).concat([{storageStatus:'full'},{diskStatus:'no_space'},{cacheStatus:'exhausted'},{storageAvailable:false},{diskOk:false},{detail:{storageFull:true}}])){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:u133,source:'bus-media',observed_at:n133,kind:'music',...b133}).error,'media_source_required',JSON.stringify(b133));assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:u133,source:'bus-media',observed_at:n133,kind:'music',storageFull:false,diskFull:false,cacheFull:false,storageStatus:'ok',diskStatus:'ok',storageAvailable:true,diskOk:true,cacheOk:true}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const n134=new Date().toISOString(),u134='https://media.example.com/a134.mp3';for(const b134 of ['updateRequired','upgradeRequired','forceUpgrade','appOutdated','versionUnsupported','unsupportedVersion','minimumVersionNotMet','clientTooOld','updatePending','mandatoryUpdate'].map(k=>({[k]:true})).concat([{updateStatus:'required'},{versionStatus:'unsupported'},{appStatus:'outdated'},{versionSupported:false},{appUpToDate:false},{detail:{updateRequired:true}}])){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:u134,source:'bus-media',observed_at:n134,kind:'music',...b134}).error,'media_source_required',JSON.stringify(b134));assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:u134,source:'bus-media',observed_at:n134,kind:'music',updateRequired:false,upgradeRequired:false,appOutdated:false,updateStatus:'current',versionStatus:'supported',versionSupported:true,appUpToDate:true}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const n135=new Date().toISOString(),u135='https://media.example.com/a135.mp3';for(const b135 of ['courtOrderedRemoval','injunctionActive','legalHold','courtSeizure','seizedByCourt','regulatoryBan','prohibitedContent','illegalContent','unlawfulDistribution','complianceHold'].map(k=>({[k]:true})).concat([{legalStatus:'injunction'},{courtStatus:'seized'},{complianceStatus:'prohibited'},{legallyCleared:false},{distributionLawful:false},{detail:{legalHold:true}}])){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:u135,source:'bus-media',observed_at:n135,kind:'music',...b135}).error,'media_source_required',JSON.stringify(b135));assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:u135,source:'bus-media',observed_at:n135,kind:'music',courtOrderedRemoval:false,injunctionActive:false,legalHold:false,regulatoryBan:false,legalStatus:'cleared',courtStatus:'none',complianceStatus:'compliant',legallyCleared:true,distributionLawful:true}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const n136=new Date().toISOString(),u136='https://media.example.com/a136.mp3';for(const b136 of ['rentalExpired','viewingWindowExpired','viewingWindowClosed','watchWindowExpired','playbackWindowClosed','accessWindowExpired','rentalWindowEnded','entitlementWindowClosed','windowExpired','viewingPeriodEnded'].map(k=>({[k]:true})).concat([{windowStatus:'expired'},{rentalStatus:'expired'},{viewingStatus:'closed'},{windowOpen:false},{rentalActive:false},{detail:{rentalExpired:true}}])){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:u136,source:'bus-media',observed_at:n136,kind:'music',...b136}).error,'media_source_required',JSON.stringify(b136));assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:u136,source:'bus-media',observed_at:n136,kind:'music',rentalExpired:false,viewingWindowExpired:false,viewingWindowClosed:false,windowStatus:'open',rentalStatus:'active',viewingStatus:'open',windowOpen:true,rentalActive:true,viewingWindowOpen:true}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
const n137=new Date().toISOString(),u137='https://media.example.com/a137.mp3';for(const b137 of ['playLimitExceeded','viewLimitReached','maxViewsReached','watchLimitExceeded','playQuotaExhausted','viewQuotaExhausted','maxPlaysExceeded','playsExhausted','viewsExhausted','noPlaysRemaining'].map(k=>({[k]:true})).concat([{playLimitStatus:'exceeded'},{viewLimitStatus:'reached'},{quotaStatus:'exhausted'},{withinPlayLimit:false},{playAllowed:false},{detail:{playLimitExceeded:true}}])){m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:u137,source:'bus-media',observed_at:n137,kind:'music',...b137}).error,'media_source_required',JSON.stringify(b137));assert.deepStrictEqual(m.state.media.externalUrls,[]);}
m.selectMedia('music');assert.strictEqual(m.toggleMediaPlay({url:u137,source:'bus-media',observed_at:n137,kind:'music',playLimitExceeded:false,viewLimitReached:false,maxViewsReached:false,playQuotaExhausted:false,playLimitStatus:'within',viewLimitStatus:'within',quotaStatus:'available',withinPlayLimit:true,playAllowed:true}).playing,true);assert.strictEqual(m.toggleMediaPlay().playing,false);
(async()=>{globalThis.fetch=async()=>({ok:true,json:async()=>({sellable:0,charging:false,catalogue:{sellable:0,charging:false,tiers:[{tier:'free',price_cents:0},{tier:'entry',price_cents:1500},{tier:'medium',price_cents:3500},{tier:'advanced',price_cents:7000}]}})});const cp75=await m.loadCatalogue();assert.strictEqual(m.tierPriceLabel('advanced'),'$70');cp75.advanced=1;cp75.free=999;assert.strictEqual(m.tierPriceLabel('advanced'),'$70');assert.strictEqual(m.tierPriceLabel('free'),'$0');assert.strictEqual(m.previewTier('advanced').price,70);globalThis.fetch=async()=>{throw new Error('down')};const cq75=await m.loadCatalogue();assert.strictEqual(m.tierPriceLabel('advanced'),'—');cq75.advanced=1;assert.strictEqual(m.tierPriceLabel('advanced'),'—');console.log('node ok');})().catch(e=>{console.error(e);process.exit(1);});
""", capture_output=True, text=True)
if node.returncode != 0:
    print(node.stdout); print(node.stderr)
ck('brain_spin','brainSpin' in html and 'brainSpin 24s' in html and '@keyframes brainSpin' in html)
ck('seven_langs','LANGS7' in js and 'setLanguage7' in js)
ck('addr_not_shown',"showPanel(I18N[state.lang].membership,state.membership.sameOrigin" not in js)
ck('hologram_ui','holoStage' in html and '全息贾维斯' in html and 'hologramBoard' in js)
ck('hologram_layers','HOLO_LAYERS' in js and 'decorativeRings:false' in js)
ck('node_logic', node.returncode == 0 and 'node ok' in node.stdout)
ck('internal_two_groups','internalGroups' in html and '内部办公群' in html and '开发通讯群' in html and '分开不混' in html)
ck('group_rules','默认只看' in html and '@成员点名可回话' in html and 'watch-only' in js and 'canSpeakInternal' in js)
ck('presence_lights','memberList' in html and 'setPresence' in js and 'presence' in js)
ck('presence_honest_unknown',"helmsman:'unknown'" in js and '🟢' not in html and '🟡' not in html)
ck('unique_operator','claimWorkorder' in js and 'unique_operator' in js)
ck('erp_workorders_ui','erpWorkorders' in html and '半自动三档' in html and '唯一操作人' in html)
ck('erp_workorders_logic','setErpTier' in js and 'helmsman_only_full_auto' in js and 'artifact_required' in js)
ck('five_lights_ui','fiveLights' in html and '五灯' in html and '一门四面' in html)
ck('five_lights_logic','FIVE_LIGHTS' in js and 'perEventDbWrite:false' in js and 'MODE_GROUP' in js)
ck('blueprint_review_ui','blueprintReview' in html and '图纸回顾' in html and '内部两个群' in html)
ck('group_digest_ui','groupDigest' in html and '内部两群摘要' in html and '分开不混' in html)
ck('group_digest_logic','helmsmanDigest' in js and 'escalateP0' in js and 'mixed:false' in js)
ck('blueprint_review_logic','BLUEPRINT_ITEMS' in js and 'blueprintReviewBoard' in js and 'local_ready_production_not_cut' in js)
ck('admin_entry_ui','adminEntry' in html and '管理员入口' in html and '超集同界面' in html)
ck('admin_entry_logic','adminEntryBoard' in js and 'callForAdmin:false' in js)
ck('weather_honest','weatherFace' in html and '诚实占位' in html and 'not_wired' in js)
ck('mode_switch_gate','mode_switch_gate' in js)
ck('local_day_key_gate','local_day_key_gate' in js and 't instanceof Date' in js and 'now||new Date()' not in js)
ck('consent_time_gate','consent_time_gate' in js and "typeof on!=='boolean'" in js and 'evidenceTimeGate(at)' in js)
ck('byo_session_wording','session only' in i18n_js and '刷新即丢' in i18n_js and 'byoKeySessionNote' in js)
ck('group_search_ui','groupSearchFace' in html and '内部两群检索' in html)
ck('group_search_logic','groupSearch' in js and 'mixed:false' in js)
ck('group_pins_ui','groupPinsFace' in html and '内部两群置顶' in html and '不经掌舵人转话' in html)
ck('group_pins_logic','pinGroupMessage' in js and 'relayGroupDigest' in js and 'helmsmanRelay:false' in js)
ck('group_export_logic','exportInternalGroup' in js and 'publicVisible:false' in js)
ck('group_threads_ui','groupThreadsFace' in html and '内部两群话题串' in html and '@点名可回话' in html)
ck('group_threads_logic','replyGroupMessage' in js and 'groupThread' in js and 'threadRoot' in js)
ck('mention_inbox_logic','mentionInbox' in js and 'markMentionRead' in js and 'helmsmanRelay:false' in js)
ck('group_acks_ui','groupAcksFace' in html and '内部两群回执' in html and '不经掌舵人转话' in html)
ck('group_acks_logic','ackGroupMessage' in js and 'unackedP0Board' in js and 'helmsmanRelay:false' in js)
ck('presence_heartbeat_logic','presenceHeartbeat' in js and 'presenceStaleBoard' in js)
ck('presence_lights_live','renderPresenceLights' in js and 'data-member=' in html and 'PRESENCE_LIGHTS' in js)
ck('weather_honest_source','observed_at' in js and "payload.source||'bus'" not in js and 'sb-weather-city' in js)
ck('group_duty_ui','groupDutyFace' in html and '内部两群值班交接' in html and '静默时段P0穿透' in html)
ck('group_duty_logic','handoverDuty' in js and 'dutyBoard' in js and 'helmsmanRelay:false' in js)
ck('group_quiet_logic','setGroupQuiet' in js and 'shouldNotifyGroup' in js and 'p0_breaks_quiet' in js)
ck('group_announce_ui','groupAnnounceFace' in html and '内部两群公告' in html and '决策板' in html)
ck('group_announce_logic','postGroupAnnouncement' in js and 'ackGroupAnnouncement' in js and 'helmsmanRelay:false' in js)
ck('group_decision_logic','recordGroupDecision' in js and 'pending_brain_write' in js and 'groupDecisionBoard' in js)
ck('five_lights_honest_source',"color:'unknown'" in js and 'light_source_required' in js and "chat:'green'" not in js)
ck('membership_price_honest','tierPriceLabel' in js and "'$'+t.price" not in js and 'await loadCatalogue();renderMembership();' in js and 'catalogue_unavailable' in js)
ck('personal_tier_honest_verdict','membership_verdict_required' in js and 'tierSource' in js)
ck('dualproto_model_honest','dualprotoModels' in js and 'model_protocol_mismatch' in js and 'id="keyModel"' in html and "k.slice(0,4)" not in js)
ck('media_honest_source','media_source_required' in js and 'waiting for media source' in js)
ck('erp_honest_source','erp_source_required' in js and 'waiting for ERP source' in js and "workorder:'semi-auto'" not in js)
ck('workbench_adaptive','adaptive:true' in js and 'waiting_for_real_work' in js and 'board_full' not in js and 'capacity:7' not in js)
ck('erp_workorder_authz','helmsman_only_approval' in js and "by||'helmsman'" not in js)
ck('group_watch_only_unified','postInternal(groupId,from,t,opts||{})' in js and 'state.teamGroups.office.messages' not in js)
ck('group_speak_forge_gate','o.dispatchedBy' not in js and 'o.mentions||parseMentions' not in js and 'o.quota' not in js)
ck('presence_heartbeat_source_gate','presence_heartbeat_source_required' in js)
ck('presence_source_text_gate','presence_source_required' in js and 'stale_heartbeat' in js and "state.presence[m]!=='offline'" not in js)
ck('group_relay_reply_authz','chair_dispatch_only' in js and "dispatchedBy:by==='deeprhys'?undefined:'deeprhys'" not in js and 'text_too_long' in js)
ck('group_p0_quiet_gate','p0_pin_helmsman_only' in js and 'quiet_too_long' in js and 'quiet_owned' in js)
ck('group_announce_decision_gate','announce_chair_only' in js and 'duplicate_announcement' in js and 'duplicate_pending_decision' in js and 'stale_handover' in js)
ck('workbench_evidence_gate','artifact_not_evidence' in js and 'completer_required' in js and 'title_too_long' in js and 'completedBy' in js)
ck('erp_workorder_completion_gate','operator_only_completion' in js and 'duplicate_active_workorder' in js and 'evidence_too_long' in js and 'already_done' in js)
ck('junshi_triangulation_gate','duplicateSourceRejected' in js and 'evidence_too_many' in js and "typeof e.value==='number'" in js)
ck('weather_freshness_gate','WEATHER_MAX_AGE_MS' in js and 'weatherFresh' in js and "typeof t!=='number'" in js)
ck('skin_restore_gate','cleanSkin' in js and 'validDayKey' in js and 'Object.assign(state.skin' not in js)
ck('time_evidence_gate','validTimeEvidence' in js and 'reminderNextId' in js and 'notifyNextId' in js)
ck('event_responder_gate','duplicate_pending_sediment' in js and 'payload_bad' in js and 'unifiedEventSeq' in js)
ck('meaning_honesty_gate','local_preview_unwired' in js and 'original_untranslated' in js and "hits.length?'过'" not in js)
ck('junshi_honesty_gate','triangulationReady' in js and "sources.length>=3?'过'" not in js and 'no_tagged_evidence' in js)
ck('status_snapshot_gate','statusFreshness' in js and 'stale snapshot, not current truth' in js and 'TRUE_NUMBERS[k].total' in js)
ck('display_hologram_gate','cleanFinite' in js and 'bad_density' in js and 'bad_spin' in js and 'Number(v)||0' not in js)
ck('group_time_gate','groupTimeGate' in js and 'duty_log_full' in js and 'announce_log_full' in js and 'decision_log_full' in js)
ck('presence_light_time_gate','evidenceTimeGate(observed_at)' in js and 'evidenceTimeGate(observed)' in js and 'cleanPersonText(ev.source,200)' in js)
ck('byo_key_gate','byo_key_gate' in js and "typeof raw!=='string'" in js and 'k.length>512' in js and "String(raw||'')" not in js)
ck('personal_source_gate','personal_source_gate' in js and 'cleanPersonText' in js and 'source_limit' in js and "hasOwnProperty.call(STORAGE" in js)
ck('catalogue_price_gate','catalogue_price_gate' in js and 'cleanCataloguePrices' in js and 'Number.isSafeInteger(x.price_cents)' in js and "o.sellable!==0" in js)
ck('ai_role_memory_gate','ai_role_memory_gate' in js and 'aiMemberOf' in js and 'memory.length>=500' in js)
ck('workbench_task_gate','workbench_task_gate' in js and 'task_log_full' in js and 'title_bad' in js and 'hasOwnProperty.call(map,id)' in js)
ck('erp_workorder_gate','erp_workorder_gate' in js and 'erpWorkorderOf' in js and 'cleanPersonText(title,200)' in js and 'cleanPersonText(evidence,500)' in js)
ck('prototype_group_gate','prototype_group_gate' in js and 'internalGroupOf' in js and js.count('internalGroups[')==1 and 'in MODE_GROUP' not in js)
ck('group_board_alias_gate','group_board_alias_gate' in js and 'groupTextBad' in js and 'state.groupDecisions.slice()' not in js and 'state.dutyLog.slice()' not in js)
ck('group_message_alias_gate','group_message_alias_gate' in js and 'groupMessageCopy(m)' in js and 'g.messages.slice()' not in js)
ck('evidence_time_gate','evidenceTimeGate' in js and 'EVIDENCE_FUTURE_SKEW_MS' in js and "isNaN(Date.parse(at))" not in js)
ck('unified_event_alias_gate','unified_event_alias_gate' in js and 'unifiedEventCopy(ev)' in js and "String(type||'')" not in js)
ck('star_point_alias_gate','star_point_alias_gate' in js and 'pointCopy(p)' in js and 'filterPoints(query){const q=String' not in js)
ck('reminder_notify_gate','reminder_notify_gate' in js and 'cleanPersonText(text,120)' in js and 'cleanPersonText(text,500)' in js and "trim().slice(0,120)" not in js and "String(kind||'info')" not in js and "String(query||'')" not in js)
ck('evidence_source_alias_gate','evidence_source_alias_gate' in js and 'evidenceTextBad' in js and 'return Object.assign({},reply)' in js and 'state.dataSources.push(src);return src' not in js)
ck('group_index_gate','group_index_gate' in js and 'Number.isSafeInteger(index)' in js and js.count('g.messages[index]')==2 and 'g.messages[rootIndex]' not in js)
ck('group_post_text_gate','group_post_text_gate' in js and "typeof text==='string'?text.trim():''" in js and "String(text||'')" not in js)
ck('settings_restore_alias_gate','settings_restore_alias_gate' in js and 'cleanPersonText(v.owner,24)' in js and 'return Object.assign({},state.skin)' in js and 'String(day||' not in js and 'COCKPIT_LANGS.includes(patch.lang)' in js)
ck('presence_source_text_gate','presence_source_text_gate' in js and 'cleanPersonText(ev.source,200)' in js and 'cleanPersonText(o.source,200)' in js and '!g.members.includes(member))return null' in js and 'source.length>200' not in js)
ck('blueprint_alias_gate','blueprint_alias_gate' in js and 'Object.freeze(BLUEPRINT_ITEMS)' in js and 'MODE_GROUP=Object.freeze' in js)
ck('remaining_constant_alias_gate','remaining_constant_alias_gate' in js and 'LANG_GATEWAY=Object.freeze' in js and 'TRUE_NUMBERS=Object.freeze' in js and 'RAIL_CHARTS=Object.freeze' in js and 'LANGS12=Object.freeze' in js and 'PRESENCE=Object.freeze' in js)
ck('core_constant_alias_gate','core_constant_alias_gate' in js and 'COCKPIT_LANGS=Object.freeze' in js and 'Object.freeze(POINTS)' in js and 'STORAGE=Object.freeze' in js)
ck('weather_source_text_gate','weather_source_text_gate' in js and 'cleanPersonText(payload.source,200)' in js and 'payload.source.trim()' not in js)
ck('junshi_source_text_gate','junshi_source_text_gate' in js and 'cleanPersonText(e.source,200)' in js and 'cleanPersonText(snap.source,200)' in js)
ck('mention_boundary_gate','mention_boundary_gate' in js and 'parseMentions(m.text)' in js and "includes('@'+member)" not in js)
ck('catalogue_alias_gate','catalogue_alias_gate' in js and 'return Object.assign({},cataloguePrices)' in js and 'return cataloguePrices' not in js)
ck('command_palette_alias_gate','command_palette_alias_gate' in js and 'Object.freeze(COMMANDS)' in js)
ck('presence_time_type_gate','presence_time_type_gate' in js and 'bad_stale_window' in js and 'Number(nowMs)' not in js and 'Number(staleMs)' not in js)
ck('board_time_type_gate','board_time_type_gate' in js and 'boardNowMs(nowIso)' in js and 'Date.parse(nowIso)' not in js)
ck('status_time_gate','status_time_gate' in js and 'evidenceTimeGate(snap.observed_at)' in js and 'age<-EVIDENCE_FUTURE_SKEW_MS' in js)
ck('junshi_source_variant_gate','junshi_source_variant_gate' in js and 'junshiSourceKey(e.source)' in js and "normalize('NFKC')" in js)
ck('identity_variant_gate','identity_variant_gate' in js and 'personTextKey(r)' in js and 'personTextKey(s.name)' in js)
ck('task_title_variant_gate','task_title_variant_gate' in js and 'personTextKey(x.title)===norm' in js and 'personTextKey(o.title)===personTextKey(t)' in js)
ck('invisible_text_gate','invisible_text_gate' in js and 'personTextKey(n)' in js)
ck('group_text_variant_gate','group_text_variant_gate' in js and 'personTextKey(a.text)===personTextKey(t)' in js and 'personTextKey(d.text)===personTextKey(t)' in js)
ck('query_variant_gate','query_variant_gate' in js and 'personTextKey(query)' in js and 'personTextKey(q)' in js)
ck('byo_key_variant_gate','byo_key_variant_gate' in js and 'dualprotoModels' in js)
ck('evidence_source_variant_gate','evidence_source_variant_gate' in js and 'cleanPersonText(v.source,200)' in js and 'cleanPersonText(m&&m.source,200)' in js and 'cleanPersonText(c.source,200)' in js)
ck('source_key_variant_gate','source_key_variant_gate' in js and 'addDataSource' in js)
ck('media_url_variant_gate','media_url_variant_gate' in js and 'toggleMediaPlay' in js)
ck('media_host_gate','media_host_gate' in js and 'mediaHostPublic(u.hostname)' in js and '169' in js)
ck('media_url_credential_gate','media_url_credential_gate' in js and 'mediaUrlCredentialFree(u)' in js and 'externalUrls' in js)
ck('media_url_query_gate','media_url_query_gate' in js and 'mediaUrlQueryHonest(u)' in js and 'externalUrls' in js)
ck('media_url_path_gate','media_url_path_gate' in js and 'mediaUrlPathHonest(u,url)' in js and 'externalUrls' in js)
ck('media_kind_ext_gate','media_kind_ext_gate' in js and 'mediaKindExtHonest(u,state.media.kind)' in js and 'externalUrls' in js)
ck('media_claim_gate','media_claim_gate' in js and 'mediaClaimHonest(m,state.media.kind)' in js and 'externalUrls' in js)
ck('media_rights_gate','media_rights_gate' in js and 'mediaRightsHonest(m)' in js and 'externalUrls' in js)
ck('media_host_identity_gate','media_host_identity_gate' in js and 'mediaHostIdentityHonest(u,url)' in js and 'externalUrls' in js)
ck('media_measure_gate','media_measure_gate' in js and 'mediaMeasureHonest(m)' in js and 'externalUrls' in js)
ck('media_playback_gate','media_playback_gate' in js and 'mediaPlaybackHonest(m)' in js and 'externalUrls' in js)
ck('media_provenance_gate','media_provenance_gate' in js and 'mediaProvenanceHonest(m)' in js and 'externalUrls' in js)
ck('media_safety_gate','media_safety_gate' in js and 'mediaSafetyHonest(m)' in js and 'externalUrls' in js)
ck('media_access_gate','media_access_gate' in js and 'mediaAccessHonest(m)' in js and 'externalUrls' in js)
ck('media_integrity_gate','media_integrity_gate' in js and 'mediaIntegrityHonest(m)' in js and 'externalUrls' in js)
ck('media_codec_gate','media_codec_gate' in js and 'mediaCodecHonest(m)' in js and 'externalUrls' in js)
ck('media_delivery_gate','media_delivery_gate' in js and 'mediaDeliveryHonest(m)' in js and 'externalUrls' in js)
ck('media_interaction_gate','media_interaction_gate' in js and 'mediaInteractionHonest(m)' in js and 'externalUrls' in js)
ck('media_live_gate','media_live_gate' in js and 'mediaLiveHonest(m)' in js and 'externalUrls' in js)
ck('media_release_gate','media_release_gate' in js and 'mediaReleaseHonest(m)' in js and 'externalUrls' in js)
ck('media_output_gate','media_output_gate' in js and 'mediaOutputHonest(m)' in js and 'externalUrls' in js)
ck('media_rate_gate','media_rate_gate' in js and 'mediaRateHonest(m)' in js and 'externalUrls' in js)
ck('media_track_gate','media_track_gate' in js and 'mediaTrackHonest(m)' in js and 'externalUrls' in js)
ck('media_stream_gate','media_stream_gate' in js and 'mediaStreamHonest(m)' in js and 'externalUrls' in js)
ck('media_lock_gate','media_lock_gate' in js and 'mediaLockHonest(m)' in js and 'externalUrls' in js)
ck('media_preview_gate','media_preview_gate' in js and 'mediaPreviewHonest(m)' in js and 'externalUrls' in js)
ck('media_session_gate','media_session_gate' in js and 'mediaSessionHonest(m)' in js and 'externalUrls' in js)
ck('media_ad_gate','media_ad_gate' in js and 'mediaAdHonest(m)' in js and 'externalUrls' in js)
ck('media_maintenance_gate','media_maintenance_gate' in js and 'mediaMaintenanceHonest(m)' in js and 'externalUrls' in js)
ck('media_network_gate','media_network_gate' in js and 'mediaNetworkHonest(m)' in js and 'externalUrls' in js)
ck('media_device_gate','media_device_gate' in js and 'mediaDeviceHonest(m)' in js and 'externalUrls' in js)
ck('media_consent_gate','media_consent_gate' in js and 'mediaConsentHonest(m)' in js and 'externalUrls' in js)
ck('media_language_gate','media_language_gate' in js and 'mediaLanguageHonest(m)' in js and 'externalUrls' in js)
ck('media_form_gate','media_form_gate' in js and 'mediaFormHonest(m)' in js and 'externalUrls' in js)
ck('media_capacity_gate','media_capacity_gate' in js and 'mediaCapacityHonest(m)' in js and 'externalUrls' in js)
ck('media_billing_gate','media_billing_gate' in js and 'mediaBillingHonest(m)' in js and 'externalUrls' in js)
ck('media_account_gate','media_account_gate' in js and 'mediaAccountHonest(m)' in js and 'externalUrls' in js)
ck('media_interruption_gate','media_interruption_gate' in js and 'mediaInterruptionHonest(m)' in js and 'externalUrls' in js)
ck('media_playlimit_gate','media_playlimit_gate' in js and 'mediaPlayLimitHonest(m)' in js and 'externalUrls' in js)
ck('media_window_gate','media_window_gate' in js and 'mediaWindowHonest(m)' in js and 'externalUrls' in js)
ck('media_legal_gate','media_legal_gate' in js and 'mediaLegalHonest(m)' in js and 'externalUrls' in js)
ck('media_update_gate','media_update_gate' in js and 'mediaUpdateHonest(m)' in js and 'externalUrls' in js)
ck('media_storage_gate','media_storage_gate' in js and 'mediaStorageHonest(m)' in js and 'externalUrls' in js)
ck('media_power_gate','media_power_gate' in js and 'mediaPowerHonest(m)' in js and 'externalUrls' in js)
ck('media_cast_gate','media_cast_gate' in js and 'mediaCastHonest(m)' in js and 'externalUrls' in js)
ck('media_latency_gate','media_latency_gate' in js and 'mediaLatencyHonest(m)' in js and 'externalUrls' in js)
ck('media_quality_gate','media_quality_gate' in js and 'mediaQualityHonest(m)' in js and 'externalUrls' in js)
ck('media_review_gate','media_review_gate' in js and 'mediaReviewHonest(m)' in js and 'externalUrls' in js)
ck('media_freshness_gate','media_freshness_gate' in js and 'mediaFreshnessHonest(at)' in js and 'externalUrls' in js)
for n, v in checks: print(n, 'PASS' if v else 'FAIL')
ok = sum(v for _, v in checks)
print(f"{ok}/{len(checks)}")
raise SystemExit(0 if ok == len(checks) else 1)

