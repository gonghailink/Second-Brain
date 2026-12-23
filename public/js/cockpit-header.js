// Cockpit header strip (驾驶舱图纸 2026-12-16: 日期/天气顶部居中).
// Date is the client's real clock. Weather has NO wired source yet, so
// the slot is fail-closed: it only renders a reading when a caller
// injects {temp_c, condition, source, freshness} complete — otherwise
// it says the source is pending. Never a fabricated temperature.
// No fetch, no polling, no secret; refresh() is explicit.
(function (global) {
  'use strict';

  var ZH_WEEKDAY = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

  function formatCockpitDate(date, locale) {
    var d = date instanceof Date ? date : new Date(date);
    if (isNaN(d.getTime())) return '';
    if (locale === 'zh') {
      return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + ZH_WEEKDAY[d.getDay()];
    }
    try {
      return new Intl.DateTimeFormat(locale === 'it' ? 'it-IT' : 'en-US', {
        weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
      }).format(d);
    } catch (e) {
      return d.toISOString().slice(0, 10);
    }
  }

  // A weather reading counts only with provenance: numeric temp,
  // condition, source and freshness all present. Anything less is
  // unavailable, not a guess.
  function weatherView(weather, locale) {
    var pending = locale === 'zh' ? '天气待接数据源' : 'Weather source pending';
    if (!weather || typeof weather !== 'object') return { available: false, label: pending };
    var temp = weather.temp_c;
    if (typeof temp !== 'number' || !isFinite(temp)) return { available: false, label: pending };
    if (!weather.condition || !weather.source || !weather.freshness) {
      return { available: false, label: pending };
    }
    return {
      available: true,
      label: String(weather.condition) + ' ' + Math.round(temp) + '°C',
      source: String(weather.source),
      freshness: String(weather.freshness),
    };
  }

  function headerView(opts) {
    opts = opts || {};
    var locale = opts.locale || 'en';
    return {
      date_label: formatCockpitDate(opts.now || new Date(), locale),
      weather: weatherView(opts.weather || null, locale),
    };
  }

  function mount(el, opts) {
    if (!el) return null;
    var view = headerView(opts);
    el.textContent = '';
    var dateEl = el.ownerDocument.createElement('span');
    dateEl.className = 'cockpit-header-date';
    dateEl.textContent = view.date_label;
    el.appendChild(dateEl);
    var sep = el.ownerDocument.createElement('span');
    sep.className = 'cockpit-header-sep';
    sep.setAttribute('aria-hidden', 'true');
    sep.textContent = '·';
    el.appendChild(sep);
    var weatherEl = el.ownerDocument.createElement('span');
    weatherEl.className = 'cockpit-header-weather';
    weatherEl.textContent = view.weather.label;
    if (view.weather.available) {
      weatherEl.title = view.weather.source + ' · ' + view.weather.freshness;
    }
    el.appendChild(weatherEl);
    return view;
  }

  global.CockpitHeader = {
    formatCockpitDate: formatCockpitDate,
    weatherView: weatherView,
    headerView: headerView,
    mount: mount,
  };

  // Auto-mount the topbar slot when present; locale follows the app.
  if (typeof document !== 'undefined' && document.getElementById) {
    var boot = function () {
      var el = document.getElementById('cockpit-header');
      if (!el) return;
      var locale = 'en';
      try { if (typeof getLocale === 'function') locale = getLocale(); } catch (e) { /* keep en */ }
      mount(el, { locale: locale });
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', boot);
    } else {
      boot();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
