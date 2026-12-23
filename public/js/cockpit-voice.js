// Cockpit voice input (驾驶舱图纸: 一框文字/语音, 意图自动+手动切换).
// Browser SpeechRecognition only: starts ONLY on a user click (mic
// permission is the browser's own prompt), zh-CN, interim results fill
// the one-box field live and final text appends — it NEVER auto-submits,
// the user reviews and sends. Unsupported browser / denied mic /
// recognition error all fail closed with an honest label, never a
// fake "listening" state. No keys, no storage, no network of our own
// (recognition itself is the browser vendor's service).
(function (global) {
  'use strict';

  var LANG = 'zh-CN';
  var recognition = null;
  var listening = false;
  var baseText = '';

  function recognitionCtor() {
    return global.SpeechRecognition || global.webkitSpeechRecognition || null;
  }
  function isSupported() { return !!recognitionCtor(); }
  function isListening() { return listening; }

  // Pure: fold a recognition event's results into {final, interim}.
  function transcriptOf(results) {
    var fin = '', interim = '';
    if (!results) return { final: fin, interim: interim };
    for (var i = 0; i < results.length; i++) {
      var r = results[i];
      var text = (r && r[0] && r[0].transcript) || '';
      if (r && r.isFinal) fin += text; else interim += text;
    }
    return { final: fin, interim: interim };
  }

  function joinText(base, add) {
    if (!add) return base || '';
    if (!base) return add;
    return /[\s。！？，、；：]$/.test(base) ? base + add : base + ' ' + add;
  }

  // opts: {field, onInput(field), onState(state, detail), ctor}
  // state: 'listening' | 'stopped' | 'unsupported' | 'error'
  function start(opts) {
    opts = opts || {};
    var Ctor = opts.ctor || recognitionCtor();
    if (!Ctor) {
      if (opts.onState) opts.onState('unsupported');
      return false;
    }
    if (listening) return true;
    var field = opts.field || null;
    baseText = field ? (field.value || '') : '';
    try {
      recognition = new Ctor();
    } catch (e) {
      if (opts.onState) opts.onState('error', 'construct_failed');
      return false;
    }
    recognition.lang = LANG;
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.onresult = function (event) {
      var t = transcriptOf(event && event.results);
      if (field) {
        field.value = joinText(baseText, t.final + t.interim);
        if (opts.onInput) opts.onInput(field);
      }
      if (t.final) baseText = joinText(baseText, t.final);
    };
    recognition.onerror = function (event) {
      listening = false;
      if (opts.onState) opts.onState('error', (event && event.error) || 'unknown');
    };
    recognition.onend = function () {
      if (listening) {
        listening = false;
        if (opts.onState) opts.onState('stopped');
      }
    };
    try {
      recognition.start();
    } catch (e) {
      listening = false;
      if (opts.onState) opts.onState('error', 'start_failed');
      return false;
    }
    listening = true;
    if (opts.onState) opts.onState('listening');
    return true;
  }

  function stop() {
    if (recognition && listening) {
      listening = false;
      try { recognition.stop(); } catch (e) { /* already stopped */ }
      return true;
    }
    return false;
  }

  function mountButton(el, field) {
    if (!el) return null;
    var doc = el.ownerDocument;
    var btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'cockpit-voice-btn';
    btn.setAttribute('aria-pressed', 'false');
    if (!isSupported()) {
      btn.disabled = true;
      btn.textContent = '语音：此浏览器不支持';
      btn.title = '浏览器不支持语音识别，请打字输入';
      el.appendChild(btn);
      return btn;
    }
    btn.textContent = '语音输入';
    btn.title = '点一下开始说话，文字进输入框，确认后再发送';
    btn.addEventListener('click', function () {
      if (isListening()) { stop(); setUi(false); return; }
      start({
        field: field,
        onInput: function (f) {
          if (typeof global.onHomeInput === 'function') global.onHomeInput(f);
        },
        onState: function (state, detail) {
          if (state === 'listening') setUi(true);
          else if (state === 'error') {
            setUi(false);
            btn.textContent = detail === 'not-allowed' || detail === 'service-not-allowed'
              ? '语音：麦克风未授权' : '语音：识别出错，再试';
          } else setUi(false);
        },
      });
    });
    function setUi(on) {
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.textContent = on ? '正在听…点一下停' : '语音输入';
      btn.classList.toggle('is-listening', on);
    }
    el.appendChild(btn);
    return btn;
  }

  global.CockpitVoice = {
    LANG: LANG,
    isSupported: isSupported,
    isListening: isListening,
    transcriptOf: transcriptOf,
    joinText: joinText,
    start: start,
    stop: stop,
    mountButton: mountButton,
  };

  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('DOMContentLoaded', function () {
      var host = document.getElementById('cockpit-voice');
      var field = document.getElementById('home-field');
      if (host && !host.childNodes.length) mountButton(host, field);
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
