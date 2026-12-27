#!/usr/bin/env python3
import pathlib, subprocess
H = pathlib.Path(__file__).parent
html = (H/'index.html').read_text()
js = (H/'app.js').read_text()
checks = []
def ck(name, cond): checks.append((name, bool(cond)))
ck('centre_brain', 'Living brain' in html and 'neverSwapped:true' in js)
ck('no_decorative_rings', 'decorativeRings:false' in js)
ck('stars_knowledge', 'starsAreKnowledgePoints:true' in js and 'selectStar' in js)
ck('matrix_locked_visible', 'locked:true' in js and 'visible:true' in js)
ck('daily_reminder', 'dailyReminder:true' in js)
ck('own_brain_private', 'private by default' in html and 'privateByDefault:true' in js)
ck('default_owner_english', '主人' in html and 'lang="en"' in html)
ck('membership_same_origin', "'/cockpit/membership'" in js)
ck('charging_off', "charging:'off'" in js)
ck('tiers_prices', all(s in js for s in ("price:0","price:15","price:35","price:70")))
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
ck('erp_internal', 'erpBtn' in html and 'internalOnly:true' in js)
ck('media_ui','mediaBtn' in html and 'mediaBox' in html and 'MEDIA_KINDS' in js)
ck('media_four',all(s in js for s in ("'music'","'video'","'map'","'voice'")))
ck('reminders_ui','remindBtn' in html and 'addReminder' in js and 'matrixDailyReminder' in js)
ck('general_settings','generalSettings' in js and "entry:'general-settings'" in js)
ck('market_distinct','marketBtn' in html and 'distinctFromStore:true' in js and 'commissionPct:10' in js)
ck('team_ui','teamBtn' in html and 'teamBox' in html and 'postGroup' in js)
ck('ai_roles_memory','assignRole' in js and 'memoriesSeparate' in js)
ck('chart_pref_tags','setChartPref' in js and 'chartTags' in js and 'baweiColour' in js)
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
node = subprocess.run(['node','-e',"""
const m=require(process.argv[1]);const assert=require('assert');
assert.strictEqual(m.POINTS.length,8);
assert.deepStrictEqual(m.togglePin('junshi'),['junshi']);
assert.deepStrictEqual(m.togglePin('junshi'),[]);
assert.strictEqual(m.togglePin('nope'),null);
const g=m.groupList();assert.strictEqual(g.length,2);
assert.deepStrictEqual(g.map(x=>x.id),['office','dev']);
assert.ok(g.every(x=>x.visible&&x.members.includes('owner')));
m.askBrain('军师');assert.ok(m.exportChat().includes('owner:'));
assert.ok(m.helpText().includes('Esc'));
assert.strictEqual(m.setMode('development'),'development');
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
assert.strictEqual(m.setChartSource('junk'),'mother');
const k=m.setByoKey('sk-ant-testkey1234');
assert.strictEqual(k.kind,'claude');assert.strictEqual(k.sentToBus,false);assert.strictEqual(k.layer,'user');
assert.ok(!JSON.stringify(m.state).includes('testkey1234'));
assert.strictEqual(m.setByoKey('sk-proj-abcdefgh').kind,'openai-compatible');
assert.strictEqual(m.setByoKey('short'),null);
assert.strictEqual(m.clearByoKey(),false);assert.strictEqual(m.state.byoKey.set,false);
const sup=m.adminSuperset();assert.strictEqual(sup.superset,true);assert.deepStrictEqual(sup.missing,[]);
assert.ok(sup.admin.length>sup.user.length);
m.selectChart('sankey');m.setChartSource('user');
const s2={v:null,getItem(){return this.v},setItem(k2,v){this.v=v}};
m.persist(s2);m.state.chart='line';m.state.chartSource='mother';m.restore(s2);
assert.strictEqual(m.state.chart,'sankey');assert.strictEqual(m.state.chartSource,'user');
assert.strictEqual(m.setOwnerName('主人'),'主人');assert.strictEqual(m.setOwnerName('  '),null);
assert.strictEqual(m.personalCentre().storage,'4M');
assert.strictEqual(m.setPersonalTier('advanced').storage,'10G');
assert.strictEqual(m.setPersonalTier('junk'),null);
const ds=m.addDataSource('USDT','stablecoin','secretkey9999');
assert.strictEqual(ds.viewOnly,true);assert.strictEqual(ds.trading,false);
assert.strictEqual(ds.sentToBus,false);assert.strictEqual(ds.layer,'user');
assert.ok(!JSON.stringify(m.state).includes('secretkey9999'));
assert.strictEqual(m.addDataSource('USDT','crypto'),null);
assert.strictEqual(m.addDataSource('','crypto'),null);
assert.strictEqual(m.removeDataSource('USDT'),true);assert.strictEqual(m.removeDataSource('USDT'),false);
assert.strictEqual(m.erpPanel('office').internalOnly,true);
assert.strictEqual(m.erpPanel('public'),null);

assert.deepStrictEqual(m.MEDIA_KINDS,['music','video','map','voice']);
assert.strictEqual(m.selectMedia('map').previewOnly,true);
assert.strictEqual(m.selectMedia('junk'),null);
assert.strictEqual(m.toggleMediaPlay().playing,true);
assert.strictEqual(m.toggleMediaPlay().playing,false);
const r1=m.addReminder('unlock check','2026-12-27');assert.ok(r1.id>=1);
assert.strictEqual(m.addReminder('  '),null);
assert.ok(m.dueReminders('2026-12-27').some(x=>x.id===r1.id));
assert.strictEqual(m.markReminderRead(r1.id),true);
assert.ok(!m.dueReminders('2026-12-27').some(x=>x.id===r1.id));
assert.ok(m.matrixDailyReminder('2026-12-27'));
assert.strictEqual(m.matrixDailyReminder('2026-12-27'),null);
assert.ok(m.matrixDailyReminder('2026-12-28'));
const gs=m.setGeneral({lang:'zh',mode:'meeting',owner:'主人',skin:{glass:70}});
assert.strictEqual(gs.lang,'zh');assert.strictEqual(gs.skin.glass,70);assert.strictEqual(gs.entry,'general-settings');
m.setGeneral({lang:'en'});
const mk=m.marketPanel();assert.strictEqual(mk.open,false);assert.strictEqual(mk.commissionPct,10);
assert.strictEqual(mk.freezeDays,7);assert.strictEqual(mk.distinctFromStore,true);

assert.strictEqual(m.postGroup('office','deeprhys','hello').helmsmanVisible,true);
assert.strictEqual(m.postGroup('dev','liudi','build').from,'liudi');
assert.strictEqual(m.postGroup('office','outsider','x'),null);
assert.strictEqual(m.postGroup('junk','deeprhys','x'),null);
assert.strictEqual(m.postGroup('office','deeprhys','  '),null);
assert.strictEqual(m.groupMessages('office').length,1);
assert.strictEqual(m.groupMessages('dev').length,1);
assert.strictEqual(m.assignRole('liudi','operations-lead','dev').role,'operations-lead');
assert.strictEqual(m.assignRole('ghost','x'),null);
assert.strictEqual(m.rememberFor('deeprhys','direction note'),true);
assert.deepStrictEqual(m.memoryOf('liudi'),[]);
assert.strictEqual(m.memoriesSeparate(),true);
assert.strictEqual(m.setChartPref(m.CHART_TYPES[0],'mother').remembered,'server-preview');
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
assert.strictEqual(m.commandPalette('').length,9);
assert.deepStrictEqual(m.commandPalette('zzzz'),[]);

assert.strictEqual(m.workbenchBoard().capacity,7);
assert.strictEqual(m.workbenchBoard().emptySlots,7);
const t1=m.addTask('membership dev','L');assert.strictEqual(t1.status,'active');
assert.strictEqual(m.addTask('  '),null);
assert.strictEqual(m.completeTask(t1.id,'').error,'artifact_required');
assert.strictEqual(m.workbenchBoard().active,1);
const done1=m.completeTask(t1.id,'membership-dev/REPORT.md');
assert.strictEqual(done1.status,'done');assert.strictEqual(done1.emptySlots,7);
assert.strictEqual(m.completeTask(t1.id,'x'),null);
for(let i=0;i<7;i++)assert.ok(m.addTask('line '+(i+1),'M').id);
assert.strictEqual(m.addTask('overflow').error,'board_full');
assert.strictEqual(m.workbenchBoard().needsRefill,false);
assert.strictEqual(m.runCommand('workbench').panel,'workBox');
assert.strictEqual(m.runCommand('store').panel,'membershipBox');
assert.strictEqual(m.runCommand('junk'),null);
assert.ok(m.commandPalette('workbench').includes('workbench'));

const ms=m.searchMeaning('八维','zh');
assert.strictEqual(ms.verdict,'过');assert.strictEqual(ms.hits[0].id,'bawei');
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
assert.ok(m.languageWeights().every(l=>l.entry&&l.weight>0));
assert.strictEqual(m.runCommand('meaning').panel,'meaningBox');
assert.ok(m.commandPalette('meaning').includes('meaning'));
assert.strictEqual(m.junshiLayers().length,4);
const ja13=m.junshiAssess('nation',[{value:1,source:'a'},{value:2,source:'b'},{value:3,source:'c'},{value:9}]);
assert.strictEqual(ja13.verdict,'过');assert.strictEqual(ja13.untaggedRejected,1);
assert.strictEqual(ja13.teamInternal,true);assert.strictEqual(ja13.public,false);
assert.strictEqual(m.junshiAssess('nation',[]).verdict,'不过');
assert.strictEqual(m.junshiAssess('nation',[{value:1,source:'a'}]).verdict,'待补');
assert.strictEqual(m.junshiAssess('junk',[]),null);
const guan13=m.guanshiAsk('八维','nation');
assert.strictEqual(guan13.verdict,'待补');assert.strictEqual(guan13.wiredToBus,false);
assert.strictEqual(m.guanshiAsk('  '),null);
assert.strictEqual(m.runCommand('junshi').panel,'junshiBox');
assert.ok(m.commandPalette('junshi').includes('junshi'));
console.log('node ok');
""", str(H/'app.js')], capture_output=True, text=True)
if node.returncode != 0:
    print(node.stdout); print(node.stderr)
ck('node_logic', node.returncode == 0 and 'node ok' in node.stdout)
for n, v in checks: print(n, 'PASS' if v else 'FAIL')
ok = sum(v for _, v in checks)
print(f"{ok}/{len(checks)}")
raise SystemExit(0 if ok == len(checks) else 1)
