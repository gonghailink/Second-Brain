// One input for both halves of the product.
//
// Recall and Remember were separate tabs because they are separate verbs, but
// nobody arrives at their own brain thinking "I am now in capture mode" — they
// arrive with a sentence. The sentence itself says which verb it is, most of
// the time, and this reads that intent and shows its guess before acting on it.
//
// SHOWING the guess is the whole design. Getting it wrong silently is
// asymmetric: a question stored as a memory is junk in the brain forever, while
// a memory searched instead of stored is a strange answer and nothing lost. So
// the mode is always visible and always one tap from being overridden — a
// prediction the user can veto, never a guess acted on behind their back.

/** 'ask' | 'remember' | 'operate' — null until enough to judge. */
let homeMode = null
/** Set once the user overrides, after which typing never changes it back. */
let homeModeLocked = false

// ── Capture layer (team edition) ──────────────────────────────────────────
// null/"" = Auto: no workspace in the request body, so the member's configured
// default decides. The dropdown only exists on team brains — /health says so
// and checkVectorize() reveals it; solo brains never see layer UI anywhere.

/** { defaultShare, orgDefault, effectiveDefault } from GET /team/me, or null
 * before it has answered (or on a solo brain, where it is never fetched). */
let captureDefault = null

function onHomeLayerChange(value) {
  homeLayer = value || null
  renderCaptureHint()
}

/** GET /team/me tells the composer what Auto will resolve to, and whose choice
 * that is — the member's own, or the org's fallback. Failure (offline, an
 * older Worker, a non-ok status) clears the hint rather than showing a stale
 * or guessed one. */
async function loadCaptureDefault() {
  try {
    const res = await fetch(`${WORKER_URL}/team/me`, { headers: { Authorization: `Bearer ${AUTH_TOKEN}` } })
    if (!res.ok) throw new Error(String(res.status))
    const data = await res.json()
    const p = data.profile || {}
    captureDefault = { defaultShare: p.defaultShare, orgDefault: p.orgDefault, effectiveDefault: p.effectiveDefault }
  } catch {
    captureDefault = null
  }
  renderCaptureHint()
}

/**
 * Writes #home-layer-hint. Exhaustive table (a defaultShare that disagrees
 * with effectiveDefault cannot occur — the server computes one from the
 * other):
 *
 *   homeLayer | effectiveDefault | defaultShare | key
 *   null      | personal         | 'personal'   | autoPersonalYours
 *   null      | personal         | ''           | autoPersonalOrg
 *   null      | company          | 'company'    | autoSharedYours
 *   null      | company          | ''           | autoSharedOrg
 *   'personal'| —                | —            | pinnedPersonal
 *   'company' | —                | —            | pinnedShared
 *
 * The four Auto rows are chosen by captureDefaultKey() in utils.js rather than
 * inline, because the Team screen's own readout (js/team.js) has to reach the
 * same answer from the same profile and there must be exactly one table.
 */
function renderCaptureHint() {
  const el = document.getElementById('home-layer-hint')
  // A branch rather than an early return, because the coach mark below has to
  // run on BOTH paths — including the solo one, where its job is to hide.
  if (el) {
    if (!TEAM_MODE || captureDefault === null) {
      el.style.display = 'none'
      el.textContent = ''
    } else {
      let key
      if (homeLayer === 'personal') key = 'home.pinnedPersonal'
      else if (homeLayer === 'company') key = 'home.pinnedShared'
      else key = captureDefaultKey(captureDefault)
      el.style.display = ''
      el.textContent = t(key)
    }
  }
  renderComposerCoach()
}

/**
 * At most one coach mark at a time, in a fixed order: what "shared" means, and
 * then — only once that has been dismissed — what "Auto" resolves to.
 *
 * Two callouts stacked under a one-line composer is a wall, and the second one
 * is only legible to someone who has already accepted the first: an "Auto"
 * that resolves to a layer presupposes that there is a team layer at all.
 *
 * When both have been dismissed the second call's own coachDismissed check
 * hides the container — that third state is the primitive's, not this
 * function's, which is also why the !TEAM_MODE case needs no branch here.
 */
function renderComposerCoach() {
  // The primitive gates on TEAM_MODE too, but it is restated here because
  // choosing WHICH of the two marks is due means consulting the dismissal
  // record — and coach.js's guarantee is that a solo brain does not so much as
  // read that key. Leaning on the primitive alone would read it on every
  // renderCaptureHint() and quietly falsify the claim. A null copy is the
  // primitive's own hide branch, so this still states both branches.
  if (!TEAM_MODE) {
    renderCoachMark('coach-home', 'shared', null)
    return
  }
  if (!coachDismissed('shared')) {
    renderCoachMark('coach-home', 'shared', { title: t('coach.sharedTitle'), body: t('coach.sharedBody') })
    return
  }
  // The second mark points at the hint line directly — "the line above says
  // where it lands and whose setting decides that" — so it waits for that
  // line to exist. When /team/me
  // has not answered, renderCaptureHint has just emptied it, and a callout
  // referring to a sentence that is not on screen is worse than no callout.
  // Handing the primitive a null copy is its own hide branch, so this needs no
  // second code path.
  renderCoachMark(
    'coach-home',
    'auto',
    captureDefault === null ? null : { title: t('coach.autoTitle'), body: t('coach.autoBody') },
  )
}

/** /health reports whether more than one member exists; solo brains never see layer UI. */
async function maybeRevealHomeLayer(health) {
  TEAM_MODE = !!(health && health.team)
  // Every layer control states both branches: the flag is the single source of
  // truth, so a re-probe can always correct a stale reveal.
  const wrap = document.getElementById('home-layer-wrap')
  if (wrap) wrap.style.display = TEAM_MODE ? '' : 'none'
  // Both branches: a brain that stops being a team drops the hint rather than
  // leaving it to describe a policy that no longer applies to anyone.
  if (TEAM_MODE) await loadCaptureDefault()
  else renderCaptureHint()
}

/** Leading words that make a sentence a question even without a question mark. */
const ASK_OPENERS_EN =
  /^(who|what|when|where|why|how|which|whose|did|do|does|is|are|was|were|can|could|should|would|will|have|has|had|am|tell me|show me|find|search|remind me what|list)\b/i
/** Italian interrogatives only — statement starters like ho/sono/devo are excluded. */
const ASK_OPENERS_IT =
  /^(chi|cosa|quando|dove|perché|perche|come|quale|quali|di chi|può|puoi|posso|possono|dovrei|vorrei|dimmi|mostrami|trova|cerca|elenca)\b/i
/**
 * Spanish. An opening "¿" is enough on its own. "cuando", "donde", "como" and
 * "que" count only with their accent, because without it they also start
 * statements ("Cuando llegue Ana…"). Ends on a lookahead rather than \b, which
 * never matches after an accented letter ("qué").
 */
const ASK_OPENERS_ES =
  /^(¿|(qué|quién|quiénes|cuándo|dónde|cómo|cuál|cuáles|cuánto|cuánta|cuántos|cuántas|por qué|por que|puedes|podrías|dime|muéstrame|muestrame|enséñame|enseñame|busca|encuentra)(?=[\s,.:;]|$))/i

const ASK_OPENERS = { en: ASK_OPENERS_EN, it: ASK_OPENERS_IT, es: ASK_OPENERS_ES }

function askOpenersForLocale() {
  return ASK_OPENERS[getLocale()] || ASK_OPENERS_EN
}

/**
 * Read the sentence, not the user's mind.
 *
 * Ordered by how strong the signal is. A trailing question mark is the closest
 * thing to certainty; an interrogative opener is nearly as good. Everything
 * else is a memory, because that is the safer default on a tie: an unwanted
 * search costs a moment, an unwanted memory costs a cleanup.
 */
// Chinese intent signals (the helmsman types Chinese; without these a
// Chinese question with no '?' was stored as a memory — the asymmetric
// error the header comment warns about). Explicit capture verbs win
// first, then question shape: full-width ？, sentence-final 吗/呢, or a
// question word anywhere. '提醒我' is capture only when no question
// word follows it ('提醒我明天开会' vs '提醒我昨天说了什么').
const ZH_REMEMBER_OPENERS = /^(记住|记一下|记下|记下来|备忘|待办|提醒我(?!.*(什么|怎么|为什么|谁|哪|几|多少|吗|？|\?)))/
const ZH_ASK_SIGNAL = /(？|吗[。！!]?$|呢[。！!]?$|什么|怎么|为什么|为何|谁|哪里|哪个|哪天|几时|几点|多少|什么时候|有没有|是不是|能不能|可不可以|行不行)/


// ── Operate intent (驾驶舱操作进一框) ────────────────────────────────
// Third verb in the one box: cockpit operations the user can already do
// by tapping (open a column, switch the twelve charts). WHITELIST ONLY:
// navigation + chart switch. Money, orders, deletion, closing features
// never parse as operate — they stay ask/remember, never executed from
// a sentence. The mode label shows "will operate" before submit, same
// veto design as ask/remember.
const HOME_OPERATE_CHARTS = [
  ['折线图', 'line', '折线'], ['柱状图', 'bar', '柱状'], ['环图', 'ring', '环图'],
  ['散点图', 'scatter', '散点'], ['热力图', 'heatmap', '热力'],
  ['K线图', 'candlestick', 'K线'], ['K线', 'candlestick', 'K线'],
  ['八维雷达图', 'bazi_radar', '八维雷达'], ['八维雷达', 'bazi_radar', '八维雷达'],
  ['桑基图', 'sankey', '桑基'], ['地图热区', 'map_heat', '地图热区'],
  ['关系网络图', 'network', '关系网络'], ['关系网络', 'network', '关系网络'],
  ['日历热力图', 'calendar_heat', '日历热力'], ['日历热力', 'calendar_heat', '日历热力'],
  ['漏斗图', 'funnel', '漏斗'],
  ['折线', 'line', '折线'], ['柱状', 'bar', '柱状'], ['散点', 'scatter', '散点'],
  ['热力', 'heatmap', '热力'], ['桑基', 'sankey', '桑基'], ['漏斗', 'funnel', '漏斗'],
]
const HOME_OPERATE_SECTIONS = [
  [/线图|图表|chart/i, 'cockpit-chart-section', '线图'],
  [/我的订单|订单|orders?/i, 'cockpit-membership-orders', '我的订单'],
  [/会员套餐|套餐|会员|membership/i, 'cockpit-membership-packages-wrap', '会员套餐'],
  [/双头像|头像|avatars?/i, 'cockpit-avatars-wrap', '双头像'],
]
const HOME_OPERATE_OPEN = /^(打开|去看|看看|看一下|显示|进入|open|show|go to)\s*/i
const HOME_OPERATE_SWITCH = /^(切到|切换到|切换|换成|换到|switch to|change to)\s*/i

function detectHomeOperate(text) {
  const s = String(text || '').trim()
  if (!s || ZH_ASK_SIGNAL.test(s) || s.endsWith('?')) return null
  const sw = s.match(HOME_OPERATE_SWITCH)
  if (sw) {
    const rest = s.slice(sw[0].length)
    for (const [name, chart, label] of HOME_OPERATE_CHARTS) {
      if (rest.startsWith(name)) return { action: 'chart', chart, label }
    }
    return null
  }
  const op = s.match(HOME_OPERATE_OPEN)
  if (op) {
    const rest = s.slice(op[0].length)
    for (const [re, target, label] of HOME_OPERATE_SECTIONS) {
      if (re.test(rest)) return { action: 'scroll', target, label }
    }
  }
  return null
}

/** Execute a whitelisted operate action against real DOM elements.
 *  Fail-closed: missing element or unknown action returns false and
 *  touches nothing — never fake success. */
function runHomeOperate(op, doc) {
  const d = doc || (typeof document !== 'undefined' ? document : null)
  if (!op || !d) return false
  if (op.action === 'scroll') {
    const el = d.getElementById(op.target)
    if (!el || typeof el.scrollIntoView !== 'function') return false
    el.scrollIntoView({ behavior: 'smooth' })
    return true
  }
  if (op.action === 'chart') {
    const btn = d.querySelector('[data-chart="' + op.chart + '"]')
    if (!btn || typeof btn.click !== 'function') return false
    btn.click()
    return true
  }
  return false
}

function detectHomeMode(text) {
  const s = String(text || '').trim()
  if (!s) return null
  if (s.endsWith('?')) return 'ask'
  if (ZH_REMEMBER_OPENERS.test(s)) return 'remember'
  if (ZH_ASK_SIGNAL.test(s)) return 'ask'
  if (detectHomeOperate(s)) return 'operate'
  if (askOpenersForLocale().test(s)) return 'ask'
  // "remember that…" / "note:" are explicit the other way.
  if (/^(remind me to|ricordami di|remember|note|todo|log|ricorda|nota|promemoria|registra)\b/i.test(s))
    return 'remember'
  return 'remember'
}

function applyHomeMode(mode) {
  homeMode = mode
  const btn = document.getElementById('home-mode')
  const label = document.getElementById('home-mode-label')
  if (!btn || !label) return
  const asking = mode === 'ask'
  label.textContent =
    mode === 'operate' ? t('home.willOperate') : asking ? t('home.willSearch') : t('home.willRemember')
  btn.classList.toggle('home-mode--remember', mode === 'remember')
  btn.classList.toggle('home-mode--operate', mode === 'operate')
  btn.style.visibility = mode ? 'visible' : 'hidden'
}

function onHomeInput(el) {
  autoResize(el)
  if (homeModeLocked) return
  applyHomeMode(detectHomeMode(el.value))
}

/** The override. Locks the mode so the next keystroke does not undo the choice. */
function toggleHomeMode() {
  homeModeLocked = true
  // Manual override is binary ask/remember (the button's own title).
  // 'operate' is detection-only: cycling into it by hand would trap a
  // non-whitelisted sentence in a mode that executes nothing. Toggling
  // away from a detected operate vetoes execution into ask.
  applyHomeMode(homeMode === 'ask' ? 'remember' : 'ask')
}

/**
 * Set the mode from elsewhere and hold it — for callers that already know which
 * verb the user is here for, so an empty field does not read as "will remember"
 * only to flip on the first typed word.
 */
function lockHomeMode(mode) {
  homeModeLocked = true
  applyHomeMode(mode)
}

function handleHomeKey(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    submitHome()
  }
}

/**
 * Hand the sentence to whichever half of the app owns it.
 *
 * Asking leaves home behind and becomes the conversation; remembering keeps
 * you here, because capture is a thing you do repeatedly and being thrown into
 * another view each time would be hostile.
 */
async function submitHome() {
  const field = document.getElementById('home-field')
  const text = field.value.trim()
  if (!text) return
  const mode = homeMode || detectHomeMode(text) || 'remember'

  if (mode === 'operate') {
    const op = detectHomeOperate(text)
    const receipts = document.getElementById('home-more')
    if (op && runHomeOperate(op)) {
      field.value = ''
      autoResize(field)
      if (receipts) {
        receipts.innerHTML = `<div class="receipt"><div class="receipt-headline"><span class="receipt-dot"></span>${escHtml(op.label)}</div></div>`
      }
    } else if (receipts) {
      // Not a whitelisted operation, or its target is not on the page:
      // keep the text, say so, execute nothing.
      receipts.innerHTML = `<p class="inline-error">${escHtml(t('home.willOperate'))}：${escHtml(text)}</p>`
    }
    return
  }

  if (mode === 'ask') {
    field.value = ''
    autoResize(field)
    leaveHome()
    const input = document.getElementById('recall-input')
    input.value = text
    sendRecall()
    return
  }

  // Capture in place, with the receipt that was the deleted Remember tab's one
  // good idea (captureReceipt, still in remember.js).
  field.disabled = true
  const receipts = document.getElementById('home-more')
  try {
    // The Worker distinguishes hashtags from URL fragments, Markdown links
    // and code, and keeps any tags over the limit in the text.
    const tags = []
    const result = await apiCapture(text, tags, 'web-ui', homeLayer, selectedComposerProject())
    // Rejected before anything is cleared: the too-large reply promises "your
    // text is still here", so the field keeps it exactly like a network
    // failure below does, and this is not a receipt (nothing was stored).
    if (result && result.ok === false && result.error === 'too_large') {
      // Not .receipt/.receipt-headline: that pairing is set in the dashboard's
      // monospace receipt font, right for a short status word like "stored to
      // brain" and wrong for a full sentence, which read like a debug log.
      // The same inline-error treatment settings' save error uses instead.
      receipts.innerHTML = `<p class="inline-error">${escHtml(t('home.tooLong'))}</p>`
      return
    }
    // A duplicate is acknowledged with ok:false. Other refusals (including
    // daily_limit) must leave the draft in place, just like a network error.
    if (result?.ok !== true && result?.duplicate !== true) throw new Error('Capture rejected')
    field.value = ''
    autoResize(field)
    if (result.duplicate) {
      receipts.innerHTML = `<div class="receipt"><div class="receipt-headline"><span class="receipt-dot"></span>${escHtml(t('home.receiptAlreadyKept'))}</div><div class="receipt-note">${escHtml(t('home.receiptAlreadyKeptNote'))}</div></div>`
    } else {
      receipts.innerHTML = ''
      receipts.appendChild(captureReceipt(result, tags))
      // A merge or replacement returns the existing memory's id. Forgetting
      // it would trash the original too. Only a new memory has no prior version.
      if (result.id && (result.action === 'merged' || result.action === 'replaced')) {
        undoToast(t('undo.saved'), result.id, {
          onUndone: () => notifyMemoryRestored(result.id),
          onOpen: openValidityLink,
        })
      } else if (result.id && typeof showToast === 'function') {
        showToast(t('undo.saved'), {
          action: t('history.undo'),
          onAction: async () => {
            try {
              const res = await fetch(`${WORKER_URL}/forget`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${AUTH_TOKEN}` },
                body: JSON.stringify({ id: result.id }),
              })
              const data = await res.json()
              if (!res.ok || !data.ok) throw new Error(data.error || t('team.actionFailed'))
              showToast(data.trash === false ? t('memories.forgetHardDeleted') : t('undo.trashed'))
              refreshAll()
            } catch (e) {
              showToast(e.message || t('team.actionFailed'))
            }
          },
        })
      }
    }
    // Outside the try: a refresh hiccup must never rewrite a successful
    // capture's receipt as "could not save" — that lie cost a user trust once.
    Promise.resolve(refreshAll()).catch((e) => console.error('refresh after capture failed:', e))
  } catch {
    receipts.innerHTML = `<div class="receipt"><div class="receipt-headline"><span class="receipt-dot"></span>${escHtml(t('home.receiptCouldNotSave'))}</div><div class="receipt-note">${escHtml(t('home.receiptCouldNotSaveNote'))}</div></div>`
  } finally {
    field.disabled = false
    field.focus()
  }
}

/** Home gives way to the conversation, and the brief and board go with it. */
function leaveHome() {
  // Without dropping this class the old input bar stays hidden and the
  // conversation has nothing to type into.
  const screen = document.getElementById('screen-home')
  if (screen) screen.classList.remove('home-visible')
  const home = document.getElementById('home')
  if (home) home.style.display = 'none'
  const brief = document.getElementById('brief')
  if (brief) brief.style.display = 'none'
  const boardTiles = document.getElementById('board-tiles')
  if (boardTiles) boardTiles.style.display = 'none'
  const board = document.getElementById('board')
  if (board) board.style.display = 'none'
}

/**
 * And back again. A conversation is a state home enters, not a place the user
 * travels to, so it needs an exit — before this, asking one question replaced
 * home for the rest of the session and the only way back was pressing the tab
 * you were already on.
 */
function returnHome() {
  const screen = document.getElementById('screen-home')
  if (screen) screen.classList.add('home-visible')
  const home = document.getElementById('home')
  if (home) home.style.display = ''
  const boardTiles = document.getElementById('board-tiles')
  if (boardTiles) boardTiles.style.display = ''
  const board = document.getElementById('board')
  if (board) board.style.display = ''

  // A fresh start, so the field makes no claim about a sentence nobody has
  // written yet — coming back from a question otherwise left "will search"
  // sitting under an empty box, and any earlier override still in force.
  homeModeLocked = false
  applyHomeMode(null)
  // Re-rendered rather than merely re-shown: the brief may have gone stale
  // while the conversation was on top of it.
  if (typeof briefData !== 'undefined' && briefData) {
    renderHome(briefData)
    renderBrief(briefData)
  }
}

/**
 * The greeting. Time of day is reliable and never wrong about you, which is
 * what a greeting has to be — a brain-derived line ("you have been on signpath
 * all week") is more charming and occasionally says something false about how
 * someone spent their week.
 */
function greetingFor(date) {
  const h = date.getHours()
  if (h < 5) return t('home.greetingStillUp')
  if (h < 12) return t('home.greetingMorning')
  if (h < 17) return t('home.greetingAfternoon')
  if (h < 22) return t('home.greetingEvening')
  return t('home.greetingLate')
}

/** Fills the greeting and the one number worth putting above the input. */
function renderHome(data) {
  const greet = document.getElementById('home-greeting')
  if (greet) greet.textContent = greetingFor(new Date())

  const sub = document.getElementById('home-sub')
  if (sub && data) {
    const bits = []
    if (data.total)
      bits.push(tPlural('home.subMemory', data.total, { n: formatNumberUI(data.total) }))
    // Summed from the activity strip rather than reusing `captured`, which is a
    // 48-hour count and would have been labelled "this week" incorrectly.
    const week = (data.activity || []).slice(-7).reduce((n, d) => n + (d.count || 0), 0)
    if (week) bits.push(t('home.subThisWeek', { n: formatNumberUI(week) }))
    sub.textContent = bits.join(' · ')
  }

  const topics = document.getElementById('home-topics')
  if (topics && data && (data.topics || []).length) {
    // What you could ask, drawn from what you have actually been writing about.
    topics.innerHTML = data.topics
      .filter((t) => !isSystemTag(t.tag))
      .slice(0, 4)
      .map(
        (t) =>
          `<button class="topic-chip" onclick="askAbout('${escAttr(t.tag)}')">${escHtml(t.tag)}<span>${t.count}</span></button>`,
      )
      .join('')
  }
}

function askAbout(tag) {
  leaveHome()
  const input = document.getElementById('recall-input')
  input.value = t('home.askAbout', { tag })
  sendRecall()
}
