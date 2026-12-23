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

  // 照真实 points 画图: line 折线 / bar 柱状真绘制 (零填缺日为 0,
  // 断流可见); 其余图型渲染器未接, 明示真实数据点不假画.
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

    return {
      render: render, switchTo: switchTo,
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
        plot.textContent = '真实数据点（该图型渲染待接）: ' +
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
