// Letter schema gate (CMD20261223010 refill line): a mesh letter must carry
// the required fields, a known switch word, and an id whose date matches
// ts_bj, before send-letter writes it. Prevents misfiled letters (id date
// vs folder date drift) and same-number overwrites going unnoticed.
export const SWITCH_WORDS = ['开工', '点火', '放行', '接上', '销账', '交付', '心跳', '敲门', '卡点', '异常'];
// Seq is 3 digits normally, 4 on heavy days (e.g. CMD202612220161).
const ID_RE = /^(LIUDI|CMD)(\d{4})(\d{2})(\d{2})(\d{3,4})$/;
const REQUIRED = ['id', 'from_member', 'to', 'title', 'body', 'switch_word', 'ts_bj'];

export function validateLetter(letter) {
  if (!letter || typeof letter !== 'object') return { ok: false, reason: 'not-an-object' };
  for (const field of REQUIRED) {
    if (typeof letter[field] !== 'string' || letter[field].trim() === '') {
      return { ok: false, reason: `missing-field:${field}` };
    }
  }
  const m = letter.id.match(ID_RE);
  if (!m) return { ok: false, reason: 'bad-id-format' };
  const idDate = `${m[2]}-${m[3]}-${m[4]}`;
  if (letter.ts_bj.slice(0, 10) !== idDate) return { ok: false, reason: 'id-date-ts-mismatch' };
  if (!SWITCH_WORDS.includes(letter.switch_word)) return { ok: false, reason: 'unknown-switch-word' };
  if (letter.reply_to != null && !ID_RE.test(letter.reply_to)) return { ok: false, reason: 'bad-reply-to-format' };
  if (letter.ledger_hint != null && letter.ledger_hint !== `${m[1]}${m[5]}`) {
    return { ok: false, reason: 'ledger-hint-mismatch' };
  }
  return { ok: true, reason: 'schema-ok' };
}
