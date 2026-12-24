/* Nexus Prime cockpit smart intents: music / video / map navigation.
   One input box, intent recognized in place: the brain answers with a glass
   card in the middle chat stream, no page jump, brain/stars untouched.
   Local prototype only: cards are example UI, formal version wires real
   music/video/map sources through the bus. price=null, nothing is sold. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.NexusIntentMedia = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  const INTENTS = {
    music: { icon: '🎵', name: '听歌', en: 'MUSIC', accent: '#f472b6',
      prompt: '想听什么歌？直接说歌名或歌手，比如「听周杰伦」',
      example: '听周杰伦的歌' },
    video: { icon: '🎬', name: '看视频', en: 'VIDEO', accent: '#38bdf8',
      prompt: '想看什么视频？直接说名字，比如「看星际穿越预告」',
      example: '看视频 星际穿越预告' },
    map: { icon: '🗺️', name: '地图导航', en: 'MAP · NAV', accent: '#34d399',
      prompt: '要去哪里？直接说目的地，比如「导航去机场」',
      example: '导航去机场' },
    chat: { icon: '🧠', name: '我的大脑', en: 'MY BRAIN', accent: '#2dd4bf',
      prompt: '直接打字就是问我。', example: '今天大脑有什么新发现？' }
  };

  const clean = s => String(s == null ? '' : s).trim()
    .replace(/[。！？!?，,；;：:]+$/g, '').replace(/\s+/g, ' ');

  /* Slot extraction: strip the intent verb shell, keep what the user wants. */
  function stripShell(text, shells) {
    let t = clean(text);
    for (const re of shells) t = clean(t.replace(re, ''));
    return t.replace(/^(一下|一首|一曲|个|的|吧|啊|呀)+/, '').replace(/(吧|啊|呀|一下)$/, '').trim();
  }

  const RULES = [
    { kind: 'map', score: 3,
      test: /(导航|路线|怎么走|怎么去|带我去|送我去|去.{1,20}(怎么|路线)|附近|周边|地图)/,
      shells: [/^(我想|我要|请|帮我|麻烦)?\s*(导航去|导航到|导航|带我去|送我去|去|到)\s*/,
               /^(我想|我要|请|帮我)?\s*(看看|看|打开)?\s*(地图|附近|周边)\s*(的|有)?\s*/,
               /\s*(怎么走|怎么去|的路线|路线|导航)$/] },
    { kind: 'video', score: 3,
      test: /(视频|电影|电视剧|剧集|预告|直播|纪录片|动画片|看片|播放.*(视频|电影|剧))/,
      shells: [/^(我想|我要|请|帮我)?\s*(看|播放|打开|放)\s*(一下)?\s*(视频|电影|电视剧|剧集|直播|纪录片)?\s*[:：]?\s*/,
               /\s*(的)?(视频|电影|预告片?|直播)$/] },
    { kind: 'music', score: 3,
      test: /(听歌|听音乐|放歌|播放|歌曲|音乐|歌单|专辑|单曲|听.{0,12}的歌|来一首|点歌)/,
      shells: [/^(我想|我要|请|帮我)?\s*(听|播放|放|来)\s*(一下|一首|一曲)?\s*(歌|音乐|歌曲|歌单)?\s*[:：]?\s*/,
               /\s*(的)?(歌|歌曲|音乐|专辑)$/] },
    { kind: 'music', score: 2, test: /^(听|放)\s*\S+/,
      shells: [/^(听|放)\s*/] },
    { kind: 'video', score: 2, test: /^看\s*\S+/,
      shells: [/^看\s*(一下)?\s*/] }
  ];

  const CONTROLS = [
    { re: /^(暂停|停一下|停)(音乐|歌|视频|播放)?$/, action: 'pause' },
    { re: /^(继续|接着)(播放|听|看)?$/, action: 'resume' },
    { re: /^(下一首|切歌|换一首)$/, action: 'next' },
    { re: /^(上一首)$/, action: 'prev' },
    { re: /^(放大|缩小)(地图)?$/, action: 'zoom' },
    { re: /^(开始导航|出发)$/, action: 'start-nav' }
  ];

  function parseIntent(raw) {
    const text = clean(raw);
    if (!text) return { kind: 'chat', query: '', confidence: 0, empty: true };
    for (const c of CONTROLS) {
      if (c.re.test(text)) return { kind: 'control', action: c.action, query: text, confidence: 1 };
    }
    let best = null;
    for (const rule of RULES) {
      const m = text.match(rule.test);
      if (!m) continue;
      /* earlier explicit verb wins ties: score, then match position */
      const cand = { kind: rule.kind, score: rule.score, at: m.index, shells: rule.shells };
      if (!best || cand.score > best.score || (cand.score === best.score && cand.at < best.at)) best = cand;
    }
    if (!best) return { kind: 'chat', query: text, confidence: 0.5 };
    let query = stripShell(text, best.shells);
    /* a leftover shell word means no slot was given: ask, do not invent */
    if (['歌', '音乐', '视频', '电影', '地图', '导航', '附近', ''].includes(query)) query = '';
    return { kind: best.kind, query, confidence: best.score >= 3 ? 0.95 : 0.75,
             needsSlot: query === '' };
  }

  const esc = s => String(s).replace(/[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function cardHTML(intent, opts) {
    opts = opts || {};
    const meta = INTENTS[intent.kind] || INTENTS.chat;
    const q = esc(intent.query || '');
    const head = `<div class="intentHead"><span class="intentIco">${meta.icon}</span>` +
      `<b>${meta.name}</b><span class="intentEn">${meta.en}</span>` +
      `<span class="intentTag">意图识别 · 示例</span></div>`;
    if (intent.needsSlot || !intent.query) {
      return `<div class="intentCard" data-intent="${intent.kind}" data-needs-slot="true" style="--acc:${meta.accent}">` +
        head + `<p class="intentAsk">${esc(meta.prompt)}</p></div>`;
    }
    if (intent.kind === 'music') {
      const bars = Array.from({ length: 24 }, (_, i) =>
        `<i style="--h:${18 + ((i * 37) % 62)}%;--d:${(i % 7) * 0.11}s"></i>`).join('');
      return `<div class="intentCard" data-intent="music" style="--acc:${meta.accent}">` + head +
        `<div class="intentTitle">${q}</div><div class="intentSub">为你找歌 · 正式版接音乐源播放</div>` +
        `<div class="wave" aria-hidden="true">${bars}</div>` +
        `<div class="intentBtns"><button data-act="prev" aria-label="上一首">⏮</button>` +
        `<button data-act="toggle" class="intentPlay" aria-label="播放或暂停">▶</button>` +
        `<button data-act="next" aria-label="下一首">⏭</button>` +
        `<span class="intentState" role="status">待播放（示例）</span></div></div>`;
    }
    if (intent.kind === 'video') {
      return `<div class="intentCard" data-intent="video" style="--acc:${meta.accent}">` + head +
        `<div class="videoBox"><span class="videoPlay" aria-hidden="true">▶</span>` +
        `<span class="videoTitle">${q}</span><span class="videoDur">示例画面</span></div>` +
        `<div class="intentBtns"><button data-act="toggle" class="intentPlay" aria-label="播放或暂停">▶ 播放</button>` +
        `<button data-act="full" aria-label="全屏">⛶ 全屏</button>` +
        `<span class="intentState" role="status">待播放（示例）</span></div>` +
        `<div class="intentSub">正式版接视频源，在驾驶舱中间看，不跳走</div></div>`;
    }
    if (intent.kind === 'map') {
      const from = esc(opts.from || '当前位置');
      return `<div class="intentCard" data-intent="map" style="--acc:${meta.accent}">` + head +
        `<div class="mapBox" aria-label="示例路线图"><svg viewBox="0 0 320 150" preserveAspectRatio="none" aria-hidden="true">` +
        `<defs><pattern id="mapGrid" width="32" height="25" patternUnits="userSpaceOnUse">` +
        `<path d="M32 0H0V25" fill="none" stroke="rgba(125,211,252,.22)"/></pattern></defs>` +
        `<rect width="320" height="150" fill="url(#mapGrid)"/>` +
        `<path class="routeLine" d="M28 122 C 90 122, 96 62, 168 62 S 262 44, 292 30" fill="none"/>` +
        `<circle cx="28" cy="122" r="6" class="pinFrom"/><circle cx="292" cy="30" r="7" class="pinTo"/></svg>` +
        `<span class="mapFrom">📍 ${from}</span><span class="mapTo">🏁 ${q}</span></div>` +
        `<div class="intentBtns"><button data-act="start-nav" class="intentPlay">🧭 开始导航</button>` +
        `<button data-act="zoom" aria-label="放大地图">＋ 放大</button>` +
        `<span class="intentState" role="status">示例路线 · 正式版接地图源算真实路线</span></div></div>`;
    }
    return '';
  }

  function cssText() {
    return [
      '#intentDock{display:flex;gap:7px;padding:0 14px 8px;overflow-x:auto;scrollbar-width:none}',
      '#intentDock::-webkit-scrollbar{display:none}',
      '.intentChip{flex:0 0 auto;padding:7px 13px;border-radius:999px;border:1px solid var(--glass-edge,rgba(255,255,255,.35));background:var(--glass,rgba(255,255,255,.06));color:#eaf7ff;font:inherit;font-size:13px;cursor:pointer;backdrop-filter:var(--glass-blur,blur(14px));-webkit-backdrop-filter:var(--glass-blur,blur(14px));box-shadow:var(--glass-shadow,0 8px 24px rgba(0,0,0,.25))}',
      '.intentChip:active,.intentChip:focus-visible{outline:2px solid var(--acc,#2dd4bf);outline-offset:1px}',
      '.intentCard{align-self:stretch;max-width:100%;padding:12px 14px;border-radius:18px;border:1px solid var(--glass-edge,rgba(255,255,255,.35));border-left:3px solid var(--acc,#2dd4bf);background:var(--glass,rgba(255,255,255,.06));color:#f0f9ff;backdrop-filter:var(--glass-blur,blur(14px));-webkit-backdrop-filter:var(--glass-blur,blur(14px));box-shadow:var(--glass-shadow,0 8px 24px rgba(0,0,0,.25));animation:intentPop .42s cubic-bezier(.22,1.5,.36,1)}',
      '@keyframes intentPop{0%{opacity:0;transform:translateY(10px) scale(.98)}100%{opacity:1;transform:none}}',
      '.intentHead{display:flex;align-items:center;gap:7px;font-size:14px}',
      '.intentIco{font-size:19px;filter:drop-shadow(0 0 8px var(--acc))}',
      '.intentEn{font-size:9.5px;letter-spacing:.14em;color:#8fd3f7}',
      '.intentTag{margin-left:auto;font-size:10px;padding:2px 8px;border-radius:999px;border:1px solid var(--acc);color:#eaf7ff;white-space:nowrap}',
      '.intentTitle{margin-top:8px;font-size:19px;font-weight:800;color:#fff;word-break:break-word}',
      '.intentSub{margin-top:4px;font-size:12px;color:#a5d8f5}',
      '.intentAsk{margin:8px 0 2px;font-size:14.5px;line-height:1.5}',
      '.wave{display:flex;align-items:flex-end;gap:3px;height:34px;margin-top:8px}',
      '.wave i{flex:1;height:var(--h);border-radius:3px;background:linear-gradient(180deg,#fff,var(--acc));opacity:.85}',
      '.intentCard.playing .wave i{animation:waveBeat .9s ease-in-out infinite alternate;animation-delay:var(--d)}',
      '@keyframes waveBeat{from{transform:scaleY(.45)}to{transform:scaleY(1)}}',
      '.intentBtns{display:flex;align-items:center;gap:8px;margin-top:11px;flex-wrap:wrap}',
      '.intentBtns button{padding:8px 14px;border-radius:999px;border:1px solid var(--glass-edge,rgba(255,255,255,.35));background:var(--glass,rgba(255,255,255,.08));color:#fff;font:inherit;font-size:14px;cursor:pointer}',
      '.intentBtns .intentPlay{background:linear-gradient(120deg,rgba(37,99,235,.55),rgba(14,165,233,.45));font-weight:700}',
      '.intentState{font-size:11.5px;color:#a5d8f5}',
      '.videoBox{position:relative;margin-top:10px;height:128px;border-radius:14px;overflow:hidden;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 30% 25%,rgba(56,189,248,.5),transparent 55%),radial-gradient(circle at 75% 80%,rgba(124,108,240,.55),transparent 55%),linear-gradient(135deg,#0b1e3a,#101a3d);border:1px solid rgba(125,211,252,.4)}',
      '.videoPlay{width:54px;height:54px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:21px;color:#fff;background:rgba(255,255,255,.16);border:1.5px solid rgba(255,255,255,.7);box-shadow:0 0 26px rgba(56,189,248,.65)}',
      '.intentCard.playing .videoPlay{opacity:.25}',
      '.videoTitle{position:absolute;left:12px;bottom:9px;right:84px;font-weight:700;color:#fff;text-shadow:0 1px 8px #000;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.videoDur{position:absolute;right:12px;bottom:9px;font-size:11px;color:#bae6fd}',
      '.mapBox{position:relative;margin-top:10px;height:118px;border-radius:14px;overflow:hidden;border:1px solid rgba(52,211,153,.45);background:linear-gradient(150deg,#071a2e,#0a2436 60%,#0d2b2a)}',
      '.mapBox svg{position:absolute;inset:0;width:100%;height:100%}',
      '.routeLine{stroke:#34d399;stroke-width:4;stroke-linecap:round;stroke-dasharray:9 7;filter:drop-shadow(0 0 7px rgba(52,211,153,.9))}',
      '.pinFrom{fill:#38bdf8;stroke:#fff;stroke-width:2}.pinTo{fill:#f472b6;stroke:#fff;stroke-width:2}',
      '.mapFrom,.mapTo{position:absolute;font-size:12px;font-weight:700;color:#fff;text-shadow:0 1px 8px #000;max-width:46%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.mapFrom{left:10px;bottom:8px}.mapTo{right:38px;top:8px;text-align:right}',
      'html[data-intent-open="1"] #chat{margin-top:118px}',
      '@media(min-width:768px) and (orientation:landscape){html[data-intent-open="1"] #chat{margin-top:150px}}',
      '#chat{transition:margin-top .45s cubic-bezier(.22,.9,.28,1)}',
      '@media(prefers-reduced-motion:reduce){.intentCard,.intentCard.playing .wave i{animation:none}#chat{transition:none}}'
    ].join('\n');
  }

  /* Browser binding: dock chips above composer + send/Enter intent routing.
     Chat fallback stays with my-brain; smart intents answer as cards in the
     same middle stream. Never hides brain/stars/chat/input. */
  function bindIntentMedia(doc, opts) {
    doc = doc || (typeof document !== 'undefined' ? document : null);
    if (!doc) return null;
    opts = opts || {};
    const chat = doc.getElementById('chat');
    const input = doc.getElementById('input');
    const send = doc.getElementById('send');
    const composer = doc.getElementById('composer');
    if (!chat || !input || !send || !composer) return null;
    if (doc.getElementById('intentDock')) return null;

    const style = doc.createElement('style');
    style.id = 'intentMediaCss';
    style.textContent = cssText();
    doc.head.appendChild(style);

    const dock = doc.createElement('div');
    dock.id = 'intentDock';
    dock.setAttribute('aria-label', '智能功能：听歌看视频地图导航，也可以直接打字说');
    dock.innerHTML = ['music', 'video', 'map'].map(k => {
      const m = INTENTS[k];
      return `<button class="intentChip" data-intent-chip="${k}" style="--acc:${m.accent}" ` +
        `aria-label="${m.name}，点一下或直接打字说">${m.icon} ${m.name}</button>`;
    }).join('') + '<button class="intentChip" data-intent-chip="chat" style="--acc:#2dd4bf">🧠 问大脑</button>';
    composer.parentNode.insertBefore(dock, composer);

    const scrollChat = () => { chat.scrollTop = chat.scrollHeight; };
    const addMe = text => {
      const d = doc.createElement('div');
      d.className = 'msg me'; d.textContent = text; chat.appendChild(d); scrollChat();
    };
    const addBrain = text => {
      const d = doc.createElement('div');
      d.className = 'msg brain';
      d.innerHTML = '<span class="who">🧠我的大脑</span>';
      d.appendChild(doc.createTextNode(text));
      chat.appendChild(d); scrollChat();
    };
    const addCard = intent => {
      const wrap = doc.createElement('div');
      wrap.innerHTML = cardHTML(intent, { from: opts.from });
      const card = wrap.firstElementChild;
      chat.appendChild(card); doc.documentElement.dataset.intentOpen = '1'; scrollChat();
      card.querySelectorAll('[data-act]').forEach(btn => {
        btn.onclick = () => {
          const state = card.querySelector('.intentState');
          const act = btn.dataset.act;
          if (act === 'toggle') {
            const playing = card.classList.toggle('playing');
            btn.textContent = card.dataset.intent === 'video'
              ? (playing ? '⏸ 暂停' : '▶ 播放') : (playing ? '⏸' : '▶');
            if (state) state.textContent = playing ? '播放中（示例）' : '已暂停（示例）';
          } else if (act === 'next' || act === 'prev') {
            if (state) state.textContent = (act === 'next' ? '下一首' : '上一首') + '（示例）';
          } else if (act === 'start-nav') {
            card.classList.add('playing');
            if (state) state.textContent = '导航中（示例路线）· 正式版接地图源';
            btn.textContent = '🧭 导航中';
          } else if (act === 'zoom') {
            if (state) state.textContent = '地图放大（示例）';
          } else if (act === 'full') {
            if (state) state.textContent = '全屏（示例）· 正式版接视频源';
          }
        };
      });
      return card;
    };

    function submit(raw) {
      const text = clean(raw);
      if (!text) return null;
      const intent = parseIntent(text);
      addMe(text);
      if (intent.kind === 'control') {
        const last = chat.querySelector('.intentCard:last-of-type');
        if (last) {
          const state = last.querySelector('.intentState');
          if (intent.action === 'pause') { last.classList.remove('playing'); if (state) state.textContent = '已暂停（示例）'; }
          if (intent.action === 'resume') { last.classList.add('playing'); if (state) state.textContent = '播放中（示例）'; }
          if (state && !['pause', 'resume'].includes(intent.action)) state.textContent = '收到（示例）';
          scrollChat();
        } else addBrain('现在没有正在播放或导航的，先说「听歌」「看视频」或「导航去…」就行。');
        return intent;
      }
      if (intent.kind === 'chat') {
        addBrain('收到，兄弟。这句我按问大脑处理（原型示例回复，正式版接你的大脑真实回答）。' +
          '想听歌、看视频、导航也可以直接说。');
        return intent;
      }
      addCard(intent);
      return intent;
    }

    dock.querySelectorAll('[data-intent-chip]').forEach(chip => {
      chip.onclick = () => {
        const k = chip.dataset.intentChip;
        if (k === 'chat') { input.placeholder = 'Say or type what you want...'; input.focus(); return; }
        input.value = INTENTS[k].example.replace(/周杰伦的歌|星际穿越预告|机场/, '').trim() + ' ';
        input.placeholder = INTENTS[k].prompt;
        input.focus();
      };
    });
    const go = () => { const v = input.value; if (!clean(v)) return; input.value = ''; submit(v); };
    send.addEventListener('click', go);
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
    doc.documentElement.dataset.intentMedia = 'music,video,map';
    return { submit, parseIntent, dock };
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => bindIntentMedia(document));
    } else bindIntentMedia(document);
  }

  return { INTENTS, parseIntent, cardHTML, cssText, bindIntentMedia };
});
