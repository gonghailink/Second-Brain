/* Nexus Prime cockpit smart voice: speak to my brain in place.
   Mic button in the composer + listening glass bar above it; transcript
   lands in the same input and (by default) auto-sends, so voice rides the
   same intent routing as typing: ask my brain, music, video, navigation.
   Browser SpeechRecognition is used when present; when absent the bar says
   so honestly and typing still works. Brain replies can be read aloud
   (speechSynthesis) when the user turns it on. Local prototype only:
   preferences in localStorage, formal version server preference + bus
   voice source. price=null, nothing is sold. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.NexusSmartVoice = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  const LANGS = [
    { code: 'zh-CN', name: '普通话' },
    { code: 'yue-Hant-HK', name: '粤语' },
    { code: 'en-US', name: 'English' }
  ];
  const DEFAULTS = { lang: 'zh-CN', autoSend: true, readAloud: false };

  function normalizePrefs(p) {
    p = p || {};
    return {
      lang: LANGS.some(l => l.code === p.lang) ? p.lang : DEFAULTS.lang,
      autoSend: p.autoSend !== false,
      readAloud: p.readAloud === true
    };
  }

  function loadPrefs(storage) {
    try {
      if (!storage) return normalizePrefs(null);
      return normalizePrefs({
        lang: storage.getItem('nexus-voice-lang'),
        autoSend: storage.getItem('nexus-voice-autosend') !== 'off',
        readAloud: storage.getItem('nexus-voice-readaloud') === 'on'
      });
    } catch (e) { return normalizePrefs(null); }
  }

  function savePrefs(storage, prefs) {
    const p = normalizePrefs(prefs);
    try {
      if (storage) {
        storage.setItem('nexus-voice-lang', p.lang);
        storage.setItem('nexus-voice-autosend', p.autoSend ? 'on' : 'off');
        storage.setItem('nexus-voice-readaloud', p.readAloud ? 'on' : 'off');
      }
    } catch (e) { /* preference only, never block the cockpit */ }
    return p;
  }

  const ERROR_TEXT = {
    'not-allowed': '麦克风没授权：在浏览器里允许麦克风，或直接打字。',
    'service-not-allowed': '这个浏览器不让用语音识别，直接打字也一样。',
    'no-speech': '没听清，再说一次，或直接打字。',
    'audio-capture': '没找到麦克风，检查一下设备，或直接打字。',
    'network': '语音识别网络不通，直接打字也一样。',
    'aborted': '已取消。'
  };
  const errorText = code => ERROR_TEXT[code] || '语音没听成，直接打字也一样。';

  function cssText() {
    return [
      '#composer #input{min-width:0}',
      '#voiceBtn{flex:0 0 52px;height:52px;border-radius:50%;border:1.5px solid rgba(255,255,255,.6);background:var(--glass,rgba(255,255,255,.06));color:#fff;font-size:21px;cursor:pointer;backdrop-filter:var(--glass-blur,blur(14px));-webkit-backdrop-filter:var(--glass-blur,blur(14px));box-shadow:var(--glass-shadow,0 8px 24px rgba(0,0,0,.25)),inset 0 1px 0 rgba(255,255,255,.75),0 0 22px rgba(45,212,191,.45)}',
      '#voiceBtn.listening{background:radial-gradient(circle at 32% 28%,rgba(255,255,255,.85),rgba(45,212,191,.75) 55%,rgba(14,116,233,.8));animation:voicePulse 1.15s ease-in-out infinite}',
      '@keyframes voicePulse{0%,100%{box-shadow:0 0 0 0 rgba(45,212,191,.55),0 0 26px rgba(45,212,191,.8)}50%{box-shadow:0 0 0 13px rgba(45,212,191,0),0 0 40px rgba(45,212,191,1)}}',
      '#voiceBar{display:none;margin:0 14px 8px;padding:11px 14px;border-radius:18px;border:1px solid rgba(94,234,212,.55);background:linear-gradient(135deg,rgba(8,32,64,.78),rgba(10,22,52,.72));color:#f0f9ff;backdrop-filter:var(--glass-blur,blur(14px));-webkit-backdrop-filter:var(--glass-blur,blur(14px));box-shadow:var(--glass-shadow,0 8px 24px rgba(0,0,0,.25)),0 0 30px rgba(45,212,191,.35)}',
      '#voiceBar.open{display:block;animation:voicePop .35s cubic-bezier(.22,1.5,.36,1)}',
      '@keyframes voicePop{0%{opacity:0;transform:translateY(8px) scale(.98)}100%{opacity:1;transform:none}}',
      '.voiceRow{display:flex;align-items:center;gap:9px}',
      '.voiceMic{font-size:20px;filter:drop-shadow(0 0 9px rgba(45,212,191,.95))}',
      '.voiceState{font-size:13.5px;font-weight:700;color:#fff;white-space:nowrap}',
      '.voiceWave{display:flex;align-items:center;gap:3px;height:26px;flex:1;min-width:40px}',
      '.voiceWave i{flex:1;height:var(--h);border-radius:3px;background:linear-gradient(180deg,#fff,#2dd4bf);opacity:.9}',
      '#voiceBar.listening .voiceWave i{animation:voiceBeat .8s ease-in-out infinite alternate;animation-delay:var(--d)}',
      '@keyframes voiceBeat{from{transform:scaleY(.3)}to{transform:scaleY(1)}}',
      '.voiceBtns{display:flex;gap:7px}',
      '.voiceBtns button,.voiceSet button{padding:7px 12px;border-radius:999px;border:1px solid var(--glass-edge,rgba(255,255,255,.35));background:var(--glass,rgba(255,255,255,.08));color:#fff;font:inherit;font-size:12.5px;cursor:pointer;white-space:nowrap}',
      '.voiceBtns .voiceDone{background:linear-gradient(120deg,rgba(13,148,136,.65),rgba(14,165,233,.5));font-weight:700}',
      '.voiceTranscript{margin-top:8px;font-size:16px;line-height:1.45;color:#fff;word-break:break-word;min-height:23px}',
      '.voiceTranscript .interim{color:#a5d8f5}',
      '.voiceHint{margin-top:5px;font-size:11.5px;color:#a5d8f5}',
      '.voiceSet{display:none;margin-top:10px;padding-top:10px;border-top:1px solid rgba(148,197,255,.25);flex-wrap:wrap;gap:7px;align-items:center}',
      '.voiceSet.open{display:flex}',
      '.voiceSet .voiceSetLab{font-size:11px;letter-spacing:.12em;color:#8fd3f7;width:100%}',
      '.voiceSet button.on{border-color:#5eead4;background:rgba(45,212,191,.28);font-weight:700}',
      '@media(max-height:500px){#voiceBtn{flex-basis:44px;height:44px}}',
      '@media(prefers-reduced-motion:reduce){#voiceBtn.listening,#voiceBar.open,#voiceBar.listening .voiceWave i{animation:none}}'
    ].join('\n');
  }

  function barHTML(prefs) {
    const bars = Array.from({ length: 18 }, (_, i) =>
      `<i style="--h:${34 + ((i * 41) % 64)}%;--d:${(i % 6) * 0.09}s"></i>`).join('');
    const langBtns = LANGS.map(l =>
      `<button data-voice-lang="${l.code}" class="${l.code === prefs.lang ? 'on' : ''}" ` +
      `aria-pressed="${l.code === prefs.lang}">${l.name}</button>`).join('');
    return '<div class="voiceRow"><span class="voiceMic" aria-hidden="true">🎙️</span>' +
      '<span class="voiceState" role="status">智能语音</span>' +
      `<span class="voiceWave" aria-hidden="true">${bars}</span>` +
      '<span class="voiceBtns"><button data-voice-act="settings" aria-label="语音设置">⚙️ 设置</button>' +
      '<button data-voice-act="cancel">取消</button>' +
      '<button data-voice-act="done" class="voiceDone">说完了</button></span></div>' +
      '<div class="voiceTranscript" aria-live="polite"></div>' +
      '<div class="voiceHint">直接说：问大脑 · 听歌 · 看视频 · 导航去机场。说完自动发送，可在设置里关。</div>' +
      '<div class="voiceSet" aria-label="智能语音设置">' +
      '<span class="voiceSetLab">🎙️ 智能语音设置 VOICE</span>' + langBtns +
      `<button data-voice-toggle="autoSend" class="${prefs.autoSend ? 'on' : ''}" aria-pressed="${prefs.autoSend}">说完自动发送 ${prefs.autoSend ? '开' : '关'}</button>` +
      `<button data-voice-toggle="readAloud" class="${prefs.readAloud ? 'on' : ''}" aria-pressed="${prefs.readAloud}">大脑回复朗读 ${prefs.readAloud ? '开' : '关'}</button>` +
      '</div>';
  }

  /* Browser binding: mic in composer, bar above composer (below intent
     dock when present). Never hides brain/stars/chat/input. opts:
     recognitionFactory, synth, storage, onTranscript(text, prefs). */
  function bindSmartVoice(doc, opts) {
    doc = doc || (typeof document !== 'undefined' ? document : null);
    if (!doc) return null;
    opts = opts || {};
    const chat = doc.getElementById('chat');
    const input = doc.getElementById('input');
    const send = doc.getElementById('send');
    const composer = doc.getElementById('composer');
    if (!input || !send || !composer) return null;
    if (doc.getElementById('voiceBtn')) return null;
    const win = doc.defaultView || (typeof window !== 'undefined' ? window : null);
    const storage = opts.storage ||
      (win && win.localStorage ? win.localStorage : null);
    let prefs = loadPrefs(storage);

    const style = doc.createElement('style');
    style.id = 'smartVoiceCss';
    style.textContent = cssText();
    doc.head.appendChild(style);

    const mic = doc.createElement('button');
    mic.id = 'voiceBtn';
    mic.textContent = '🎙️';
    mic.setAttribute('aria-label', '智能语音：点一下说话');
    mic.setAttribute('aria-pressed', 'false');
    composer.insertBefore(mic, send);

    const bar = doc.createElement('section');
    bar.id = 'voiceBar';
    bar.setAttribute('aria-label', '智能语音');
    bar.innerHTML = barHTML(prefs);
    composer.parentNode.insertBefore(bar, composer);
    const stateEl = bar.querySelector('.voiceState');
    const transcriptEl = bar.querySelector('.voiceTranscript');
    const setEl = bar.querySelector('.voiceSet');

    /* Voice chip joins the smart-intent dock when it exists. */
    const dock = doc.getElementById('intentDock');
    if (dock && !dock.querySelector('[data-voice-chip]')) {
      const chip = doc.createElement('button');
      chip.className = 'intentChip';
      chip.dataset.voiceChip = 'voice';
      chip.style.setProperty('--acc', '#2dd4bf');
      chip.textContent = '🎙️ 智能语音';
      chip.setAttribute('aria-label', '智能语音，点一下说话');
      dock.insertBefore(chip, dock.firstChild);
      chip.onclick = () => toggle();
    }

    let rec = null, listening = false, finalText = '', handled = false;

    function setState(state, label) {
      doc.documentElement.dataset.voice = state;
      if (label) stateEl.textContent = label;
      mic.classList.toggle('listening', state === 'listening');
      mic.setAttribute('aria-pressed', String(state === 'listening'));
      bar.classList.toggle('listening', state === 'listening');
    }
    function showTranscript(finalPart, interimPart) {
      transcriptEl.innerHTML = '';
      if (finalPart) transcriptEl.appendChild(doc.createTextNode(finalPart));
      if (interimPart) {
        const s = doc.createElement('span');
        s.className = 'interim'; s.textContent = interimPart;
        transcriptEl.appendChild(s);
      }
    }
    function openBar() { bar.classList.add('open'); }
    function closeBar() {
      bar.classList.remove('open'); setEl.classList.remove('open');
      if (!listening) setState('idle', '智能语音');
    }

    function deliver(text) {
      const t = String(text || '').trim();
      if (!t || handled) return false;
      handled = true;
      input.value = t;
      if (opts.onTranscript) opts.onTranscript(t, prefs);
      if (prefs.autoSend) send.click();
      else input.focus();
      return true;
    }

    function stopRecognition() {
      if (rec) { try { rec.stop(); } catch (e) { /* already stopped */ } }
    }
    function finishListening() {
      listening = false;
      mic.classList.remove('listening');
      bar.classList.remove('listening');
      mic.setAttribute('aria-pressed', 'false');
    }

    function start() {
      if (listening) return true;
      openBar();
      finalText = ''; handled = false;
      showTranscript('', '');
      const Factory = opts.recognitionFactory ||
        (win && (win.SpeechRecognition || win.webkitSpeechRecognition));
      if (!Factory) {
        setState('unsupported', '此浏览器不支持语音识别');
        showTranscript('这个浏览器没有语音识别，直接打字也一样；正式版在支持的浏览器/应用里说话。', '');
        return false;
      }
      try { rec = new Factory(); } catch (e) {
        setState('error', '语音没打开');
        showTranscript(errorText('service-not-allowed'), '');
        return false;
      }
      rec.lang = prefs.lang;
      rec.interimResults = true;
      rec.continuous = false;
      rec.onresult = ev => {
        let interim = '';
        for (let i = ev.resultIndex || 0; i < ev.results.length; i++) {
          const r = ev.results[i];
          const txt = r[0] && r[0].transcript ? r[0].transcript : '';
          if (r.isFinal) finalText += txt; else interim += txt;
        }
        showTranscript(finalText, interim);
        if (finalText.trim()) {
          finishListening();
          setState('idle', '听到了');
          deliver(finalText);
          setTimeout(closeBar, 650);
        }
      };
      rec.onerror = ev => {
        finishListening();
        const code = ev && ev.error ? ev.error : '';
        if (code === 'aborted' && handled) return;
        setState('error', '没听成');
        showTranscript(errorText(code), '');
      };
      rec.onend = () => {
        if (!listening) return;
        finishListening();
        if (finalText.trim() && !handled) {
          setState('idle', '听到了');
          deliver(finalText);
          setTimeout(closeBar, 650);
        } else if (doc.documentElement.dataset.voice === 'listening') {
          setState('idle', '智能语音');
        }
      };
      listening = true;
      setState('listening', '正在听…');
      try { rec.start(); } catch (e) {
        finishListening();
        setState('error', '语音没打开');
        showTranscript(errorText('service-not-allowed'), '');
        return false;
      }
      return true;
    }

    function cancel() {
      handled = true;
      stopRecognition();
      finishListening();
      setState('idle', '智能语音');
      closeBar();
    }
    function done() {
      if (finalText.trim()) {
        stopRecognition(); finishListening();
        setState('idle', '听到了');
        deliver(finalText);
        setTimeout(closeBar, 650);
      } else {
        stopRecognition(); finishListening();
        setState('idle', '智能语音');
        closeBar();
      }
    }
    function toggle() { return listening ? (done(), false) : start(); }

    mic.onclick = toggle;
    bar.querySelectorAll('[data-voice-act]').forEach(btn => {
      btn.onclick = () => {
        const act = btn.dataset.voiceAct;
        if (act === 'cancel') cancel();
        else if (act === 'done') done();
        else if (act === 'settings') { openBar(); setEl.classList.toggle('open'); }
      };
    });
    function renderSettings() {
      bar.querySelectorAll('[data-voice-lang]').forEach(b => {
        const on = b.dataset.voiceLang === prefs.lang;
        b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
      });
      bar.querySelectorAll('[data-voice-toggle]').forEach(b => {
        const k = b.dataset.voiceToggle, on = !!prefs[k];
        b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
        b.textContent = (k === 'autoSend' ? '说完自动发送 ' : '大脑回复朗读 ') + (on ? '开' : '关');
      });
    }
    bar.querySelectorAll('[data-voice-lang]').forEach(b => {
      b.onclick = () => {
        prefs = savePrefs(storage, { ...prefs, lang: b.dataset.voiceLang });
        renderSettings();
      };
    });
    bar.querySelectorAll('[data-voice-toggle]').forEach(b => {
      b.onclick = () => {
        const k = b.dataset.voiceToggle;
        prefs = savePrefs(storage, { ...prefs, [k]: !prefs[k] });
        renderSettings();
        if (k === 'readAloud' && !prefs.readAloud) speakStop();
      };
    });

    const synth = opts.synth || (win && win.speechSynthesis) || null;
    function speak(text) {
      const t = String(text || '').replace(/^🧠我的大脑/, '').trim();
      if (!t || !synth || typeof synth.speak !== 'function') return false;
      try {
        synth.cancel();
        const u = opts.utteranceFactory ? opts.utteranceFactory(t)
          : new win.SpeechSynthesisUtterance(t);
        u.lang = prefs.lang;
        synth.speak(u);
        return true;
      } catch (e) { return false; }
    }
    function speakStop() {
      try { if (synth) synth.cancel(); } catch (e) { /* noop */ }
    }
    let observer = null;
    if (chat && win && win.MutationObserver) {
      observer = new win.MutationObserver(muts => {
        if (!prefs.readAloud) return;
        for (const m of muts) for (const n of m.addedNodes) {
          if (n.nodeType === 1 && n.classList &&
              n.classList.contains('msg') && n.classList.contains('brain')) {
            speak(n.textContent);
          }
        }
      });
      observer.observe(chat, { childList: true });
    }

    setState('idle', '智能语音');
    return {
      start, cancel, done, toggle, speak, speakStop,
      prefs: () => ({ ...prefs }),
      isListening: () => listening,
      /* Proof/test seam: feed a transcript as recognition would. */
      simulate: (text, isFinal) => {
        openBar(); handled = false;
        if (isFinal === false) {
          setState('listening', '正在听…');
          showTranscript('', text);
          return true;
        }
        finalText = String(text || '');
        showTranscript(finalText, '');
        setState('idle', '听到了');
        return deliver(finalText);
      },
      unbind: () => {
        cancel();
        if (observer) observer.disconnect();
        mic.remove(); bar.remove(); style.remove();
        const chip = dock && dock.querySelector('[data-voice-chip]');
        if (chip) chip.remove();
      }
    };
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => bindSmartVoice(document));
    } else bindSmartVoice(document);
  }

  return { LANGS, DEFAULTS, normalizePrefs, loadPrefs, savePrefs,
           errorText, cssText, barHTML, bindSmartVoice };
});
