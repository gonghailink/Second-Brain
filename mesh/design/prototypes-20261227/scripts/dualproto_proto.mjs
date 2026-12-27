// 双协议单框样机识别纯函数 (2026-12-27 S4) — 无网络, 不存整 Key, 只留 7 字符前缀
// 定版: Claude 原生 + OpenAI 兼容单框, placeholder 框内提示, 粘贴即识别,
// 认不出选类型不猜, 冲突点名确认, 整 Key 只留用户层, 开关默认关, 保存≠启用。
export const KEY_PLACEHOLDER = '填 Claude / OpenAI 的 Key，系统自动识别';
export const SWITCH_DEFAULT = 'off'; // 会员开关默认关 fail-closed, 保存不启用
export const PREFIX_LEN = 7;

export function label(p) {
  return p === 'claude-native' ? 'Claude 原生协议'
    : p === 'openai-compatible' ? 'OpenAI 兼容协议' : '';
}

// 四态: recognized / unknown / conflict / empty。协议未知 fail-closed, 不猜、不自动换边。
export function detectProtocol(rawKey, modelName = '') {
  const key = (rawKey || '').trim();
  if (!key) return { state: 'empty', protocol: null, prefix: '', hint: '' };
  const prefix = key.slice(0, PREFIX_LEN); // 只留前缀, 整 Key 不登记/不进总线/不进日志
  let protocol = null;
  if (/^sk-ant-/.test(key)) protocol = 'claude-native';
  else if (/^sk-(proj-|svcacct-|live-|test-)?[A-Za-z0-9]/.test(key)) protocol = 'openai-compatible';
  const m = (modelName || '').toLowerCase();
  const modelProto = /claude/.test(m) ? 'claude-native'
    : /(gpt|o[134]|chatgpt)/.test(m) ? 'openai-compatible' : null;
  if (protocol && modelProto && protocol !== modelProto) {
    return { state: 'conflict', protocol, prefix,
      hint: `信号冲突：Key 看起来是${label(protocol)}，但模型名像${label(modelProto)}，请点名确认选哪个` };
  }
  if (protocol) return { state: 'recognized', protocol, prefix, hint: `已识别：${label(protocol)}` };
  return { state: 'unknown', protocol: null, prefix, hint: '认不出这个 Key 的协议，请选模型类型（不猜）' };
}

// 保存门控: recognized 直接可存; unknown/conflict 须用户单选确认; empty 不保存。
export function canSave(result, chosenProtocol = null) {
  if (!result || result.state === 'empty') return false;
  if (result.state === 'recognized') return true;
  return chosenProtocol === 'claude-native' || chosenProtocol === 'openai-compatible';
}

export function effectiveProtocol(result, chosenProtocol = null) {
  if (!canSave(result, chosenProtocol)) return null;
  return result.state === 'recognized' ? result.protocol : chosenProtocol;
}

// 审计/登记记录: 只带前缀+protocol+开关, 永不带整 Key。
export function auditRecord(result, chosenProtocol = null) {
  return {
    prefix: result ? result.prefix : '',
    protocol: effectiveProtocol(result, chosenProtocol),
    state: result ? result.state : 'empty',
    switch: SWITCH_DEFAULT,
    sellable: 0,
  };
}

// ---- 自测 (node dualproto_proto.mjs --selftest), 全部假 Key, 不收真 Key ----
if (process.argv[1] && import.meta.url === `file://${process.argv[1]}`) {
  let pass = 0, fail = 0;
  const eq = (name, got, want) => {
    if (got === want) { pass++; } else { fail++; console.log(`FAIL ${name}: got=${got} want=${want}`); }
  };
  const fakeClaude = 'sk-ant-FAKEFAKEFAKE0001';
  const fakeOpenAI = 'sk-proj-FAKEFAKEFAKE0002';
  const fakeUnknown = 'zz-FAKEFAKEFAKE0003';

  const r1 = detectProtocol(fakeClaude);
  eq('claude.state', r1.state, 'recognized');
  eq('claude.protocol', r1.protocol, 'claude-native');
  eq('claude.prefix', r1.prefix, 'sk-ant-');
  eq('claude.canSave', canSave(r1), true);

  const r2 = detectProtocol(fakeOpenAI, 'gpt-5');
  eq('openai.state', r2.state, 'recognized');
  eq('openai.protocol', r2.protocol, 'openai-compatible');
  eq('openai.prefixLen', r2.prefix.length, 7);

  const r3 = detectProtocol(fakeUnknown);
  eq('unknown.state', r3.state, 'unknown');
  eq('unknown.protocol', r3.protocol, null);
  eq('unknown.canSaveNoChoice', canSave(r3), false);
  eq('unknown.canSaveChoice', canSave(r3, 'claude-native'), true);
  eq('unknown.effective', effectiveProtocol(r3, 'openai-compatible'), 'openai-compatible');

  const r4 = detectProtocol(fakeClaude, 'gpt-5');
  eq('conflict.state', r4.state, 'conflict');
  eq('conflict.hintNamesBoth', r4.hint.includes('Claude') && r4.hint.includes('OpenAI'), true);
  eq('conflict.canSaveNoChoice', canSave(r4), false);
  eq('conflict.canSaveChoice', canSave(r4, 'claude-native'), true);

  const r5 = detectProtocol('   ');
  eq('empty.state', r5.state, 'empty');
  eq('empty.canSave', canSave(r5, 'claude-native'), false);

  // 前缀不泄整 Key: 审计记录序列化不得含任一假 Key 全文, 前缀恰 7 字符
  const audit = JSON.stringify([auditRecord(r1), auditRecord(r2), auditRecord(r3, 'claude-native')]);
  eq('audit.noFullClaudeKey', audit.includes(fakeClaude), false);
  eq('audit.noFullOpenAIKey', audit.includes(fakeOpenAI), false);
  eq('audit.noFullUnknownKey', audit.includes(fakeUnknown), false);
  eq('audit.switchDefaultOff', auditRecord(r1).switch, 'off');
  eq('switchDefault', SWITCH_DEFAULT, 'off');
  eq('placeholder', KEY_PLACEHOLDER, '填 Claude / OpenAI 的 Key，系统自动识别');

  console.log(`selftest ${fail === 0 ? 'ok' : 'FAIL'} pass=${pass} fail=${fail} states=4 prefixLen=${PREFIX_LEN} switch=${SWITCH_DEFAULT} sellable=0`);
  process.exit(fail === 0 ? 0 : 1);
}
