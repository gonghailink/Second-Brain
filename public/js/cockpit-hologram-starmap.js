// Cockpit hologram starmap touch face (掌舵人 2026-12-23 全息触摸令,
// CMD073 裁定融进奢侈驾驶舱: 悬浮全息星图主视觉 / 触摸拖动缩放节点 /
// 触摸涟漪传光 / 动效可关防晕). Local prototype: the five-skeleton
// constellation （大脑/总线/面板/会员/器官） floats as a cyan hologram
// over deep space; drag pans, pinch/wheel zooms around the touch
// point, a tap drops a ripple and lights the nearest node, light
// then travels hop by hop along the links. Motion off (toggle or
// prefers-reduced-motion) kills ripple/travel animation — the map
// still pans/zooms and lights instantly, no fake motion. Pure
// geometry/wave logic is exported for tests; canvas mount only
// renders it. No data leaves the page, no secret, price untouched.
(function (global) {
  'use strict';

  function holoVar(name){try{return getComputedStyle(document.documentElement).getPropertyValue(name).trim();}catch(e){return "";}}
  function rgba(rgb, a) { return "rgba(" + rgb.join(",") + "," + a + ")"; }
  function holoHex(rgb) { return "#" + rgb.map(function (n) { return ("0" + n.toString(16)).slice(-2); }).join(""); }
  var MIN_SCALE = 0.5;
  var MAX_SCALE = 3;
  var RIPPLE_MS = 700;
  var RIPPLE_MAX_R = 90;
  var HOP_MS = 220;
  var LIT_MS = 1600;
  var HIT_R = 34;

  // Normalized world coords (0..1); brain center, bus the hub every
  // organ hangs off — the skeleton the user approved 2026-12-22.
  var NODES = [
    { id: 'brain', label: 'Brain', label_en: 'Brain', label_zh: '大脑', x: 0.66, y: 0.18 },
    { id: 'bus', label: 'Bus', label_en: 'Bus', label_zh: '总线', x: 0.5, y: 0.68 },
    { id: 'panel', label: 'Panel', label_en: 'Panel', label_zh: '面板', x: 0.2, y: 0.78 },
    { id: 'membership', label: 'Membership', label_en: 'Membership', label_zh: '会员', x: 0.8, y: 0.78 },
    { id: 'organ', label: 'Organs', label_en: 'Organs', label_zh: '器官', x: 0.82, y: 0.3 },
  ];
  var LABEL_EN = { brain: 'Brain', bus: 'Bus', panel: 'Panel', membership: 'Membership', organ: 'Organs' };
  function isZh() {
    try {
      if (typeof getLocale === 'function') return getLocale() === 'zh';
    } catch (e) { /* keep en */ }
    return typeof document !== 'undefined' && document.documentElement &&
      (document.documentElement.lang || 'en').slice(0, 2) === 'zh';
  }
  // Canvas label: English by default; Chinese only when the UI
  // locale is zh. A stale/tampered Chinese label never leaks
  // into the English canvas (known ids map, others use the id).
  function nodeLabel(n) {
    if (isZh()) return n.label_zh || n.label || n.id;
    if (typeof n.label_en === 'string' && n.label_en) return n.label_en;
    if (typeof n.label === 'string' && n.label && !/[\u4e00-\u9fff]/.test(n.label)) return n.label;
    return LABEL_EN[n.id] || n.id;
  }
  var LINKS = [
    ['brain', 'bus'],
    ['bus', 'panel'],
    ['bus', 'membership'],
    ['bus', 'organ'],
    ['brain', 'organ'],
  ];

  function finite(v) { return typeof v === 'number' && isFinite(v); }

  // Caller-supplied nodes: keep only well-formed, in-range, first of
  // each id. Anything else is dropped, never repaired into a guess.
  function sanitizeNodes(input) {
    if (!Array.isArray(input)) return [];
    var seen = {};
    var out = [];
    input.forEach(function (n) {
      if (!n || typeof n !== 'object') return;
      if (typeof n.id !== 'string' || !n.id || seen[n.id]) return;
      if (!finite(n.x) || !finite(n.y) || n.x < 0 || n.x > 1 || n.y < 0 || n.y > 1) return;
      seen[n.id] = 1;
      out.push({ id: n.id, label: typeof n.label === 'string' && n.label ? n.label : n.id, label_en: typeof n.label_en === 'string' ? n.label_en : '', label_zh: typeof n.label_zh === 'string' ? n.label_zh : '', x: n.x, y: n.y });
    });
    return out;
  }

  function initialState() { return { scale: 1, tx: 0, ty: 0 }; }

  function panBy(state, dx, dy) {
    if (!finite(dx) || !finite(dy)) return state;
    return { scale: state.scale, tx: state.tx + dx, ty: state.ty + dy };
  }

  function clampScale(s) { return Math.min(MAX_SCALE, Math.max(MIN_SCALE, s)); }

  function screenToWorld(state, sx, sy) {
    return { x: (sx - state.tx) / state.scale, y: (sy - state.ty) / state.scale };
  }
  function worldToScreen(state, wx, wy) {
    return { x: wx * state.scale + state.tx, y: wy * state.scale + state.ty };
  }

  // Zoom around a screen anchor: the world point under the fingers
  // stays under the fingers. Bad factor = no change, never NaN state.
  function zoomAt(state, sx, sy, factor) {
    if (!finite(sx) || !finite(sy) || !finite(factor) || factor <= 0) return state;
    var scale = clampScale(state.scale * factor);
    var w = screenToWorld(state, sx, sy);
    return { scale: scale, tx: sx - w.x * scale, ty: sy - w.y * scale };
  }

  function makeRipple(x, y, now, motion) {
    if (!motion || !finite(x) || !finite(y) || !finite(now)) return null;
    return { x: x, y: y, t0: now };
  }

  function rippleView(ripple, now) {
    if (!ripple || !finite(now)) return null;
    var age = now - ripple.t0;
    if (age < 0 || age > RIPPLE_MS) return null;
    var p = age / RIPPLE_MS;
    return { x: ripple.x, y: ripple.y, radius: RIPPLE_MAX_R * p, alpha: 1 - p };
  }

  // BFS light wave: tapped node lights at t0, each link hop adds
  // HOP_MS. Motion off lights the whole reachable map at once.
  // Unknown start = empty wave, never a guessed node.
  function lightWave(startId, nodes, links, t0, motion) {
    var clean = sanitizeNodes(nodes);
    var known = {};
    clean.forEach(function (n) { known[n.id] = 1; });
    if (!known[startId] || !finite(t0)) return {};
    var adj = {};
    (Array.isArray(links) ? links : []).forEach(function (l) {
      if (!Array.isArray(l) || !known[l[0]] || !known[l[1]]) return;
      (adj[l[0]] = adj[l[0]] || []).push(l[1]);
      (adj[l[1]] = adj[l[1]] || []).push(l[0]);
    });
    var wave = {};
    wave[startId] = t0;
    var frontier = [startId];
    var hop = 0;
    while (frontier.length) {
      hop += 1;
      var next = [];
      frontier.forEach(function (id) {
        (adj[id] || []).forEach(function (nb) {
          if (wave[nb] === undefined) {
            wave[nb] = motion ? t0 + hop * HOP_MS : t0;
            next.push(nb);
          }
        });
      });
      frontier = next;
    }
    return wave;
  }

  function litIntensity(wave, id, now) {
    if (!wave || wave[id] === undefined || !finite(now)) return 0;
    var age = now - wave[id];
    if (age < 0 || age > LIT_MS) return 0;
    return 1 - age / LIT_MS;
  }

  function hitNode(nodes, state, width, height, sx, sy) {
    var clean = sanitizeNodes(nodes);
    var best = null;
    var bestD = HIT_R;
    clean.forEach(function (n) {
      var p = worldToScreen(state, n.x * width, n.y * height);
      var d = Math.hypot(p.x - sx, p.y - sy);
      if (d <= bestD) { bestD = d; best = n.id; }
    });
    return best;
  }

  // ── Canvas mount ──────────────────────────────────────────────────
  function mount(el, opts) {
    if (!el || typeof document === 'undefined') return null;
    opts = opts || {};
    var nodes = sanitizeNodes(opts.nodes) .length ? sanitizeNodes(opts.nodes) : NODES;
    var links = Array.isArray(opts.links) ? opts.links : LINKS;
    var reduce = typeof window !== 'undefined' && window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var motion = opts.motion !== undefined ? !!opts.motion : !reduce;
    var state = initialState();
    var ripples = [];
    var wave = {};
    var raf = 0;

    el.innerHTML = '';
    var wrap = document.createElement('div');
    wrap.className = 'cockpit-hologram-starmap';
    // Fill the host face, never a floating dark card: the touch
    // layer blends into the hologram (transparent canvas, glass
    // toggle pill inside), so no abrupt rectangle at top-left.
    wrap.style.cssText = 'position:relative;width:100%;height:100%;min-height:0';
    wrap.setAttribute('data-starmap-fill', 'host');
    wrap.setAttribute('data-starmap-solid-fill', 'none');
    var canvas = document.createElement('canvas');
    canvas.className = 'cockpit-hologram-canvas';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', isZh() ? '全息星图：拖动平移，双指或滚轮缩放，点节点传光' : 'Holographic starmap: drag to pan, pinch or scroll to zoom, tap a node to send light');
    canvas.style.touchAction = 'none';
    canvas.style.display = 'block';
    canvas.style.background = 'transparent';
    var toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'cockpit-hologram-motion';
    toggle.style.cssText = 'position:absolute;right:10px;bottom:10px;z-index:2;' +
      'min-height:32px;padding:4px 12px;border-radius:999px;cursor:pointer;' +
      'border:1px solid ' + rgba([64,224,255], .45) + ';background:' + rgba([5,10,24], .42) + ';' +
      'color:inherit;backdrop-filter:blur(10px) saturate(1.4);' +
      '-webkit-backdrop-filter:blur(10px) saturate(1.4)';
    function paintToggle() { toggle.textContent = isZh() ? (motion ? '动效：开' : '动效：关') : (motion ? 'Motion: On' : 'Motion: Off'); }
    paintToggle();
    toggle.addEventListener('click', function () {
      motion = !motion;
      if (!motion) ripples = [];
      paintToggle();
      draw(performance.now());
    });
    wrap.appendChild(canvas);
    wrap.appendChild(toggle);
    el.appendChild(wrap);
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('resize', function () { draw(performance.now()); });
    }

    function size() {
      var w = el.clientWidth || 360;
      // Host with a real height (fullscreen brain face) fills it
      // edge to edge; only the standalone section keeps 0.62.
      var h = el.clientHeight > 40 ? el.clientHeight : Math.round(w * 0.62);
      var dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
      return { w: w, h: h, dpr: dpr };
    }

    function draw(now) {
      var s = size();
      var ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
      // Transparent blend into the hologram face: no solid dark
      // rectangle, only a faint grid over whatever is beneath.
      ctx.clearRect(0, 0, s.w, s.h);
      ctx.strokeStyle = '' + rgba([64,224,255], 0.04) + '';
      ctx.lineWidth = 1;
      for (var gx = 0; gx <= s.w; gx += 56) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, s.h); ctx.stroke();
      }
      for (var gy = 0; gy <= s.h; gy += 56) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(s.w, gy); ctx.stroke();
      }
      var pos = {};
      nodes.forEach(function (n) { pos[n.id] = worldToScreen(state, n.x * s.w, n.y * s.h); });
      links.forEach(function (l) {
        if (!pos[l[0]] || !pos[l[1]]) return;
        var glow = Math.max(litIntensity(wave, l[0], now), litIntensity(wave, l[1], now));
        ctx.strokeStyle = rgba([64,224,255], (0.35 + 0.6 * glow).toFixed(3));
        ctx.lineWidth = 1 + 2 * glow;
        ctx.beginPath();
        ctx.moveTo(pos[l[0]].x, pos[l[0]].y);
        ctx.lineTo(pos[l[1]].x, pos[l[1]].y);
        ctx.stroke();
      });
      ripples = ripples.filter(function (r) { return rippleView(r, now); });
      ripples.forEach(function (r) {
        var v = rippleView(r, now);
        ctx.strokeStyle = rgba([120,240,255], (0.8 * v.alpha).toFixed(3));
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(v.x, v.y, v.radius, 0, Math.PI * 2); ctx.stroke();
      });
      nodes.forEach(function (n) {
        var p = pos[n.id];
        var glow = litIntensity(wave, n.id, now);
        var r = (n.id === 'brain' ? 10 : 9) * Math.sqrt(state.scale);
        ctx.fillStyle = rgba([64,224,255], (0.25 + 0.55 * glow).toFixed(3));
        ctx.beginPath(); ctx.arc(p.x, p.y, r + 7 * glow, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = holoVar("--holo-star");
        ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.45, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = holoVar("--holo-star-bright");
        ctx.font = '12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(nodeLabel(n), p.x, p.y + r + 14);
      });
      var animating = motion && (ripples.length ||
        nodes.some(function (n) { return litIntensity(wave, n.id, now) > 0; }));
      if (animating && typeof requestAnimationFrame !== 'undefined') {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(draw);
      }
    }

    var pointers = {};
    var lastPinch = 0;
    var moved = 0;
    function local(e) {
      var rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }
    canvas.addEventListener('pointerdown', function (e) {
      canvas.setPointerCapture(e.pointerId);
      pointers[e.pointerId] = local(e);
      moved = 0;
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!pointers[e.pointerId]) return;
      var prev = pointers[e.pointerId];
      var cur = local(e);
      pointers[e.pointerId] = cur;
      var ids = Object.keys(pointers);
      if (ids.length === 2) {
        var a = pointers[ids[0]];
        var b = pointers[ids[1]];
        var d = Math.hypot(a.x - b.x, a.y - b.y);
        if (lastPinch > 0 && d > 0) {
          state = zoomAt(state, (a.x + b.x) / 2, (a.y + b.y) / 2, d / lastPinch);
        }
        lastPinch = d;
        moved += 1;
      } else if (ids.length === 1) {
        moved += Math.abs(cur.x - prev.x) + Math.abs(cur.y - prev.y);
        state = panBy(state, cur.x - prev.x, cur.y - prev.y);
      }
      draw(performance.now());
    });
    function endPointer(e) {
      var wasTap = moved < 6 && Object.keys(pointers).length === 1;
      delete pointers[e.pointerId];
      if (Object.keys(pointers).length < 2) lastPinch = 0;
      if (wasTap) {
        var p = local(e);
        var now = performance.now();
        var ripple = makeRipple(p.x, p.y, now, motion);
        if (ripple) ripples.push(ripple);
        var s = size();
        var id = hitNode(nodes, state, s.w, s.h, p.x, p.y);
        if (id) wave = lightWave(id, nodes, links, now, motion);
      }
      draw(performance.now());
    }
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);
    canvas.addEventListener('wheel', function (e) {
      e.preventDefault();
      var p = local(e);
      state = zoomAt(state, p.x, p.y, e.deltaY < 0 ? 1.12 : 1 / 1.12);
      draw(performance.now());
    }, { passive: false });

    draw(typeof performance !== 'undefined' ? performance.now() : 0);
    return {
      getState: function () { return state; },
      setMotion: function (v) { motion = !!v; if (!motion) ripples = []; paintToggle(); draw(performance.now()); },
      redraw: function () { draw(performance.now()); },
    };
  }

  global.CockpitHologramStarmap = {
    NODES: NODES,
    LINKS: LINKS,
    MIN_SCALE: MIN_SCALE,
    MAX_SCALE: MAX_SCALE,
    RIPPLE_MS: RIPPLE_MS,
    HOP_MS: HOP_MS,
    LIT_MS: LIT_MS,
    sanitizeNodes: sanitizeNodes,
    nodeLabel: nodeLabel,
    initialState: initialState,
    panBy: panBy,
    zoomAt: zoomAt,
    screenToWorld: screenToWorld,
    worldToScreen: worldToScreen,
    makeRipple: makeRipple,
    rippleView: rippleView,
    lightWave: lightWave,
    litIntensity: litIntensity,
    hitNode: hitNode,
    mount: mount,
  };

  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('DOMContentLoaded', function () {
      var host = document.getElementById('cockpit-hologram-starmap');
      if (host && !host.childNodes.length) mount(host);
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
