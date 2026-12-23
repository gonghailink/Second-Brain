// Cockpit twelve-chart switch control (线图两类定版 2026-12-19:
// 两类同等自选十二图、形状推荐、偏好服务端记忆、八维判定色+
// 来源新鲜度必带; 只查看分析不交易托管).
// Connects the switch control to the mother backend chart column via
// POST /cockpit/api/call {column:"chart", method:"render"|"set_pref"}
// (same-origin session cookie + JSON, whitelist face in
// src/lib/cockpit-ui-api-core.ts; backend in cockpit-ui-backends.ts,
// preference persisted server-side in chart_prefs). The control holds
// no secret and no localStorage preference: explicit chart > server
// pref > shape recommend is resolved by the backend and echoed back
// as chart/chart_source/pref. Fail-closed: bad chart refused locally
// with zero requests; backend errors surface, never fake success.
(function (global) {
  'use strict';
  var CALL_ENDPOINT = '/cockpit/api/call';

  // Same twelve + shape map as src/lib/chart-pref-core.ts (single
  // registry口径; drift here would send charts the backend refuses).
  var CHART_TYPES = [
    'line', 'bar', 'ring', 'scatter', 'heatmap', 'candlestick',
    'bazi_radar', 'sankey', 'map_heat', 'network', 'calendar_heat',
    'funnel',
  ];
  var CHART_LABELS = {
    line: '折线', bar: '柱状', ring: '环图', scatter: '散点',
    heatmap: '热力', candlestick: 'K线', bazi_radar: '八维雷达',
    sankey: '桑基', map_heat: '地图热区', network: '关系网络',
    calendar_heat: '日历热力', funnel: '漏斗',
  };
  var SHAPE_RECOMMEND = {
    time_series: 'line', category: 'bar', share: 'ring',
    correlation: 'scatter', matrix: 'heatmap', ohlc: 'candlestick',
    dimensions: 'bazi_radar', flow: 'sankey', geo: 'map_heat',
    relations: 'network', daily: 'calendar_heat', conversion: 'funnel',
  };

  function ChartError(code, status) {
    var e = new Error(code);
    e.name = 'ChartError'; e.code = code; e.status = status;
    return e;
  }
  function isChartType(v) { return CHART_TYPES.indexOf(v) !== -1; }

  // 真实数据点校验: render 回包必须带 points (day+entries), 缺失/
  // 坏点整包拒, 不拿元信息冒充画了图.
  function isValidPoints(points) {
    return Array.isArray(points) && points.every(function (pt) {
      return pt && typeof pt.day === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(pt.day) &&
        typeof pt.entries === 'number' && isFinite(pt.entries) &&
        pt.entries >= 0;
    });
  }

  // 照真实 points 画图: 十二图全真绘制 (零填缺日为 0, 断流可见).
  // 派生图型只用 points 本身聚合 (周 OHLC/半窗流向/四段漏斗/八信号
  // 雷达), 不编造维度; map_heat 无地理维度时明示按日热区不假地图.
  function pointsToSvg(chart, points) {
    if (!isValidPoints(points) || points.length === 0) return '';
    var w = 560, h = 160, pad = 8;
    var max = Math.max.apply(null, points.map(function (pt) { return pt.entries; }).concat([1]));
    var stepX = points.length > 1 ? (w - pad * 2) / (points.length - 1) : 0;
    function x(i) { return (pad + i * stepX).toFixed(1); }
    function y(v) { return (h - pad - (v / max) * (h - pad * 2)).toFixed(1); }
    var title = points[0].day + ' ~ ' + points[points.length - 1].day +
      ' · 最大 ' + max;
    if (chart === 'bar') {
      var bw = Math.max(2, ((w - pad * 2) / points.length) * 0.7);
      var rects = points.map(function (pt, i) {
        var bx = points.length > 1 ? pad + i * stepX - bw / 2 : w / 2 - bw / 2;
        return '<rect x="' + bx.toFixed(1) + '" y="' + y(pt.entries) +
          '" width="' + bw.toFixed(1) + '" height="' +
          (h - pad - Number(y(pt.entries))).toFixed(1) +
          '"><title>' + pt.day + ': ' + pt.entries + '</title></rect>';
      }).join('');
      return '<svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' +
        title + '" fill="currentColor">' + rects + '</svg>';
    }
    if (chart === 'line') {
      var pts = points.map(function (pt, i) {
        return x(i) + ',' + y(pt.entries);
      }).join(' ');
      var dots = points.map(function (pt, i) {
        return '<circle cx="' + x(i) + '" cy="' + y(pt.entries) +
          '" r="2"><title>' + pt.day + ': ' + pt.entries +
          '</title></circle>';
      }).join('');
      return '<svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' +
        title + '" fill="currentColor"><polyline fill="none" ' +
        'stroke="currentColor" stroke-width="2" points="' + pts + '"/>' +
        dots + '</svg>';
    }
    var total = points.reduce(function (a, pt) { return a + pt.entries; }, 0);
    var n = points.length;
    function svgWrap(inner, label) {
      return '<svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' +
        (label || title) + '" fill="currentColor">' + inner + '</svg>';
    }
    function op(v) { return (0.12 + 0.88 * (max > 0 ? v / max : 0)).toFixed(2); }
    if (chart === 'ring') {
      var cx = w / 2, cy = h / 2, r = 58, circ = 2 * Math.PI * r, acc = 0;
      var segs = points.map(function (pt, i) {
        var frac = total > 0 ? pt.entries / total : 0;
        var seg = '<circle cx="' + cx + '" cy="' + cy + '" r="' + r +
          '" fill="none" stroke="currentColor" stroke-width="26" opacity="' +
          (0.25 + 0.75 * (n > 1 ? i / (n - 1) : 1)).toFixed(2) +
          '" stroke-dasharray="' + (frac * circ).toFixed(1) + ' ' + circ.toFixed(1) +
          '" stroke-dashoffset="' + (-acc * circ).toFixed(1) +
          '" transform="rotate(-90 ' + cx + ' ' + cy + ')"><title>' +
          pt.day + ': ' + pt.entries + ' (' + Math.round(frac * 100) + '%)</title></circle>';
        acc += frac; return seg;
      }).join('');
      return svgWrap(segs + '<text x="' + cx + '" y="' + (cy + 4) +
        '" text-anchor="middle" font-size="14">总 ' + total + '</text>');
    }
    if (chart === 'scatter' || chart === 'network') {
      var edges = '', nodes = points.map(function (pt, i) {
        if (chart === 'network' && i > 0) {
          edges += '<line x1="' + x(i - 1) + '" y1="' + y(points[i - 1].entries) +
            '" x2="' + x(i) + '" y2="' + y(pt.entries) +
            '" stroke="currentColor" stroke-width="1" opacity="0.45"/>';
        }
        var rr = chart === 'network' ? (2 + 5 * (max > 0 ? pt.entries / max : 0)) : 3.5;
        return '<circle cx="' + x(i) + '" cy="' + y(pt.entries) + '" r="' +
          rr.toFixed(1) + '" opacity="' + op(pt.entries) + '"><title>' +
          pt.day + ': ' + pt.entries + '</title></circle>';
      }).join('');
      return svgWrap(edges + nodes);
    }
    if (chart === 'heatmap' || chart === 'calendar_heat' || chart === 'map_heat') {
      var cols = chart === 'heatmap' ? Math.ceil(n / 7) : 7;
      var rows = chart === 'heatmap' ? 7 : Math.ceil(n / 7);
      var cw = (w - pad * 2) / cols, chh = (h - pad * 2 - (chart === 'map_heat' ? 16 : 0)) / rows;
      var cells = points.map(function (pt, i) {
        var col, row;
        if (chart === 'heatmap') {
          row = new Date(pt.day + 'T00:00:00Z').getUTCDay();
          col = Math.floor(i / 7);
        } else { col = i % 7; row = Math.floor(i / 7); }
        return '<rect x="' + (pad + col * cw + 1).toFixed(1) + '" y="' +
          (pad + row * chh + 1).toFixed(1) + '" width="' + (cw - 2).toFixed(1) +
          '" height="' + (chh - 2).toFixed(1) + '" opacity="' + op(pt.entries) +
          '"><title>' + pt.day + ': ' + pt.entries + '</title></rect>';
      }).join('');
      var note = chart === 'map_heat'
        ? '<text x="' + pad + '" y="' + (h - 3) + '" font-size="11">无地理维度 · 按日热区</text>' : '';
      return svgWrap(cells + note,
        title + (chart === 'map_heat' ? ' · 无地理维度按日热区' : ''));
    }
    if (chart === 'candlestick') {
      var groups = [];
      for (var gi = 0; gi < n; gi += 7) groups.push(points.slice(gi, gi + 7));
      var gw = (w - pad * 2) / groups.length;
      var candles = groups.map(function (g, i) {
        var vals = g.map(function (pt) { return pt.entries; });
        var o = vals[0], c = vals[vals.length - 1];
        var hi = Math.max.apply(null, vals), lo = Math.min.apply(null, vals);
        var cx2 = pad + gw * (i + 0.5), bw2 = Math.max(3, gw * 0.55);
        var top = Math.min(Number(y(o)), Number(y(c)));
        var bh = Math.max(1, Math.abs(Number(y(o)) - Number(y(c))));
        return '<g opacity="' + (c >= o ? '0.95' : '0.45') + '"><title>' +
          g[0].day + '~' + g[g.length - 1].day + ' 开' + o + ' 高' + hi +
          ' 低' + lo + ' 收' + c + '</title><line x1="' + cx2.toFixed(1) +
          '" y1="' + y(hi) + '" x2="' + cx2.toFixed(1) + '" y2="' + y(lo) +
          '" stroke="currentColor" stroke-width="1.5"/><rect x="' +
          (cx2 - bw2 / 2).toFixed(1) + '" y="' + top.toFixed(1) + '" width="' +
          bw2.toFixed(1) + '" height="' + bh.toFixed(1) + '"/></g>';
      }).join('');
      return svgWrap(candles, title + ' · 周聚合OHLC');
    }
    if (chart === 'bazi_radar') {
      var active = points.filter(function (pt) { return pt.entries > 0; }).length;
      var half = Math.floor(n / 2);
      var base = points.slice(0, half).reduce(function (a, pt) { return a + pt.entries; }, 0);
      var recent = total - base;
      var latestIdx = -1;
      points.forEach(function (pt, i) { if (pt.entries > 0) latestIdx = i; });
      var axes = [
        ['活跃', n ? active / n : 0], ['新鲜', latestIdx >= 0 ? (latestIdx + 1) / n : 0],
        ['近半', total ? recent / total : 0], ['基线', total ? base / total : 0],
        ['峰值', total ? max / total : 0], ['均值', max ? (total / n) / max : 0],
        ['总量', max && n ? total / (max * n) : 0],
        ['走势', recent + base ? recent / (recent + base) : 0],
      ];
      var rcx = w / 2, rcy = h / 2, rr2 = 56;
      function rp(i, v) {
        var a = -Math.PI / 2 + i * Math.PI / 4;
        return (rcx + rr2 * v * Math.cos(a)).toFixed(1) + ',' +
          (rcy + rr2 * v * Math.sin(a)).toFixed(1);
      }
      var spokes = axes.map(function (ax, i) {
        var end = rp(i, 1).split(',');
        var lab = rp(i, 1.22).split(',');
        return '<line x1="' + rcx + '" y1="' + rcy + '" x2="' + end[0] +
          '" y2="' + end[1] + '" stroke="currentColor" opacity="0.3"/>' +
          '<text x="' + lab[0] + '" y="' + lab[1] + '" font-size="11" ' +
          'text-anchor="middle">' + ax[0] + ' ' + Math.round(ax[1] * 100) + '%</text>';
      }).join('');
      var poly = axes.map(function (ax, i) { return rp(i, ax[1]); }).join(' ');
      return svgWrap(spokes + '<polygon points="' + poly +
        '" fill="currentColor" opacity="0.35" stroke="currentColor"><title>' +
        title + ' · 八信号</title></polygon>');
    }
    if (chart === 'sankey') {
      var half2 = Math.floor(n / 2);
      var leftA = points.slice(0, half2).reduce(function (a, pt) { return a + pt.entries; }, 0);
      var leftB = total - leftA;
      var scale = total > 0 ? (h - pad * 3) / total : 0;
      var hA = Math.max(leftA * scale, leftA > 0 ? 2 : 0);
      var hB = Math.max(leftB * scale, leftB > 0 ? 2 : 0);
      var hT = Math.max(total * scale, total > 0 ? 2 : 0);
      function flow(y1, hh, y2, label, v) {
        return '<path d="M70 ' + y1 + ' C ' + (w / 2) + ' ' + y1 + ', ' +
          (w / 2) + ' ' + y2 + ', ' + (w - 90) + ' ' + y2 + ' L' + (w - 90) +
          ' ' + (y2 + hh) + ' C ' + (w / 2) + ' ' + (y2 + hh) + ', ' + (w / 2) +
          ' ' + (y1 + hh) + ', 70 ' + (y1 + hh) + ' Z" opacity="0.35"><title>' +
          label + ': ' + v + '</title></path>';
      }
      return svgWrap(
        flow(pad, hA, pad, '前半窗', leftA) +
        flow(pad + hA + pad, hB, pad + hA, '后半窗', leftB) +
        '<rect x="40" y="' + pad + '" width="30" height="' + hA.toFixed(1) + '"><title>前半窗: ' + leftA + '</title></rect>' +
        '<rect x="40" y="' + (pad + hA + pad) + '" width="30" height="' + hB.toFixed(1) + '"><title>后半窗: ' + leftB + '</title></rect>' +
        '<rect x="' + (w - 90) + '" y="' + pad + '" width="30" height="' + hT.toFixed(1) + '"><title>总量: ' + total + '</title></rect>' +
        '<text x="40" y="' + (h - 2) + '" font-size="11">前/后半窗 → 总 ' + total + '</text>');
    }
    if (chart === 'funnel') {
      var stages = [0, 1, 2, 3].map(function (i) {
        var seg = points.slice(Math.floor(n * i / 4), Math.floor(n * (i + 1) / 4));
        return seg.reduce(function (a, pt) { return a + pt.entries; }, 0);
      });
      var smax = Math.max.apply(null, stages.concat([1]));
      var fh = (h - pad * 2) / 4;
      var bars = stages.map(function (v, i) {
        var fw = (w - 160) * (v / smax);
        return '<rect x="' + ((w - fw) / 2).toFixed(1) + '" y="' +
          (pad + i * fh + 2).toFixed(1) + '" width="' + fw.toFixed(1) +
          '" height="' + (fh - 4).toFixed(1) + '" opacity="' +
          (0.95 - i * 0.18).toFixed(2) + '"><title>第' + (i + 1) +
          '段: ' + v + '</title></rect><text x="' + (w / 2) + '" y="' +
          (pad + i * fh + fh / 2 + 4).toFixed(1) +
          '" text-anchor="middle" font-size="11">第' + (i + 1) + '段 ' + v + '</text>';
      }).join('');
      return svgWrap(bars, title + ' · 四段漏斗');
    }
    return '';
  }

  function createChartSwitchClient(opts) {
    opts = opts || {};
    var fetchImpl = opts.fetchImpl || global.fetch.bind(global);
    var endpoint = opts.endpoint || CALL_ENDPOINT;
    var state = { chart: null, chart_source: null, pref: null, shape: 'time_series' };

    function call(method, args) {
      return fetchImpl(endpoint, {
        method: 'POST', credentials: 'same-origin',
        headers: { accept: 'application/json', 'content-type': 'application/json' },
        body: JSON.stringify({ column: 'chart', method: method, args: args }),
      }).then(function (res) {
        return res.json().catch(function () { return null; }).then(function (data) {
          if (!res.ok || !data || data.ok !== true) {
            throw ChartError((data && data.error) || ('chart_http_' + res.status), res.status);
          }
          return data.result;
        });
      });
    }

    // Render via backend; explicit chart (or null = pref/recommend).
    // 八维色+freshness are mandatory in the response: missing either
    // is refused, never rendered bare (chart ruling).
    function render(renderOpts) {
      renderOpts = renderOpts || {};
      var chart = renderOpts.chart === undefined ? null : renderOpts.chart;
      var shape = renderOpts.shape || state.shape;
      if (chart !== null && !isChartType(chart)) {
        return Promise.reject(ChartError('bad_chart', 400));
      }
      if (!Object.prototype.hasOwnProperty.call(SHAPE_RECOMMEND, shape)) {
        return Promise.reject(ChartError('bad_shape', 400));
      }
      var args = { shape: shape };
      if (chart !== null) args.chart = chart;
      if (renderOpts.days !== undefined) args.days = renderOpts.days;
      return call('render', [args]).then(function (r) {
        if (!r || !isChartType(r.chart) || !r.color || !r.freshness ||
            r.view_only !== true || !isValidPoints(r.points)) {
          throw ChartError('bad_render_response', 502);
        }
        state = {
          chart: r.chart, chart_source: r.chart_source || null,
          pref: isChartType(r.pref) ? r.pref : null, shape: shape,
        };
        return r;
      });
    }

    // Switch = persist server pref, then render explicit so the user
    // sees the chosen chart even before pref read-back. null clears
    // the pref back to shape recommend.
    function switchTo(chart) {
      if (chart !== null && !isChartType(chart)) {
        return Promise.reject(ChartError('bad_chart', 400));
      }
      return call('set_pref', [chart]).then(function (r) {
        state.pref = r && isChartType(r.pref) ? r.pref : null;
        return render({ chart: chart, shape: state.shape });
      });
    }

    // 自添加源数据接 render: sid+series 成对送后端验归属, 本地先验
    // 形状零请求拒垃圾; 回包须带 source 与真实 points, 缺一整包拒.
    function renderSource(sid, series, renderOpts) {
      renderOpts = renderOpts || {};
      if (typeof sid !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(sid)) {
        return Promise.reject(ChartError('bad_sid', 400));
      }
      if (!Array.isArray(series) || series.length === 0 || series.length > 366 ||
          !series.every(function (pt) {
            return pt && typeof pt.day === 'string' &&
              /^\d{4}-\d{2}-\d{2}$/.test(pt.day) &&
              typeof (pt.entries !== undefined ? pt.entries : pt.value) === 'number' &&
              isFinite(pt.entries !== undefined ? pt.entries : pt.value) &&
              (pt.entries !== undefined ? pt.entries : pt.value) >= 0;
          })) {
        return Promise.reject(ChartError('bad_series', 400));
      }
      var chart = renderOpts.chart === undefined ? null : renderOpts.chart;
      var shape = renderOpts.shape || state.shape;
      if (chart !== null && !isChartType(chart)) {
        return Promise.reject(ChartError('bad_chart', 400));
      }
      if (!Object.prototype.hasOwnProperty.call(SHAPE_RECOMMEND, shape)) {
        return Promise.reject(ChartError('bad_shape', 400));
      }
      var args = { sid: sid, series: series, shape: shape };
      if (chart !== null) args.chart = chart;
      if (renderOpts.days !== undefined) args.days = renderOpts.days;
      return call('render', [args]).then(function (r) {
        if (!r || !isChartType(r.chart) || !r.color || !r.freshness ||
            r.view_only !== true || !isValidPoints(r.points) ||
            !r.source || r.source.sid !== sid) {
          throw ChartError('bad_render_response', 502);
        }
        return r;
      });
    }

    return {
      render: render, renderSource: renderSource, switchTo: switchTo,
      state: function () {
        return {
          chart: state.chart, chart_source: state.chart_source,
          pref: state.pref, shape: state.shape,
        };
      },
    };
  }

  // DOM control: twelve toggle buttons (aria-pressed) + meta line
  // (判定色/新鲜度/来源). Mount only where the page provides the
  // container; loading is explicit (button click), no auto polling.
  function mountChartSwitch(el, opts) {
    if (!el || typeof document === 'undefined') return null;
    opts = opts || {};
    var client = opts.client || createChartSwitchClient(opts);
    var bar = document.createElement('div');
    bar.className = 'chart-switch-bar';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', '十二图自选');
    var meta = document.createElement('p');
    meta.className = 'digest-note chart-switch-meta';
    var plot = document.createElement('div');
    plot.className = 'chart-switch-plot';
    var buttons = {};
    CHART_TYPES.forEach(function (chart) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chart-switch-btn';
      b.setAttribute('data-chart', chart);
      b.textContent = CHART_LABELS[chart];
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', function () {
        client.switchTo(chart).then(paint, paintError);
      });
      buttons[chart] = b;
      bar.appendChild(b);
    });
    function paint(r) {
      CHART_TYPES.forEach(function (c) {
        buttons[c].setAttribute('aria-pressed', c === r.chart ? 'true' : 'false');
      });
      meta.textContent = CHART_LABELS[r.chart] + ' · 来源 ' +
        (r.chart_source || '-') + ' · 判定色 ' + r.color +
        ' · 新鲜度 ' + r.freshness + ' · 只查看';
      var svg = pointsToSvg(r.chart, r.points);
      if (svg) {
        plot.innerHTML = svg;
      } else if (r.points && r.points.length) {
        plot.textContent = '真实数据点: ' +
          r.points.map(function (pt) {
            return pt.day + '=' + pt.entries;
          }).join(' ');
      } else {
        plot.textContent = '暂无数据点';
      }
      if (typeof opts.onRender === 'function') opts.onRender(r);
    }
    function paintError(e) {
      meta.textContent = '线图加载失败: ' + ((e && e.code) || e);
    }
    el.appendChild(bar);
    el.appendChild(plot);
    el.appendChild(meta);
    return {
      client: client,
      load: function () { return client.render({}).then(paint, paintError); },
    };
  }

  global.ChartSwitchClient = {
    createChartSwitchClient: createChartSwitchClient,
    mountChartSwitch: mountChartSwitch,
    ChartError: ChartError,
    CHART_TYPES: CHART_TYPES,
    CHART_LABELS: CHART_LABELS,
    SHAPE_RECOMMEND: SHAPE_RECOMMEND,
    CALL_ENDPOINT: CALL_ENDPOINT,
    isValidPoints: isValidPoints,
    pointsToSvg: pointsToSvg,
  };

  if (typeof document !== 'undefined') {
    var host = document.getElementById('cockpit-chart-switch');
    if (host) mountChartSwitch(host);
  }
})(typeof window !== 'undefined' ? window : globalThis);
