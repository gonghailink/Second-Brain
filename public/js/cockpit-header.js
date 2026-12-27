// Cockpit header strip (驾驶舱图纸 2026-12-16: 日期/天气顶部居中).
// Date is the client's real clock. Weather source is the same-origin
// gw weather organ route GET /cockpit/api/weather?city= (MET Norway
// primary, CC BY 4.0 attribution): the slot is fail-closed and only
// renders a complete sourced reading {temp_c, source, observed_at}.
// Never a fabricated temp; failure keeps the honest pending label.
// No polling, no secret; refreshWeather() is explicit and location is
// requested only on the user's click on the weather slot.
(function (global) {
  'use strict';

  var ZH_WEEKDAY = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

  // Preset cities (choose once, cached coords; no geocoding calls).
  // Geolocation denied must not mean weather pending forever.
  var PRESET_CITIES = [
    { id: 'shanghai', label: '上海', lat: 31.2304, lon: 121.4737 },
    { id: 'beijing', label: '北京', lat: 39.9042, lon: 116.4074 },
    { id: 'hongkong', label: '香港', lat: 22.3193, lon: 114.1694 },
    { id: 'singapore', label: 'Singapore', lat: 1.3521, lon: 103.8198 },
    { id: 'tokyo', label: 'Tokyo', lat: 35.6762, lon: 139.6503 },
    { id: 'london', label: 'London', lat: 51.5074, lon: -0.1278 },
    { id: 'newyork', label: 'New York', lat: 40.7128, lon: -74.0060 },
  ];
  var CITY_KEY = 'sb-weather-city';

  function presetCity(id) {
    for (var i = 0; i < PRESET_CITIES.length; i++) {
      if (PRESET_CITIES[i].id === id) return PRESET_CITIES[i];
    }
    return null;
  }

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
    var freshness = weather.freshness || weather.observed_at;
    if (!weather.source || !freshness) {
      return { available: false, label: pending };
    }
    return {
      available: true,
      label: (weather.condition ? String(weather.condition) + ' ' : '') + Math.round(temp) + '°C',
      source: String(weather.source),
      freshness: String(freshness),
      attribution: weather.attribution ? String(weather.attribution) : '',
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

  // Explicit weather refresh via the same-origin gw weather organ
  // route. Bad coords refused locally with zero requests; route 503 /
  // transport errors keep the pending label, never fake success.
  // Coordinates go as city="lat,lon" (organ preset/cache form, 4dp).
  function refreshWeather(el, opts) {
    opts = opts || {};
    var locale = opts.locale || 'en';
    var lat = opts.lat, lon = opts.lon;
    if (typeof lat !== 'number' || typeof lon !== 'number' ||
        !isFinite(lat) || !isFinite(lon) ||
        lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      return Promise.resolve(mount(el, { locale: locale, cityId: opts.cityId }));
    }
    var fetchFn = opts.fetchFn || (typeof fetch === 'function' ? fetch : null);
    if (!fetchFn) return Promise.resolve(mount(el, { locale: locale, cityId: opts.cityId }));
    var city = lat.toFixed(4) + ',' + lon.toFixed(4);
    return fetchFn('/cockpit/api/weather?city=' + encodeURIComponent(city), {
      credentials: 'same-origin',
    }).then(function (res) { return res.json(); }).then(function (data) {
      return mount(el, {
        locale: locale, cityId: opts.cityId,
        weather: data && data.ok ? data : null,
      });
    }).catch(function () {
      return mount(el, { locale: locale, cityId: opts.cityId });
    });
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
      weatherEl.title = view.weather.source + ' · ' + view.weather.freshness +
        (view.weather.attribution ? ' · ' + view.weather.attribution : '');
    }
    el.appendChild(weatherEl);
    if (opts.citySelect !== false && el.ownerDocument.createElement) {
      var sel = el.ownerDocument.createElement('select');
      sel.className = 'cockpit-header-city';
      sel.setAttribute('aria-label', opts.locale === 'zh' ? '天气城市' : 'Weather city');
      var loc = el.ownerDocument.createElement('option');
      loc.value = ''; loc.textContent = opts.locale === 'zh' ? '定位' : 'Locate';
      sel.appendChild(loc);
      PRESET_CITIES.forEach(function (c) {
        var o = el.ownerDocument.createElement('option');
        o.value = c.id; o.textContent = c.label;
        if (opts.cityId === c.id) o.selected = true;
        sel.appendChild(o);
      });
      if (opts.cityId) sel.value = opts.cityId;
      sel.addEventListener('change', function () {
        var c = presetCity(sel.value);
        try {
          if (c) localStorage.setItem(CITY_KEY, c.id);
          else localStorage.removeItem(CITY_KEY);
        } catch (e) { /* storage optional */ }
        if (c) refreshWeather(el, { locale: opts.locale, lat: c.lat, lon: c.lon, cityId: c.id });
      });
      sel.addEventListener('click', function (ev) { if (ev.stopPropagation) ev.stopPropagation(); });
      el.appendChild(sel);
    }
    return view;
  }

  global.CockpitHeader = {
    formatCockpitDate: formatCockpitDate,
    weatherView: weatherView,
    headerView: headerView,
    mount: mount,
    refreshWeather: refreshWeather,
    PRESET_CITIES: PRESET_CITIES,
    presetCity: presetCity,
  };

  // Auto-mount the topbar slot when present; locale follows the app.
  if (typeof document !== 'undefined' && document.getElementById) {
    var boot = function () {
      var el = document.getElementById('cockpit-header');
      if (!el) return;
      var locale = 'en';
      try { if (typeof getLocale === 'function') locale = getLocale(); } catch (e) { /* keep en */ }
      var saved = null;
      try { saved = presetCity(localStorage.getItem(CITY_KEY)); } catch (e) { saved = null; }
      if (saved) {
        refreshWeather(el, { locale: locale, lat: saved.lat, lon: saved.lon, cityId: saved.id });
      } else {
        mount(el, { locale: locale });
      }
      el.addEventListener('click', function () {
        if (!navigator.geolocation) return;
        navigator.geolocation.getCurrentPosition(function (pos) {
          refreshWeather(el, {
            locale: locale,
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
          });
        }, function () { /* denied: pending label stays */ });
      });
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', boot);
    } else {
      boot();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
