/* Nexus Prime cockpit unified intent router.
   One input box: typing talks to my own brain by default; a clear smart
   intent (music / video / map / shop / market / a function category)
   routes in place, no page jump, brain/stars/elements untouched.
   Pure logic only: this module never binds send/Enter itself, so it can
   sit beside intent_media.js / smart_voice.js without double-handling.
   Local prototype logic; formal version wires real sources and account
   state through the bus. price stays null, nothing is sold here. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.NexusIntent = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  /* kind -> public face. Shop sells membership only; market is the
     virtual-world shopping / open-shop / advertising place. They are
     different venues and must never merge. Matrix social stays a grey
     locked placeholder for everyone, admin included. */
  const INTENTS = {
    chat:     { icon: '🧠', name: '我的大脑', en: 'MY BRAIN', target: 'my-brain',
                prompt: '直接打字就是问我。', example: '今天大脑有什么新发现？' },
    music:    { icon: '🎵', name: '听歌', en: 'MUSIC', target: 'card',
                prompt: '想听什么歌？直接说歌名或歌手，比如「听周杰伦」', example: '听周杰伦的歌' },
    video:    { icon: '🎬', name: '看视频', en: 'VIDEO', target: 'card',
                prompt: '想看什么视频？直接说名字，比如「看星际穿越预告」', example: '看视频 星际穿越预告' },
    map:      { icon: '🗺️', name: '地图导航', en: 'MAP · NAV', target: 'card',
                prompt: '要去哪里？直接说目的地，比如「导航去机场」', example: '导航去机场' },
    shop:     { icon: '🛒', name: '商店', en: 'SHOP', target: 'category', category: 'extensions', venue: 'shop',
                prompt: '商店是买会员套餐的地方。', example: '打开商店看会员' },
    market:   { icon: '🏪', name: '市场', en: 'MARKET', target: 'category', category: 'extensions', venue: 'market',
                prompt: '市场是购物、开店、打广告的地方。', example: '去市场逛逛' },
    memory:   { icon: '💾', name: '记忆', en: 'MEMORY', target: 'category', category: 'bookmarks',
                prompt: '想找哪段记忆？直接说关键词。', example: '看看我的记忆' },
    projects: { icon: '📁', name: '项目', en: 'PROJECTS', target: 'category', category: 'browse',
                prompt: '想看哪个项目？', example: '打开项目' },
    team:     { icon: '🤝', name: '团队', en: 'TEAM', target: 'category', category: 'account',
                prompt: '团队在账号大类里。', example: '看看团队' },
    status:   { icon: '📡', name: '状态', en: 'STATUS', target: 'category', category: 'tools',
                prompt: '状态在数据工具大类里。', example: '看看状态' },
    settings: { icon: '🎨', name: '显示设置', en: 'DISPLAY', target: 'category', category: 'settings',
                prompt: '显示就是设置：模板、背景、光感都在里面。', example: '打开显示设置' },
    voice:    { icon: '🎙️', name: '智能语音', en: 'VOICE', target: 'voice',
                prompt: '点麦克风说话，我听得懂。', example: '用语音说' },
    matrix:   { icon: '🔒', name: '矩阵社交', en: 'MATRIX', target: 'locked', locked: true,
                prompt: '矩阵社交暂未开放。', example: '矩阵社交' },
    control:  { icon: '⏯️', name: '播放控制', en: 'CONTROL', target: 'control',
                prompt: '暂停、继续、下一首都可以直接说。', example: '暂停' }
  };

  const clean = s => String(s == null ? '' : s).trim()
    .replace(/[。！？!?，,；;：:]+$/g, '').replace(/\s+/g, ' ');

  function stripShell(text, shells) {
    let t = clean(text);
    for (const re of shells) t = clean(t.replace(re, ''));
    return t.replace(/^(一下|一首|一曲|个|的|吧|啊|呀)+/, '')
            .replace(/(吧|啊|呀|一下)$/, '').trim();
  }

  /* Explicit-open rules score 3, bare verb shells score 2. A tie at the
     top between different kinds is ambiguity: ask, never guess. */
  const RULES = [
    { kind: 'matrix', score: 3, test: /(矩阵社交|多AI开会|AI伙伴群聊)/, shells: [] },
    { kind: 'map', score: 3,
      test: /(导航|路线|怎么走|怎么去|带我去|送我去|附近|周边|地图)/,
      shells: [/^(我想|我要|请|帮我|麻烦)?\s*(导航去|导航到|导航|带我去|送我去|去|到)\s*/,
               /^(我想|我要|请|帮我)?\s*(看看|看|打开)?\s*(地图|附近|周边)\s*(的|有)?\s*/,
               /\s*(怎么走|怎么去|的路线|路线|导航)$/] },
    { kind: 'video', score: 3,
      test: /(视频|电影|电视剧|剧集|预告|直播|纪录片|动画片|看片)/,
      shells: [/^(我想|我要|请|帮我)?\s*(看|播放|打开|放)\s*(一下)?\s*(视频|电影|电视剧|剧集|直播|纪录片)?\s*[:：]?\s*/,
               /\s*(的)?(视频|电影|预告片?|直播)$/] },
    { kind: 'music', score: 3,
      test: /(听歌|听音乐|放歌|歌曲|音乐|歌单|专辑|单曲|听.{0,12}的歌|来一首|点歌|播放.{0,12}(歌|音乐))/,
      shells: [/^(我想|我要|请|帮我)?\s*(听|播放|放|来)\s*(一下|一首|一曲)?\s*(歌|音乐|歌曲|歌单)?\s*[:：]?\s*/,
               /\s*(的)?(歌|歌曲|音乐|专辑)$/] },
    { kind: 'shop', score: 3,
      test: /(商店|买会员|会员套餐|升级会员|开通会员|续费会员|购买会员)/,
      shells: [/^(我想|我要|请|帮我)?\s*(打开|去|看看|看)?\s*(商店|会员套餐)\s*/,
               /\s*(的)?(商店|会员套餐)$/] },
    { kind: 'market', score: 3,
      test: /(市场|开店|打广告|逛街购物|虚拟世界购物)/,
      shells: [/^(我想|我要|请|帮我)?\s*(打开|去|看看|看|逛逛|逛)?\s*(市场)\s*/,
               /\s*(的)?市场$/] },
    { kind: 'settings', score: 3,
      test: /(显示设置|打开设置|换背景|背景图片|换主题|光感|全息浓度|大脑旋转|顶栏设置)/,
      shells: [/^(我想|我要|请|帮我)?\s*(打开|去|看看|看)?\s*(显示设置|设置)\s*/] },
    { kind: 'memory', score: 3, test: /(我的记忆|看看记忆|打开记忆|找记忆|搜记忆)/,
      shells: [/^(我想|我要|请|帮我)?\s*(看看|看|打开|找|搜)?\s*(我的)?记忆\s*(里|中)?\s*(的)?\s*/] },
    { kind: 'projects', score: 3, test: /(打开项目|看看项目|我的项目|项目列表)/,
      shells: [/^(我想|我要|请|帮我)?\s*(打开|看看|看)?\s*(我的)?项目\s*/] },
    { kind: 'team', score: 3, test: /(看看团队|打开团队|团队成员)/, shells: [] },
    { kind: 'status', score: 3, test: /(看看状态|系统状态|运行状态)/, shells: [] },
    { kind: 'voice', score: 3, test: /(智能语音|语音输入|用语音|语音说|说话输入)/, shells: [] },
    { kind: 'music', score: 2, test: /^(听|放)\s*\S+/, shells: [/^(听|放)\s*/] },
    { kind: 'video', score: 2, test: /^看\s*\S+/, shells: [/^看\s*(一下)?\s*/] }
  ];

  const CONTROLS = [
    { re: /^(暂停|停一下|停)(音乐|歌|视频|播放)?$/, action: 'pause' },
    { re: /^(继续|接着)(播放|听|看)?$/, action: 'resume' },
    { re: /^(下一首|切歌|换一首)$/, action: 'next' },
    { re: /^(上一首)$/, action: 'prev' },
    { re: /^(放大|缩小)(地图)?$/, action: 'zoom' },
    { re: /^(开始导航|出发)$/, action: 'start-nav' }
  ];

  /* "不要听歌了" is a refusal, not a music request. "别放歌" pauses. */
  const NEGATION = /^(不要|不想|别|不用|先不|取消)/;

  const SHELL_ONLY = ['歌', '音乐', '视频', '电影', '地图', '导航', '附近',
    '商店', '市场', '记忆', '项目', '设置', ''];

  function parseIntent(raw) {
    const text = clean(raw);
    if (!text) return { kind: 'chat', query: '', confidence: 0, empty: true };
    for (const c of CONTROLS) {
      if (c.re.test(text)) {
        return { kind: 'control', action: c.action, query: text, confidence: 1 };
      }
    }
    if (/^别(放|播|听)/.test(text)) {
      return { kind: 'control', action: 'pause', query: text, confidence: 0.9 };
    }
    if (NEGATION.test(text)) {
      return { kind: 'chat', query: text, confidence: 0.6, negated: true };
    }
    const hits = [];
    for (const rule of RULES) {
      const m = text.match(rule.test);
      if (m) hits.push({ kind: rule.kind, score: rule.score, at: m.index, shells: rule.shells });
    }
    if (!hits.length) return { kind: 'chat', query: text, confidence: 0.5 };
    hits.sort((a, b) => b.score - a.score || a.at - b.at);
    const best = hits[0];
    const tied = [...new Set(hits.filter(h => h.score === best.score).map(h => h.kind))];
    if (tied.length > 1 && /(还是|或者|或)/.test(text)) {
      return { kind: 'chat', query: text, confidence: 0.4,
               needsClarify: true, candidates: tied };
    }
    let query = stripShell(text, best.shells);
    if (SHELL_ONLY.includes(query)) query = '';
    const meta = INTENTS[best.kind];
    return {
      kind: best.kind, query,
      confidence: best.score >= 3 ? 0.95 : 0.75,
      needsSlot: ['music', 'video', 'map'].includes(best.kind) && query === '',
      locked: !!meta.locked, venue: meta.venue || null,
      category: meta.category || null
    };
  }

  /* Where the host should send a parsed intent. Locked and ambiguous
     intents never open anything; a missing slot asks, never invents. */
  function route(intent) {
    if (!intent || intent.empty) return { action: 'none' };
    if (intent.needsClarify) {
      return { action: 'clarify', candidates: intent.candidates || [] };
    }
    const meta = INTENTS[intent.kind] || INTENTS.chat;
    if (meta.locked) return { action: 'locked', kind: intent.kind };
    if (intent.needsSlot) return { action: 'ask-slot', kind: intent.kind, prompt: meta.prompt };
    if (intent.kind === 'control') return { action: 'control', controlAction: intent.action };
    if (meta.target === 'card') return { action: 'card', kind: intent.kind, query: intent.query };
    if (meta.target === 'category') {
      return { action: 'open-category', kind: intent.kind,
               category: meta.category, venue: meta.venue || null, query: intent.query };
    }
    if (meta.target === 'voice') return { action: 'voice', kind: intent.kind };
    return { action: 'chat', target: 'my-brain', query: intent.query };
  }

  const esc = s => String(s).replace(/[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* Suggestion chips for above the composer: smart functions first,
     my-brain always present and first-class, never hidden. */
  function chipsHTML(kinds) {
    const list = kinds && kinds.length ? kinds
      : ['chat', 'music', 'video', 'map', 'voice', 'shop', 'market'];
    return list.filter(k => INTENTS[k]).map(k => {
      const m = INTENTS[k];
      const locked = m.locked ? ' data-locked="true" aria-disabled="true"' : '';
      return `<button class="intentChip" data-intent-chip="${k}"${locked}` +
        ` aria-label="${esc(m.name)}，点一下或直接打字说">${m.icon} ${esc(m.name)}</button>`;
    }).join('');
  }

  function cssText() {
    return [
      '#intentDock{display:flex;gap:7px;padding:0 14px 8px;overflow-x:auto;scrollbar-width:none}',
      '#intentDock::-webkit-scrollbar{display:none}',
      '.intentChip{flex:0 0 auto;padding:7px 13px;border-radius:999px;border:1px solid var(--glass-edge,rgba(255,255,255,.35));background:var(--glass,rgba(255,255,255,.06));color:#eaf7ff;font:inherit;font-size:13px;cursor:pointer;backdrop-filter:var(--glass-blur,blur(14px));-webkit-backdrop-filter:var(--glass-blur,blur(14px))}',
      '.intentChip[data-locked="true"]{opacity:.45;cursor:not-allowed}',
      '.intentChip:active,.intentChip:focus-visible{outline:2px solid #2dd4bf;outline-offset:1px}',
      '@media(prefers-reduced-motion:reduce){.intentChip{transition:none}}'
    ].join('\n');
  }

  return { INTENTS, parseIntent, route, chipsHTML, cssText };
});
