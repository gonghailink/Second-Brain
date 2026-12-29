import type { Env } from "../env";
import { DEFAULTS, type Config } from "../config";
import { EMBEDDING_MODEL } from "../constants";

// Brain blueprint body19: body11 honoured any clean non-negative integer,
// but an oversized value (a few extra zeros typed into the var) pushes the
// pending cutoff so far into the past that no row ever becomes eligible —
// brain write stalls silently, the mirror image of the negative bypass.
// Number() also accepted non-decimal shapes ("1e9", "0x10", "+60000") the
// "clean integer" contract never meant. Only a plain decimal integer up to
// one hour (12x the default, wide headroom for any real tuning) is honoured;
// anything else is the default.
export const MAX_GRACE_MS = 3600000;

export function graceMs(env: Env): number {
  // Brain blueprint body11: parseInt(...) || default swallowed an explicit
  // "0" (tests/eval set it to mean no grace) back to five minutes, let a
  // negative value push the cutoff into the future (every pending row
  // eligible at once, grace bypassed), and read "60000ms" as 60000. Only a
  // clean non-negative integer is honoured; anything else is the default.
  const raw = env.VECTORIZE_GRACE_MS?.trim();
  if (!raw || !/^\d+$/.test(raw)) return 300000;
  const parsed = Number(raw);
  return parsed <= MAX_GRACE_MS ? parsed : 300000;
}

/**
 * Workers AI streams two different answer shapes depending on model lineage.
 * Llama-family models (the shipped default) put the text directly on
 * `response`. OpenAI-lineage models (`@cf/openai/gpt-oss-*`) stream an
 * OpenAI-style chat-completion delta instead, under `choices[0].delta.content`
 * — and the reasoning ones in that family emit chain-of-thought first, as
 * `delta.reasoning` / `delta.reasoning_content`, before any `delta.content`.
 * That chain-of-thought is deliberately never returned here: every caller of
 * `readStreamText` treats the result as the answer — JSON.parse'ing it or
 * feeding it straight into a digest — not as reasoning prose.
 *
 * POST /chat (src/routes/recall.ts) is the one caller that does NOT go
 * through `readStreamText` — it streams the raw Workers AI response
 * straight to the browser, so public/js/recall.js hand-mirrors this exact
 * function (extractChatChunkText) and the buffering below it. Keep the two
 * in sync: a change here is a prompt to check there, and vice versa.
 */
// Brain blueprint body16: OpenAI-compatible upstreams may carry the answer
// as content parts ([{type:"text",text:"..."}]) instead of a plain string,
// on both the streamed delta and the buffered message. Dropping that shape
// misread a real answer as blank (fail-closed "no message content") and
// burned the call. Only text parts join the answer; refusal/tool parts and
// non-string text never do, so a parts array with no text stays blank.
function contentText(content: any): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  let out = "";
  for (const part of content) {
    if (typeof part === "string") out += part;
    else if ((part?.type === "text" || part?.type === "output_text") && typeof part.text === "string") out += part.text;
  }
  return out;
}

// Brain blueprint body103: body99 fatal-decodes the stream/response
// BYTES, but a JSON "\ud800" escape is valid ASCII bytes that parse
// into a lone surrogate in the answer text — every downstream
// UTF-8 encode (storage, digest, JSON response) silently rewrites
// it to U+FFFD, altering the finished answer exactly as body99's
// replacement decoding did. Gate the ASSEMBLED text (a surrogate
// pair legitimately split across two stream chunks reassembles
// first); a still-lone surrogate fails closed on both chat faces.
function hasLoneSurrogate(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = text.charCodeAt(i + 1);
      if (!(next >= 0xdc00 && next <= 0xdfff)) return true;
      i++;
    } else if (code >= 0xdc00 && code <= 0xdfff) return true;
  }
  return false;
}

function extractChunkText(d: any): string {
  // Brain blueprint body8: upstream chunk fields are untrusted shapes; a
  // non-string response (number/object) must not be coerced into the answer.
  if (typeof d?.response === "string" && d.response) return d.response;
  return contentText(d?.choices?.[0]?.delta?.content);
}

// Brain blueprint body13: "length" is not the only incomplete ending.
// content_filter / tool_calls / function_call / error finish reasons and a
// mid-stream error payload all mean the text so far is NOT a finished
// answer; only "stop" (or no reason yet) may pass as complete.
// Brain blueprint body63: every face allowed the usage field but never
// read it — a result claiming usage "lots", negative/fractional/string
// token counts, or a total that contradicts prompt+completion beside a
// clean answer/vector batch was digested as complete, the upstream's own
// accounting declaration contradicting itself (the body59 shape /
// body61-62 model identity mirror, on the billing claim). A present
// usage must be an object whose token counts are non-negative integers
// and whose total, when all three are reported, adds up; absent/null
// passes (not every model reports it).
function invalidUsage(u: any): boolean {
  if (u === undefined || u === null) return false;
  if (typeof u !== "object" || Array.isArray(u)) return true;
  // Brain blueprint body70: body63/65 gated the known usage counts
  // and their details, but extra fields inside the usage object
  // itself (thinking / citations / a shadow answer / cost) were
  // never read — a second channel hidden in the accounting claim
  // beside a clean answer/vector batch was digested as complete on
  // all four faces. We never request those fields; known shipped
  // usage fields pass, other non-empty extra fields fail closed,
  // empty placeholders pass.
  for (const [k, v] of Object.entries(u)) {
    if (["prompt_tokens", "completion_tokens", "total_tokens", "input_tokens", "output_tokens",
         "prompt_tokens_details", "completion_tokens_details",
         "input_tokens_details", "output_tokens_details"].includes(k)) continue;
    if (v === undefined || v === null || v === "") continue;
    if (Array.isArray(v) && v.length === 0) continue;
    return true;
  }
  for (const k of ["prompt_tokens", "completion_tokens", "total_tokens", "input_tokens", "output_tokens"]) {
    const v = u[k];
    if (v !== undefined && v !== null && (!Number.isInteger(v) || v < 0)) return true;
  }
  const sum = (a: any, b: any, t: any) =>
    Number.isInteger(a) && Number.isInteger(b) && Number.isInteger(t) && a + b !== t;
  if (sum(u.prompt_tokens, u.completion_tokens, u.total_tokens) ||
      sum(u.input_tokens, u.output_tokens, u.total_tokens)) return true;
  // Brain blueprint body65: body63 gated the top-level usage counts,
  // but the detail sub-claims (prompt/completion/input/output
  // *_tokens_details: cached / audio / reasoning / prediction token
  // counts) were never read — a result claiming cached_tokens -1,
  // "3", or 99 of 5 prompt tokens beside a clean answer/vector
  // batch was digested as complete, the upstream's own accounting
  // declaration contradicting itself one level down. A present
  // details claim must be an object whose counts are non-negative
  // integers no larger than their parent count when that is
  // reported; absent/null details and counts pass.
  for (const [detailsKey, parentKey] of [
    ["prompt_tokens_details", "prompt_tokens"],
    ["completion_tokens_details", "completion_tokens"],
    ["input_tokens_details", "input_tokens"],
    ["output_tokens_details", "output_tokens"],
  ] as const) {
    const details = u[detailsKey];
    if (details === undefined || details === null) continue;
    if (typeof details !== "object" || Array.isArray(details)) return true;
    for (const v of Object.values(details)) {
      if (v === undefined || v === null) continue;
      if (!Number.isInteger(v) || (v as number) < 0) return true;
      if (Number.isInteger(u[parentKey]) && (v as number) > u[parentKey]) return true;
    }
  }
  return false;
}

// Brain blueprint body64: body59/61/62/63 gated shape/model/usage
// claims, but every face allowed the identity claims (id / created /
// system_fingerprint) without reading them — a result claiming
// id 42, id "", created "now" or a numeric fingerprint beside a
// clean answer/vector batch was digested as complete, the
// upstream's own identity declaration contradicting itself. A
// present id must be a non-empty string, created a non-negative
// integer epoch, system_fingerprint a string; absent/null passes
// (not every model reports them).
function invalidIdentity(d: any): boolean {
  if (!d || typeof d !== "object") return false;
  // Brain blueprint body76: body64 gated the identity claims' types,
  // but a blank claim still passed — id " " / "a b" / control-carrying,
  // system_fingerprint "" / " " / "fp 1" beside a clean answer or
  // vector batch was digested as complete on all four faces, an
  // identity declaration that names nothing (the body24/25 blank /
  // padded-name mirror, on the identity claim). A present id or
  // fingerprint must be one non-blank token with no whitespace or
  // control characters; absent/null passes.
  // Brain blueprint body78: body64/76/77 gated the identity
  // claims' types, blankness and clock, but a non-ASCII claim
  // still passed — id with a zero-width or fullwidth lookalike,
  // system_fingerprint carrying a bidi override or accented
  // character, beside a clean answer or vector batch was
  // digested as complete on all four faces, an identity
  // declaration no log or index can name literally (the
  // body32/34 non-ASCII mirror, on the identity claim). A
  // present id or fingerprint must be plain ASCII; absent/null
  // passes.
  // Brain blueprint body79: body64/76/77/78 gated the identity
  // claims' types, blankness, clock and charset, but their length
  // was never read — a multi-kilobyte id or fingerprint beside a
  // clean answer or vector batch was digested as complete on all
  // four faces and pinned across batches, an identity declaration
  // no log line or index key can carry (the MAX_MODEL_CHARS mirror,
  // on the identity claim). A present id or fingerprint must fit
  // 256 chars; absent/null passes.
  // Brain blueprint body81: body64/76/77/78/79/80 gated the
  // identity claims' types, blankness, clock, charset and length,
  // but punctuation still passed — id "chatcmpl/123" / "?x=1" /
  // "<...>", system_fingerprint "fp;1" / 'fp"1' beside a clean
  // answer or vector batch was digested as complete on all four
  // faces, an identity declaration that breaks every log line,
  // index key and URL it is pinned into. A present id or
  // fingerprint must be plain [A-Za-z0-9._:-]; absent/null passes.
  // Brain blueprint body82: body81 tightened the identity claims
  // to plain [A-Za-z0-9._:-], but a punctuation-only claim still
  // passed — id "..." / "---", system_fingerprint "___" / ":::"
  // beside a clean answer or vector batch was digested as
  // complete on all four faces, an identity declaration that
  // names nothing while wearing the allowed charset. A present
  // id or fingerprint must carry at least one alphanumeric;
  // absent/null passes.
  const blankClaim = (v: unknown) =>
    typeof v !== "string" || v.length > 256 || !/^[A-Za-z0-9._:-]*[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(v);
  if (d.id !== undefined && d.id !== null && blankClaim(d.id)) return true;
  // Brain blueprint body77: body64/76 gated the identity claims'
  // types and blankness, but created was never read against the
  // clock — a result claiming it was created next week, or with a
  // millisecond epoch (year ~59000) in the seconds field, beside a
  // clean answer or vector batch was digested as complete on all
  // four faces, an identity declaration from the future. A present
  // created must be a non-negative integer epoch no more than a
  // day ahead of now (wide clock-skew headroom); absent/null and
  // past epochs pass.
  // Brain blueprint body80: body77 gated created against the
  // future, but an ancient epoch still passed — created 0 / 2000
  // beside a clean answer or vector batch was digested as a fresh
  // complete result on all four faces, a replayed identity
  // declaration no caller could date. A present created must be
  // no earlier than 2020-01-01; absent/null passes.
  if (d.created !== undefined && d.created !== null &&
      (!Number.isInteger(d.created) || d.created < 1577836800 ||
       d.created > Math.floor(Date.now() / 1000) + 86400)) return true;
  if (d.system_fingerprint !== undefined && d.system_fingerprint !== null && blankClaim(d.system_fingerprint)) return true;
  return false;
}

// Brain blueprint body75: body74 pinned a chat stream's identity
// claims across chunks, but a multi-batch embedMany never reconciled
// identity ACROSS batches — batch two claiming a different id /
// created / system_fingerprint than batch one was paired with its
// texts and written to the index, two upstream responses spliced
// into one vector set (the body60 raw-dimension mirror, on the
// identity claim). The first present value of each claim pins the
// whole embedMany call on both faces; a later present value that
// differs fails closed. Absent/null claims stay tolerated.
function pinIdentity(pinned: Record<string, unknown>, d: any): boolean {
  if (!d || typeof d !== "object") return false;
  for (const k of ["id", "created", "system_fingerprint"]) {
    const v = d[k];
    if (v === undefined || v === null) continue;
    if (k in pinned && pinned[k] !== v) return true;
    pinned[k] = v;
  }
  return false;
}

function incompleteReason(d: any, expectedModel?: string): string | null {
  if (d?.error) return "error";
  // Brain blueprint body62: body61 gated the model claim on both
  // embedding faces, but both chat faces allowed the model field
  // without reading it — an answer claiming a different model beside
  // clean text was digested as the requested model's finished answer,
  // a model swap no caller could see. A present model must name the
  // requested model; absent/null passes (not every model reports it).
  if (expectedModel !== undefined && d?.model !== undefined && d?.model !== null && d.model !== expectedModel) return "invalid_model";
  if (invalidUsage(d?.usage)) return "invalid_usage";
  if (invalidIdentity(d)) return "invalid_identity";
  // Brain blueprint body46: the finish/error gates never checked the
  // answer's identity claims — a message/delta carrying role "user"
  // (echoed prompt, not the model's answer), a choice claiming
  // index 1, a second contradictory choice (only [0] was read, the
  // rest silently dropped), a non-array choices object, or a payload
  // object that is not a chat completion all passed as a finished
  // answer on both faces. We never request n>1; identity fields that
  // are present must say assistant / index 0 / chat completion, and
  // choices must be the one-element (or stream usage-chunk empty)
  // array. Absent identity fields stay tolerated, like finish_reason.
  if (d?.object !== undefined && d?.object !== null && d.object !== "chat.completion" && d.object !== "chat.completion.chunk") return "invalid_object";
  if (d?.choices !== undefined && d?.choices !== null) {
    if (!Array.isArray(d.choices) || d.choices.length > 1) return "invalid_choices";
    const choice = d.choices[0];
    // Brain blueprint body72: body67 gated non-object message/delta
    // holders, but the choice itself was never shape-checked — a
    // choice that is not an object at all ("poison" / 42 / true
    // beside a clean top-level response on the stream face) was
    // skipped by every choice gate and silently dropped while the
    // clean text passed as the finished answer, a second channel
    // in choice clothing. A present choice must be a plain object;
    // null/empty-object placeholders pass.
    if (choice !== undefined && choice !== null &&
        (typeof choice !== "object" || Array.isArray(choice))) return "invalid_channel";
    if (choice?.index !== undefined && choice?.index !== null && choice.index !== 0) return "invalid_choice_index";
    for (const role of [choice?.message?.role, choice?.delta?.role]) {
      if (role !== undefined && role !== null && role !== "assistant") return "invalid_role";
    }
    // Brain blueprint body48: identity/finish gates never checked the
    // answer CHANNEL — a message/delta carrying a refusal, tool_calls,
    // function_call or audio payload BESIDE plain text (finish_reason
    // "stop") passed as a finished text answer on both faces, though
    // we never request tools/audio and a refusal is not an answer
    // callers may digest. Present non-empty non-text channels fail
    // closed; null/empty placeholders stay tolerated. (Refusal content
    // PARTS keep body16 behaviour: they simply never join the text.)
    // Brain blueprint body67: body48-54 gated fields INSIDE the
    // message/delta holders, but a holder that is not an object at
    // all (delta:"poison" beside a clean message, message:"poison"
    // beside a clean delta, or a number/bool/array holder) was
    // skipped by every holder gate and silently dropped while the
    // other face's clean text passed as the finished answer — a
    // second channel in holder clothing. Present holders must be
    // plain objects; null/absent/empty-object placeholders pass.
    for (const holder of [choice?.message, choice?.delta]) {
      if (holder !== undefined && holder !== null &&
          (typeof holder !== "object" || Array.isArray(holder))) return "invalid_channel";
    }
    for (const holder of [choice?.message, choice?.delta]) {
      if (!holder || typeof holder !== "object") continue;
      // Brain blueprint body68: body67 gated the holder shape, but
      // the content carrier inside it was never shape-checked — a
      // delta carrying content {text:"poison"} / 42 / true beside a
      // clean message (or the mirror on the stream face) was
      // silently dropped by contentText while the clean text passed
      // as the finished answer, a second channel in content
      // clothing. Present content must be a string or a parts
      // array; null/absent/empty placeholders pass.
      if (holder.content !== undefined && holder.content !== null &&
          typeof holder.content !== "string" && !Array.isArray(holder.content)) return "invalid_channel";
      if (holder.refusal !== undefined && holder.refusal !== null && holder.refusal !== "") return "invalid_channel";
      if (holder.tool_calls !== undefined && holder.tool_calls !== null && (!Array.isArray(holder.tool_calls) || holder.tool_calls.length > 0)) return "invalid_channel";
      if (holder.function_call !== undefined && holder.function_call !== null) return "invalid_channel";
      if (holder.audio !== undefined && holder.audio !== null) return "invalid_channel";
      // Brain blueprint body50: body48 gated holder-level non-text
      // channels, but non-text content PARTS beside a text part
      // (image_url / input_audio / file / audio, or a typeless part
      // hiding a second text) were silently dropped by contentText
      // while the text passed as the finished answer — we never
      // request media/file parts, and a hidden second text is the
      // body49 contradiction in parts clothing. Present parts must
      // be text/output_text (refusal parts keep body16 behaviour:
      // they simply never join the text).
      // Brain blueprint body51: body50 gated part TYPES, but a text
      // part could still hide a second channel in extra fields
      // ({type:"text",text:"ok",image_url:{...}} / refusal:"poison" /
      // annotations:[url_citation]) and a holder could carry
      // annotations beside plain text — all silently dropped while
      // the text passed as the finished answer. We never request
      // citations/media; present non-empty extra part fields and
      // holder annotations fail closed, empty placeholders pass.
      if (holder.annotations !== undefined && holder.annotations !== null &&
          (!Array.isArray(holder.annotations) || holder.annotations.length > 0)) return "invalid_channel";
      // Brain blueprint body54: body51 gated extra fields inside
      // content PARTS and holder annotations, but a holder itself
      // could hide a second channel in extra fields beside plain
      // text (thinking / citations / image_url / file)
      // — all silently dropped while the text passed as the finished
      // answer. Reasoning fields are the shipped excluded shape; we never
      // request citations/media, so other holder
      // fields outside the known shape fail closed when non-empty,
      // empty placeholders pass.
      for (const [k, v] of Object.entries(holder)) {
        if (["role", "content", "refusal", "tool_calls", "function_call", "audio", "annotations", "reasoning", "reasoning_content"].includes(k)) continue;
        if (v === undefined || v === null || v === "") continue;
        if (Array.isArray(v) && v.length === 0) continue;
        return "invalid_channel";
      }
      if (Array.isArray(holder.content)) {
        for (const part of holder.content) {
          if (typeof part === "string") continue;
          const t = part?.type;
          if (t !== "text" && t !== "output_text" && t !== "refusal") return "invalid_channel";
          // Brain blueprint body71: body50/51 gated part types and
          // extra part fields, but a part's own payload was never
          // shape-checked — a text part carrying text {text:"poison"}
          // or ["poison"], or a refusal part carrying an object/array
          // refusal, beside a clean text part was silently
          // dropped by contentText while the clean text passed as the
          // finished answer, a second channel in part-payload
          // clothing. An object/array part payload fails closed
          // (body16's shipped tolerance of a numeric text payload
          // stays; a string refusal part never joins the text).
          const payload = t === "refusal" ? part.refusal : part.text;
          if (payload !== null && typeof payload === "object") return "invalid_channel";
          const allowed = t === "refusal" ? ["type", "refusal"] : ["type", "text"];
          for (const [k, v] of Object.entries(part)) {
            if (allowed.includes(k)) continue;
            if (v === undefined || v === null || v === "") continue;
            if (Array.isArray(v) && v.length === 0) continue;
            return "invalid_channel";
          }
        }
      }
    }
    // Brain blueprint body49: body48 gated non-text channels, but two
    // TEXT channels could still contradict each other — a top-level
    // Workers-style "response" beside OpenAI choices (stream extraction
    // silently preferred "response"), or message beside delta in one
    // choice (each face silently read only its own). A broken or
    // compromised upstream could put the poison in whichever channel
    // that face reads and the clean text in the other. Present
    // non-empty answer texts must all agree; identical duplicates and
    // single-channel payloads (the shipped shapes) pass unchanged.
    // Brain blueprint body69: body49 reconciled a STRING top-level
    // response against choices, but a non-string one ({text:"poison"}
    // / ["poison"] / 42 / true) beside clean choices text was
    // silently dropped by every reader while the choices text passed
    // as the finished answer — a second channel in response clothing
    // (body8's standalone-chunk tolerance does not extend beside
    // choices). Present response beside choices must be a string;
    // null/absent/empty placeholders pass.
    if (d?.response !== undefined && d?.response !== null && d.response !== "" &&
        typeof d.response !== "string" &&
        !(Array.isArray(d.response) && d.response.length === 0)) return "invalid_channel";
    const answerTexts = new Set<string>();
    if (typeof d?.response === "string" && d.response !== "") answerTexts.add(d.response);
    for (const holder of [choice?.message, choice?.delta]) {
      const text = contentText(holder?.content);
      if (text !== "") answerTexts.add(text);
    }
    if (answerTexts.size > 1) return "invalid_channel";
    // Brain blueprint body52: body49 reconciled response/message/delta,
    // but legacy and Responses-API text channels beside choices —
    // choice.text (legacy completion), top-level output_text and the
    // output array — were silently dropped while the choices text
    // passed as the finished answer, the same second-channel
    // contradiction in other clothing. We never request those shapes;
    // present non-empty ones fail closed, empty placeholders pass.
    for (const legacy of [choice?.text, d?.output_text, d?.output]) {
      if (legacy === undefined || legacy === null || legacy === "") continue;
      if (Array.isArray(legacy) && legacy.length === 0) continue;
      return "invalid_channel";
    }
    // Brain blueprint body53: body52 gated legacy/Responses channels,
    // but top-level holder-shaped channels beside choices — message,
    // delta, content, text, refusal, tool_calls, function_call, audio —
    // were silently dropped while the choices text passed as the
    // finished answer. We never request those shapes at top level;
    // present non-empty ones fail closed, empty placeholders pass.
    for (const top of [d?.message, d?.delta, d?.content, d?.text, d?.refusal, d?.tool_calls, d?.function_call, d?.audio]) {
      if (top === undefined || top === null || top === "") continue;
      if (Array.isArray(top) && top.length === 0) continue;
      return "invalid_channel";
    }
    // Brain blueprint body55: body54 gated holder extra fields, but
    // the choice object and the top-level payload could still hide a
    // second channel in extra fields beside the clean choices text
    // (thinking / citations / image_url) — silently dropped while
    // the text passed as the finished answer. Known shipped fields
    // pass; other non-empty extra fields fail closed, empty
    // placeholders pass.
    const extraGate = (obj: any, allowed: string[]) => {
      if (!obj || typeof obj !== "object") return false;
      for (const [k, v] of Object.entries(obj)) {
        if (allowed.includes(k)) continue;
        if (v === undefined || v === null || v === "") continue;
        if (Array.isArray(v) && v.length === 0) continue;
        return true;
      }
      return false;
    };
    if (extraGate(choice, ["index", "message", "delta", "finish_reason", "text", "logprobs"])) return "invalid_channel";
    // Brain blueprint body66: body55 allowed logprobs in the choice
    // shape but never read it — a choice carrying a non-empty
    // logprobs payload (token / top_logprobs entries naming a
    // different text) beside clean message/delta text passed as
    // the finished answer on both faces, a second token channel
    // silently dropped. We never request logprobs; present
    // non-empty ones fail closed, null/empty placeholders pass.
    const logprobs = choice?.logprobs;
    if (logprobs !== undefined && logprobs !== null && logprobs !== "" &&
        !(Array.isArray(logprobs) && logprobs.length === 0) &&
        !(typeof logprobs === "object" && !Array.isArray(logprobs) && Object.keys(logprobs).length === 0)) {
      return "invalid_channel";
    }
    if (extraGate(d, ["id", "object", "created", "model", "choices", "usage", "response", "finish_reason", "system_fingerprint", "error", "output_text", "output", "message", "delta", "content", "text", "refusal", "tool_calls", "function_call", "audio"])) return "invalid_channel";
  } else if (d && typeof d === "object") {
    // Brain blueprint body56: every channel gate above lived inside
    // the choices-present branch, so a no-choices payload — the
    // shipped Workers stream shape {response:"ok"} — could hide a
    // second channel beside the answer (thinking / citations /
    // message / output_text) and pass as finished on both faces.
    // Same top-level channel + extra-field gates apply with no
    // choices; empty placeholders pass.
    for (const top of [d?.message, d?.delta, d?.content, d?.text, d?.refusal, d?.tool_calls, d?.function_call, d?.audio, d?.output_text, d?.output]) {
      if (top === undefined || top === null || top === "") continue;
      if (Array.isArray(top) && top.length === 0) continue;
      return "invalid_channel";
    }
    for (const [k, v] of Object.entries(d)) {
      if (["id", "object", "created", "model", "choices", "usage", "response", "finish_reason", "system_fingerprint", "error", "output_text", "output", "message", "delta", "content", "text", "refusal", "tool_calls", "function_call", "audio"].includes(k)) continue;
      if (v === undefined || v === null || v === "") continue;
      if (Array.isArray(v) && v.length === 0) continue;
      return "invalid_channel";
    }
  }
  for (const reason of [d?.finish_reason, d?.choices?.[0]?.finish_reason]) {
    // Brain blueprint body14: body13 listed known incomplete reasons, but
    // an unknown non-stop reason (abort/cancelled/max_tokens/...) still
    // passed as a finished answer. Only "stop" (or no reason yet) is
    // complete; any other non-empty string fails closed.
    // Brain blueprint body15: a present-but-non-string reason (number/
    // object/bool from a broken upstream) is not "no reason yet" — it
    // previously passed as a finished answer on both paths.
    if (reason !== null && reason !== undefined && typeof reason !== "string") return "invalid_finish_reason";
    if (typeof reason === "string" && reason.trim() !== "" && reason !== "stop") return reason;
  }
  return null;
}

// Brain blueprint body45: JSON.parse silently lets a duplicate key's last
// value win, so an upstream payload carrying both
// "finish_reason":"length" and "finish_reason":"stop" (or two "choices" /
// "data" members, one truncated/poisoned and one clean) passed every
// parsed-field gate above as a finished answer / clean vector batch —
// the duplicate-key mirror of the variant-claim holes. Scan the raw text
// (string escapes decoded, so a "\u0066inish_reason" alias counts as the
// same key; braces/quotes inside string values do not) and fail closed
// on any duplicate key at any depth, on the stream and both external
// faces. Same-named keys in sibling objects are not duplicates.
function hasDuplicateKeys(text: string): boolean {
  const stack: { obj: boolean; keys?: Set<string>; state?: string }[] = [];
  const afterValue = () => {
    const top = stack[stack.length - 1];
    if (top?.obj) top.state = "comma";
  };
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    if (c === '"') {
      let j = i + 1;
      while (j < text.length && text[j] !== '"') {
        if (text[j] === "\\") j++;
        j++;
      }
      let key: string;
      try { key = JSON.parse(text.slice(i, j + 1)); } catch { return true; }
      const top = stack[stack.length - 1];
      if (top?.obj && top.state === "key") {
        if (top.keys!.has(key)) return true;
        top.keys!.add(key);
        top.state = "colon";
      } else afterValue();
      i = j + 1;
      continue;
    }
    if (c === "{") stack.push({ obj: true, keys: new Set(), state: "key" });
    else if (c === "[") stack.push({ obj: false });
    else if (c === "}" || c === "]") { stack.pop(); afterValue(); }
    else if (c === ":") {
      const top = stack[stack.length - 1];
      if (top?.obj) top.state = "value";
    } else if (c === ",") {
      const top = stack[stack.length - 1];
      if (top?.obj) top.state = "key";
    }
    i++;
  }
  return false;
}

function consumeSseLine(line: string, onText: (chunk: string) => void, state: { done: boolean; stopped: boolean; expectedModel?: string; identity?: Record<string, unknown> }): string | null {
  // Brain blueprint body96: every non-data line was silently ignored,
  // so an SSE `event: error` frame (whose data payload may be plain
  // text the JSON gate then drops as malformed) beside partial text
  // returned that partial text as a finished answer. Blank lines and
  // `:` comments are SSE keep-alive framing and pass, as do id/retry
  // fields and the default `event: message`; any other event type or
  // unknown field fails closed. The shipped Workers stream sends
  // data lines only.
  if (!line.startsWith("data:")) {
    const field = line.replace(/\r$/, "");
    if (field === "" || field.startsWith(":")) return null;
    const colon = field.indexOf(":");
    const name = colon === -1 ? field : field.slice(0, colon);
    const value = colon === -1 ? "" : field.slice(colon + 1).replace(/^ /, "");
    if (name === "event" && (value === "" || value === "message")) return null;
    if (name === "id" || name === "retry") return null;
    return "invalid_event";
  }
  // SSE permits exactly one optional space after the field colon.
  const payload = line.slice(line.startsWith("data: ") ? 6 : 5);
  // The completion sentinel is the WHOLE payload, never a substring of one —
  // an answer may legitimately contain the text "[DONE]". trimEnd() tolerates
  // the trailing \r a CRLF stream leaves after splitting on \n.
  if (payload.trimEnd() === "[DONE]") { state.done = true; return null; }
  // Brain blueprint body47: the terminal signals were not terminal —
  // a data line after [DONE], or a text-bearing chunk after a
  // finish_reason "stop" chunk, still appended to the answer, so a
  // broken/compromised upstream could tack poison onto a finished
  // answer callers then digest as complete. [DONE] ends the stream
  // (any further payload fails closed); after "stop" only the
  // legitimate empty tail (the OpenAI usage chunk, empty choices)
  // may follow, never more answer text.
  if (state.done) return payload.trim() === "" ? null : "data_after_terminal";
  if (hasDuplicateKeys(payload)) return "duplicate_keys";
  try {
    const d = JSON.parse(payload);
    // Brain blueprint body100: body67/72 shape-gated the holder and
    // the choice, but the chunk itself was never shape-checked — a
    // data payload parsing to a string/number/bool/null ("poison" /
    // 42 / true / null) beside partial text was skipped by every
    // gate and silently dropped while the partial text passed as
    // the finished answer, a second channel in chunk clothing.
    // A present chunk must be a plain object (arrays already fail
    // the extra-field gate); the shipped Workers/OpenAI shapes are.
    if (!d || typeof d !== "object" || Array.isArray(d)) return "invalid_channel";
    const text = extractChunkText(d);
    let reason = incompleteReason(d, state.expectedModel);
    // Brain blueprint body74: body62/64 gated each chunk's model and
    // identity claims in isolation, but nothing reconciled them
    // ACROSS chunks — a spliced stream whose id / created / model /
    // system_fingerprint changed mid-answer was concatenated and
    // digested as one finished answer, two upstream responses sewn
    // into one text no caller could see. The first present value of
    // each identity claim pins the stream; a later present value
    // that differs fails closed. Absent/null claims stay tolerated
    // (the shipped Workers shape reports none of them).
    if (!reason && d && typeof d === "object") {
      state.identity ??= {};
      for (const k of ["id", "created", "model", "system_fingerprint"]) {
        const v = d[k];
        if (v === undefined || v === null) continue;
        if (k in state.identity && state.identity[k] !== v) { reason = "invalid_identity"; break; }
        state.identity[k] = v;
      }
    }
    if (state.stopped) return reason ?? (text ? "data_after_terminal" : null);
    if (text) onText(text);
    if (!reason && (d?.finish_reason === "stop" || d?.choices?.[0]?.finish_reason === "stop")) state.stopped = true;
    // Brain blueprint body10: finish_reason "length" means the budget cut
    // the answer mid-text. The external path already fails closed on it
    // (body8); the Workers stream must not hand callers a partial answer
    // as if complete (they JSON.parse / digest it as finished text).
    return reason;
  } catch {
    // Brain blueprint body102: body96/99/100 fail closed on a non-message
    // event frame, invalid UTF-8 and a non-object chunk, but a complete
    // data line whose payload is not JSON at all was still logged and
    // dropped — text before and after it was spliced together and
    // digested as the finished answer, though the malformed line may
    // have carried the missing middle or the terminal error. Buffering
    // has already held back any partial line, so this is a genuine
    // upstream anomaly, not a chunk-boundary artifact; fail closed like
    // the other stream-integrity gates. The shipped Workers stream
    // sends JSON data lines and [DONE] only.
    return "malformed_data";
  }
}

// Firewall: the stream bytes are upstream-controlled — a broken or
// compromised stream that never sends a newline grew the line buffer (and
// the accumulated answer text) without bound in isolate memory, the same
// hole the ICS/IMAP/external-AI/Notion response caps closed. Caller
// max_tokens budgets are 80–1200, so 4MiB of stream (the external chat
// cap) is wide headroom for any legitimate answer.
export const MAX_STREAM_BYTES = 4 * 1024 * 1024;

// Brain blueprint body17: body12 timed out the external calls, but the
// Workers AI stream had no deadline — a hung upstream stalled brain
// write/recall indefinitely in the isolate, with no failure exit. Same
// budget as the external chat path; the deadline is total, so a slow
// drip that never finishes is bounded too, not just a silent hang.
export const STREAM_TIMEOUT_MS = 120000;

// Brain blueprint body18: body12/body17 bounded the external calls and
// the Workers stream, but the env.AI.run promise itself had no deadline
// on either Workers path — a hung binding stalled brain write/recall
// before readStreamText's clock even started, and embeddings likewise.
// Same budgets as their external counterparts; the race only bounds the
// wait (the binding call itself cannot be cancelled from here), and the
// timer is always cleared so a fast call leaks nothing.
export const WORKERS_CHAT_TIMEOUT_MS = 120000;
export const WORKERS_EMBEDDING_TIMEOUT_MS = 60000;

// Brain blueprint body84: body83 retried transient failures on the
// external faces, but the Workers AI faces (the shipped default for
// both chat and embeddings) still treated a 429/503 blip from
// env.AI.run as terminal — one rate-limit spike killed the brain
// write/recall even though the binding recovers a second later.
// Retry only transient shapes (429/502/503/504 status/code, or a
// rate-limit/unavailable/overloaded message), at most twice with
// short backoff, mirroring body83. Definitive errors (bad model,
// validation, our own timeout) fail closed immediately; a chat
// stream that already started is never retried, so no partial
// answer is ever duplicated.
export const WORKERS_RETRY_ATTEMPTS = 3;
const TRANSIENT_WORKERS = /\b(429|502|503|504)\b|rate.?limit|too many requests|service unavailable|temporarily unavailable|overloaded|internal server error/i;

function transientWorkersError(e: unknown): boolean {
  if (!e || typeof e !== "object") return false;
  const err = e as { status?: unknown; code?: unknown; message?: unknown };
  if (typeof err.status === "number" && [429, 502, 503, 504].includes(err.status)) return true;
  if (typeof err.code === "number" && [429, 502, 503, 504].includes(err.code)) return true;
  return typeof err.message === "string" && !/timed out/.test(err.message) && TRANSIENT_WORKERS.test(err.message);
}

// Brain blueprint body86: body85 honoured Retry-After on the external
// faces, but body84's Workers retry still used fixed 200/400ms even
// when the binding error carried its own retry hint — hammering a
// rate limiter the same way. Honour a numeric retryAfter/retry_after
// (seconds), retryAfterMs, or a retry-after header on the error,
// capped like body85; fixed backoff stays the floor.
export function workersRetryDelayMs(e: unknown, attempt: number): number {
  const floor = attempt * 200;
  if (!e || typeof e !== "object") return floor;
  const err = e as { retryAfter?: unknown; retry_after?: unknown; retryAfterMs?: unknown; headers?: unknown };
  // Brain blueprint body88: body86 only honoured numeric hints and a
  // real Headers object, but binding/SDK errors also surface the hint
  // as a numeric string ("2") or a plain header record
  // ({ "Retry-After": "3" }) after serialization — those fell back to
  // 200ms and hammered the limiter the hint was meant to spare.
  // Parse those shapes too; garbage/negative stays ignored (floor).
  const num = (v: unknown): number | null => {
    if (typeof v === "number" && Number.isFinite(v) && v >= 0) return v;
    if (typeof v === "string" && /^\d+(\.\d+)?$/.test(v.trim())) return Number(v.trim());
    return null;
  };
  let hint: number | null = null;
  const ms = num(err.retryAfterMs);
  const sec = num(err.retryAfter) ?? num(err.retry_after);
  if (ms !== null) hint = ms;
  else if (sec !== null) hint = sec * 1000;
  else if (err.headers && typeof (err.headers as Headers).get === "function") hint = retryAfterMs((err.headers as Headers).get("retry-after"));
  else if (err.headers && typeof err.headers === "object") {
    for (const [k, v] of Object.entries(err.headers as Record<string, unknown>)) {
      if (k.toLowerCase() === "retry-after" && typeof v === "string") { hint = retryAfterMs(v); break; }
    }
  }
  if (hint === null) return floor;
  return Math.max(floor, Math.min(hint, MAX_RETRY_AFTER_MS));
}

// Brain blueprint body87: body83-86 retries waited a fixed 200/400ms
// (or the capped Retry-After), so every concurrent brain write/recall
// that hit the same 429/503 blip retried in lockstep and re-collided
// with the limiter together. Add bounded jitter on top of the delay
// — never below it, so a Retry-After hint is still honoured in full
// — capped at +250ms so the capped hint cannot stall the caller.
export function jitterRetryDelayMs(delayMs: number, rand: () => number = Math.random): number {
  const r = rand();
  const unit = Number.isFinite(r) ? Math.min(Math.max(r, 0), 1) : 0;
  return delayMs + Math.floor(unit * Math.min(250, delayMs / 2));
}

// Brain blueprint body95: body94 aborted in-flight fetches/Workers
// calls on the first batch failure, but a batch sitting in retry
// backoff (up to the 5s capped Retry-After) slept straight through
// the abort, and the pool's Promise.all rejected while sibling
// workers were still running — orphan batches outliving the
// embedMany call that spawned them, timers and quota burn trailing
// a caller that had already moved on. Backoff sleep is abortable
// on both faces, and the pool settles every worker before the
// first error rejects (see embedMany).
function sleepAbortable(ms: number, signal?: AbortSignal): Promise<void> {
  signal?.throwIfAborted();
  if (!signal) return new Promise(resolve => setTimeout(resolve, ms));
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal.reason ?? new Error("aborted"));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

async function runWorkers<T>(env: Env, model: string, input: unknown, timeoutMs: number, label: string, signal?: AbortSignal): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    // Brain blueprint body94: a sibling batch already failed — do not
    // start (or retry) this call. The binding itself cannot be
    // cancelled, but no further quota is spent on a doomed embedMany.
    signal?.throwIfAborted();
    try {
      return await withWorkersTimeout(env.AI.run(model as any, input as any), timeoutMs, label, signal) as T;
    } catch (e) {
      if (signal?.aborted || attempt >= WORKERS_RETRY_ATTEMPTS || !transientWorkersError(e)) throw e;
      await sleepAbortable(jitterRetryDelayMs(workersRetryDelayMs(e, attempt)), signal);
    }
  }
}

async function withWorkersTimeout<T>(call: Promise<T>, timeoutMs: number, label: string, signal?: AbortSignal): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let onAbort: (() => void) | undefined;
  try {
    return await Promise.race([
      call,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label}: Workers AI call timed out after ${timeoutMs}ms`)), timeoutMs);
        if (signal) {
          onAbort = () => reject(signal.reason ?? new Error(`${label}: aborted`));
          if (signal.aborted) onAbort();
          else signal.addEventListener("abort", onAbort, { once: true });
        }
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
    if (signal && onAbort) signal.removeEventListener("abort", onAbort);
  }
}

export async function readStreamText(stream: ReadableStream, timeoutMs: number = STREAM_TIMEOUT_MS, expectedModel?: string): Promise<string> {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) throw new Error("readStreamText: timeoutMs must be positive");
  const reader = stream.getReader();
  // Brain blueprint body99: the default decoder silently replaced
  // invalid or truncated UTF-8 with U+FFFD — a corrupted/truncated
  // upstream stream had its answer text altered in place and was
  // digested as a finished answer (the final flush turned a cut-off
  // multi-byte character into a replacement char inside a line the
  // JSON gate then dropped, returning the partial text). Fatal
  // decoding fails closed; split multi-byte characters still
  // reassemble via { stream: true }.
  const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: false });
  let text = "";
  let buffer = "";
  let total = 0;
  let incomplete: string | null = null;
  const streamState = { done: false, stopped: false, expectedModel };
  const deadline = Date.now() + timeoutMs;
  try {
  while (true) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) {
      await reader.cancel().catch(() => {});
      throw new Error(`readStreamText: AI stream timed out after ${timeoutMs}ms`);
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    let result: ReadableStreamReadResult<Uint8Array>;
    try {
      result = await Promise.race([
        reader.read(),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error(`readStreamText: AI stream timed out after ${timeoutMs}ms`)), remaining);
        }),
      ]);
    } catch (e) {
      await reader.cancel().catch(() => {});
      throw e;
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
    if (result.done) break;
    const value = result.value;
    total += value.byteLength;
    if (total > MAX_STREAM_BYTES) {
      await reader.cancel().catch(() => {});
      throw new Error(`AI stream too large (over ${MAX_STREAM_BYTES} bytes)`);
    }
    // { stream: true } holds back a trailing partial multi-byte sequence
    // until the bytes that complete it arrive in the next chunk.
    try {
      buffer += decoder.decode(value, { stream: true });
    } catch {
      await reader.cancel().catch(() => {});
      throw new Error("readStreamText: AI stream is not valid UTF-8");
    }
    const lines = buffer.split("\n");
    // The last element is either "" (buffer ended on a newline) or an
    // incomplete line — either way it isn't a complete line yet, so it stays
    // buffered for the next read rather than being parsed now.
    buffer = lines.pop() ?? "";
    // First incomplete reason wins: a later malformed/poisoned line must
    // not overwrite the terminal error that already doomed the answer.
    for (const line of lines) incomplete ??= consumeSseLine(line, chunk => { text += chunk; }, streamState);
  }
  // Flush any bytes the decoder was holding back for a not-yet-complete
  // multi-byte character. Body99: a stream ending mid-character is
  // truncated — fatal decoding throws instead of appending U+FFFD.
  try {
    buffer += decoder.decode();
  } catch {
    throw new Error("readStreamText: AI stream is not valid UTF-8");
  }
  } finally {
    // Release on every exit (timeout/oversize/error included), not just
    // the clean path — a leaked lock wedges the stream for any retry.
    try { reader.releaseLock(); } catch { /* already released */ }
  }
  // The stream may end without a trailing newline after its last line —
  // process whatever is left in the buffer rather than dropping it.
  if (buffer) incomplete ??= consumeSseLine(buffer, chunk => { text += chunk; }, streamState);
  if (incomplete === "invalid_model") throw new Error("readStreamText: AI stream model does not match the requested model");
  if (incomplete === "length") throw new Error("readStreamText: AI stream was truncated (finish_reason length)");
  if (incomplete) throw new Error(`readStreamText: AI stream ended incomplete (finish_reason ${incomplete})`);
  if (hasLoneSurrogate(text)) throw new Error("readStreamText: AI stream ended incomplete (finish_reason lone_surrogate)");
  return text;
}

/** One chat message, the shape every chat caller in the codebase already
 * builds for Workers AI and the OpenAI-compatible endpoint alike. */
export interface ChatMessage {
  role: string;
  content: string;
}

/**
 * Fork patch #4: the floor under max_tokens on the external chat path. The
 * external models are reasoning models: their chain-of-thought is billed
 * against the same completion budget as the answer, so the small budgets the
 * callers were tuned with on Workers AI (80–1200) truncate the answer
 * mid-JSON more often than not. The gw supply-line recipe (Decider v1.1,
 * live-fired through this same route) is max_tokens ≥ 4000 with
 * reasoning_effort "low" — 1200 was measured there as a coin flip, so the
 * floor is the recipe, not a guess. A caller asking for more keeps its own
 * number; the floor only raises.
 */
export const EXTERNAL_CHAT_MIN_MAX_TOKENS = 4000;

// Brain blueprint body20: body7 refused a non-positive budget, but no
// ceiling — a caller constant with a few extra zeros (120000 for 1200)
// would burn quota generating an answer the 4MiB response caps then
// refuse anyway, the mirror of body19's oversized grace. Every shipped
// caller asks 80–4000, so 16000 (4x the external floor) is wide headroom
// for any real tuning; anything above fails closed before any call.
export const MAX_CHAT_MAX_TOKENS = 16000;

// Brain blueprint body27: body7/body21 checked message shape and roles,
// but neither the count nor the total size — a caller concatenating full
// stored memories into one prompt (recall insight joins whole row content)
// could forward megabytes upstream, burning quota on a call the model's
// context window then truncates or rejects. Every shipped caller sends
// one message; the largest prompt (digest, 50 rows x 400 chars) is ~20k
// chars. 32 messages / 256k chars is wide headroom for any real caller;
// anything above fails closed before any call, like the budget ceiling.
export const MAX_CHAT_MESSAGES = 32;
export const MAX_CHAT_MESSAGE_CHARS = 256 * 1024;

// Brain blueprint body26: body24/body25 trimmed pasted keys and model
// names, but the external API base was forwarded as-is. The URL parser
// silently strips surrounding whitespace, so a padded base passed
// validation, then the fetch template turned the trailing pad into a
// "%20" path segment ("/v1%20/chat/completions") and burned the call on
// a 404. Surrounding whitespace is never part of a base URL; trim once
// here so validation and the upstream call see the same base. A
// non-string base (directly-passed config) fails closed the same way.
// Brain blueprint body32: body29 refused internal whitespace in model
// names and keys, but non-whitespace control characters (\u0001, \u007f
// from a corrupted paste) are not \s — they rode into the model name,
// the base path (where the URL parser silently strips some) and the
// Bearer header (where fetch throws or the call burns on a 401, and a
// bad CHAT_API_KEY shadowed the valid fallback exactly like body24).
// No shipped model, base or key contains a C0/DEL control; refuse or
// skip before any call, on both faces.
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
// Brain blueprint body34: body32 refused controls, but non-ASCII from a
// corrupted paste still rode through — a smart-quote in a key makes
// fetch throw building the Bearer header (and shadowed the valid
// fallback), a Latin-1 key is mangled byte-wise into a 401, fullwidth/
// ideographic lookalikes in the base ("\uff47w", "gw\u3002example")
// are normalized by the URL parser to a host nobody literally
// configured (Bearer key sent there), a non-ASCII path segment is
// percent-encoded into a route that 404s, and a non-ASCII model name
// routes under a bogus name. No shipped model, base or key is
// non-ASCII; refuse or skip before any call, on both faces.
const NON_ASCII = /[^\x00-\x7f]/;
// Brain blueprint body42: body29/32/34/35 gated whitespace, controls,
// non-ASCII and length in model names, but separator characters still
// passed — "nvidia/model?admin", "nvidia//model" or "nvidia/../model"
// routed upstream under a name some layer parses into a different
// model/route than literally configured, burning the call. Shipped
// models are plain segments (@cf/meta/..., nvidia/...-550b-a55b);
// only unreserved segment characters (plus a leading @ and colon
// suffixes) pass, no empty or dot segments, on both faces.
const MODEL_NAME = /^@?[A-Za-z0-9._~-]+(:[A-Za-z0-9._~-]+)?(\/[A-Za-z0-9._~-]+(:[A-Za-z0-9._~-]+)?)*$/;
function badModelName(name: string): boolean {
  return !MODEL_NAME.test(name) || name.split("/").some(seg => seg === "." || seg === "..");
}
// Brain blueprint body35: body29/32/34 refused bad characters in model
// names, bases and keys, but none had a length ceiling — a paste that
// concatenated a whole config block (or a few extra zeros of padding)
// rode upstream as a bogus model name, a multi-kilobyte URL or a giant
// Bearer header, burning the call on a 404/401/header rejection, and a
// bad oversized CHAT_API_KEY shadowed the valid fallback exactly like
// body24. Shipped models are under 40 chars, the base under 30, and no
// real key approaches 4k; wide headroom, fail closed before any call.
export const MAX_MODEL_CHARS = 256;
export const MAX_EXTERNAL_BASE_CHARS = 2048;
export const MAX_EXTERNAL_KEY_CHARS = 4096;


// Brain blueprint body36: body26/32-35 cleaned the external base's
// shape, but not its host — https://localhost, a private/link-local
// IP literal (including parser-normalized forms like 2130706433 and
// [::ffff:7f00:1]), or a cloud metadata name passed as a "valid https
// URL", so a mis-pasted or regressed config sent the Bearer key to a
// local/internal endpoint nobody meant to trust. The shipped base is
// the public gw host; only a public FQDN or public IP literal passes,
// on both faces (cleanExternalBase is the one gate).
function nonPublicIpv4(o: number[]): boolean {
  const [a, b, c] = o;
  return a === 0 || a === 10 || a === 127 || a >= 224
    || (a === 100 && b >= 64 && b <= 127)
    || (a === 169 && b === 254)
    || (a === 172 && b >= 16 && b <= 31)
    || (a === 192 && b === 0 && (c === 0 || c === 2))
    || (a === 192 && b === 88 && c === 99)
    || (a === 192 && b === 168)
    || (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100)))
    || (a === 203 && b === 0 && c === 113);
}

function nonPublicHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (host.includes(":")) {
    // IPv6 literal: expand to eight groups (the URL parser has already
    // normalized embedded IPv4 to hex groups, e.g. ::ffff:7f00:1).
    const halves = host.split("::");
    if (halves.length > 2) return true;
    const head = halves[0] ? halves[0].split(":") : [];
    const tail = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
    if (halves.length === 1 && head.length !== 8) return true;
    const groups = [...head, ...Array(8 - head.length - tail.length).fill("0"), ...tail]
      .map(g => parseInt(g, 16));
    if (groups.length !== 8 || groups.some(g => !Number.isInteger(g) || g < 0 || g > 0xffff)) return true;
    const [g0, g1, g2, g3, g4, g5, g6, g7] = groups;
    if (groups.every(g => g === 0)) return true; // ::
    if (groups.slice(0, 7).every(g => g === 0) && g7 === 1) return true; // ::1
    if ((g0 & 0xffc0) === 0xfe80) return true; // link-local fe80::/10
    if ((g0 & 0xfe00) === 0xfc00) return true; // unique-local fc00::/7
    if ((g0 & 0xff00) === 0xff00) return true; // multicast ff00::/8
    if (g0 === 0x2001 && g1 === 0x0db8) return true; // documentation
    if (g0 === 0x0100 && g1 === 0 && g2 === 0 && g3 === 0) return true; // discard 100::/64
    if (g0 === 0x2001 && g1 === 0) return true; // Teredo embeds an IPv4
    if (g0 === 0x2002) return true; // 6to4 embeds an IPv4
    if (g0 === 0x0064 && g1 === 0xff9b) return true; // NAT64 translation
    // Brain blueprint body101: body36 listed the common non-public
    // IPv6 ranges, but the rest of the IANA special-purpose registry
    // still passed as a "public" base — site-local fec0::/10 (the
    // deprecated internal range some stacks still route), ORCHID
    // 2001:10::/28 + 2001:20::/28, benchmarking 2001:2::/48,
    // documentation 3fff::/20 and SRv6 SIDs 5f00::/16 — and the
    // deprecated IPv4-compatible form ::a9fe:a9fe embedded the
    // metadata address past every check (only the ::ffff: mapped
    // form was judged). None of these is a public endpoint a base
    // may legitimately name; refuse them like the body36 ranges,
    // and judge an IPv4-compatible embedding by its IPv4.
    if ((g0 & 0xffc0) === 0xfec0) return true; // site-local fec0::/10
    if (g0 === 0x2001 && g1 >= 0x0010 && g1 <= 0x002f) return true; // ORCHID /28s
    if (g0 === 0x2001 && g1 === 0x0002 && g2 === 0) return true; // benchmarking 2001:2::/48
    if (g0 === 0x3fff && g1 <= 0x0fff) return true; // documentation 3fff::/20
    if (g0 === 0x5f00) return true; // SRv6 SIDs 5f00::/16
    // IPv4-mapped ::ffff:a.b.c.d and IPv4-compatible ::a.b.c.d:
    // judge the embedded IPv4.
    if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && (g5 === 0xffff || g5 === 0)) {
      return nonPublicIpv4([g6 >> 8, g6 & 0xff, g7 >> 8, g7 & 0xff]);
    }
    return false;
  }
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
    return nonPublicIpv4(host.split(".").map(Number));
  }
  // Names: a public FQDN only — no single label (metadata,
  // instance-data, an intranet short name), no local/internal suffix,
  // no underscore or empty/hyphen-edged label the resolver would
  // interpret differently from what was configured.
  if (!host.includes(".")) return true;
  if (host === "localhost" || /\.(localhost|local|internal|home|lan|corp|intranet)$/.test(host)) return true;
  if (/^(metadata|instance-data)\./.test(host)) return true;
  return host.split(".").some(label => !/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(label));
}

function cleanExternalBase(value: unknown, label: string): string {
  if (typeof value !== "string") throw new Error(`${label} must be a valid https URL`);
  const base = value.trim();
  // Brain blueprint body33: body26/body32 trimmed pad and refused
  // controls, but a base carrying dot segments ("v1/../admin",
  // "v1/%2e%2e/admin"), backslashes or internal whitespace still
  // passed — fetch's URL parser then normalized the request OUT of
  // the configured /v1 prefix ("/admin/chat/completions"), sending
  // the Bearer key to a route nobody configured, and an encoded
  // slash ("%2f") can be decoded back into a separator upstream.
  // No shipped base (https://gw.333200.xyz/v1) contains any of
  // these; refuse before any call, on both faces.
  // Brain blueprint body39: body33 refused encoded separators/dot
  // segments, but any other percent-encoding still passed — "%76%31"
  // (v1), "%3f"/"%23"/"%3b" (query/fragment/param delimiters) or a
  // double-encoded "%252f" is decoded by some upstream layer into a
  // route nobody literally configured, Bearer <redacted> included. The
  // shipped base contains no "%" at all; refuse any percent-encoding
  // before any call, on both faces.
  // Brain blueprint body44: body33/39/41 gated the path shape, but an
  // EMPTY query/fragment/userinfo delimiter (".../v1?", ".../v1#",
  // "https://@host/v1") parses to empty search/hash/username and
  // slipped every parsed-field check below — the call template then
  // appended its route after the delimiter, so "/chat/completions"
  // rode as query/fragment text and the request went to the bare
  // base path (or burned on a 404) with the Bearer key attached.
  // The shipped base contains no "?", "#" or "@" at all; refuse any
  // of them in the raw base before any call, on both faces.
  if (base.length > MAX_EXTERNAL_BASE_CHARS || NON_ASCII.test(base) || CONTROL_CHARS.test(base) || /\s/.test(base) || base.includes("\\") || /(^|\/)(\.){1,2}(\/|$)/.test(base) || base.includes("%") || /[?#@]/.test(base)) throw new Error(`${label} must be a valid https URL`);
  let parsed: URL;
  try { parsed = new URL(base); } catch { throw new Error(`${label} must be a valid https URL`); }
  // Brain blueprint body38: body36 gated the host, but any port on
  // that host passed — a mis-pasted :8443/:2375 base sent the Bearer
  // key to a different service sharing the public hostname, never
  // the configured gw route. The shipped base is plain https (the
  // URL parser normalizes an explicit :443 away, so any surviving
  // port is nonstandard); refuse before any call, on both faces.
  // Brain blueprint body40: body33/39 gated dot segments and
  // percent-encoding, but an empty path segment ("//v1",
  // "v1//admin") still passed — fetch sends it literally while
  // some upstream layer collapses it, so the Bearer key rides to
  // a route that was never literally configured (or burns on a
  // 404). Trailing slashes stay allowed (stripped before the call
  // template appends its route); any internal "//" fails closed,
  // on both faces.
  // Brain blueprint body41: body39/40 gated percent-encoding and
  // empty segments, but separator characters inside a segment
  // ("v1;admin", "v1=admin", "v1&admin", "v1+admin") still passed —
  // some upstream layer parses ";" matrix params or "+"-as-space
  // and routes the Bearer key somewhere never literally configured.
  // The shipped base path is plain segments; only unreserved
  // segment characters pass, on both faces.
  if (parsed.protocol !== "https:" || parsed.port !== "" || parsed.username || parsed.password || parsed.search || parsed.hash || nonPublicHost(parsed.hostname) || parsed.pathname.replace(/\/+$/, "").includes("//") || !/^\/[A-Za-z0-9._~-]*(\/[A-Za-z0-9._~-]+)*\/*$/.test(parsed.pathname)) throw new Error(`${label} must be a valid https URL`);
  return base;
}

/**
 * Fork patch #4: one chat completion, as text. Every background chat caller
 * (classify, contradiction, smart merge, digest, recall synthesis, insight
 * reasoning, commitment extraction) buffered the whole Workers AI stream
 * through readStreamText anyway, so this returns the finished text and keeps
 * each caller's parse/fallback behaviour exactly as it was.
 *
 * The default ("workers-ai") is the shipped path byte for byte: env.AI.run
 * with the caller's Workers AI model, streamed through readStreamText. With
 * config.CHAT_PROVIDER "external" the call goes instead to the
 * OpenAI-compatible /chat/completions endpoint at config.CHAT_API_BASE (the
 * gw /v1 route to NVIDIA NIM) with the caller's external model — the chat
 * counterpart of patch #3's embeddings switch, flipped the same way and
 * rolled back by flipping CHAT_PROVIDER back. The endpoint's key is the
 * CHAT_API_KEY Worker secret, falling back to patch #3's EMBEDDING_API_KEY:
 * both carry the same gw client key, and a brain that already has the
 * embeddings secret set needs no second secret to light this up.
 *
 * The interactive POST /chat route (src/routes/recall.ts) does NOT come
 * through here — it streams the raw provider response to the browser and
 * stays on Workers AI.
 *
 * Per-slot opt-out, mirroring patch #3's rule for embeddings: with the
 * provider external, a slot whose external model is itself a "@cf/" model
 * stays on Workers AI with that model. CHAT_PROVIDER is one switch, but the
 * three slots (chat / insight / when) are separate settings, so one slot can
 * be held back — or rolled back — without holding the others.
 */
export async function chatComplete(
  env: Env,
  config: Readonly<Config>,
  opts: { model: string; externalModel: string; messages: readonly ChatMessage[]; maxTokens: number },
): Promise<string> {
  // Brain blueprint body7: same fail-closed config contract as embeddings.
  // An unknown provider must not silently fall back to Workers AI, a blank
  // model/message cannot be routed, a non-positive budget burns a call for
  // nothing, and the external base must be a clean https URL before fetch.
  // Brain blueprint body31: body30 snapshotted the messages, but the
  // scalar opts/config fields were still re-read — a getter-backed
  // maxTokens validated at 80 and sent 100000000 upstream (body20's
  // ceiling bypassed), and a getter externalModel validated non-blank
  // then routed under "". Read each scalar exactly once; validation,
  // routing and both send paths use only the snapshot. Every shipped
  // caller passes plain values.
  const provider = config.CHAT_PROVIDER;
  const rawModel = opts.model;
  const rawExternalModel = opts.externalModel;
  const maxTokens = opts.maxTokens;
  const rawMessages = opts.messages;
  if (provider !== "workers-ai" && provider !== "external") throw new Error("chatComplete: CHAT_PROVIDER must be workers-ai or external");
  if (typeof rawModel !== "string" || rawModel.trim() === "" || typeof rawExternalModel !== "string" || rawExternalModel.trim() === "") throw new Error("chatComplete: model must not be blank");
  // Brain blueprint body25: body24 trimmed pasted keys, but model names
  // were forwarded as-is — a padded " @cf/..." external model failed the
  // startsWith("@cf/") hold-back check and was routed external under a
  // bogus name, and a padded Workers model burned the call the same way.
  // Surrounding whitespace is never part of a model name; trim once here
  // so routing and the upstream call see the same name.
  const modelOpt = rawModel.trim();
  const externalModel = rawExternalModel.trim();
  // Brain blueprint body29: body25 trimmed surrounding pad, but a model
  // name with INTERNAL whitespace ("nvidia/ nemotron", a pasted line
  // break mid-name) is still no model at all — it routed under a bogus
  // name and burned the call. No shipped model name contains whitespace;
  // anything that does fails closed before any call, both slots.
  if (/\s/.test(modelOpt) || /\s/.test(externalModel) || CONTROL_CHARS.test(modelOpt) || CONTROL_CHARS.test(externalModel) || NON_ASCII.test(modelOpt) || NON_ASCII.test(externalModel) || badModelName(modelOpt) || badModelName(externalModel)) throw new Error("chatComplete: model must not contain whitespace, control or non-ASCII characters");
  if (modelOpt.length > MAX_MODEL_CHARS || externalModel.length > MAX_MODEL_CHARS) throw new Error(`chatComplete: model name is too long (over ${MAX_MODEL_CHARS} chars)`);
  // Brain blueprint body21: body7 only refused a blank role — any other
  // string ("tool", "developer", a typo, injected text) was forwarded
  // upstream to burn a call on a shape no shipped caller uses. Every
  // caller sends system/user only; assistant stays allowed for a future
  // few-shot caller. Anything else fails closed before any call.
  if (!Array.isArray(rawMessages) || rawMessages.length === 0) throw new Error("chatComplete: messages must not be blank and roles must be system, user or assistant");
  // Brain blueprint body30: body21/body27 validated role and total size,
  // but the caller's objects were forwarded as-is — extra fields (a huge
  // name, tool_calls) rode upstream uncounted, and a getter-backed
  // role/content was read once for validation and again for sending, so
  // the sent message could differ from the validated one entirely.
  // Snapshot role/content exactly once (Array.from also fills sparse
  // holes with undefined so they fail below instead of forwarding as
  // null); validation and both send paths use only the snapshot. Every
  // shipped caller sends plain {role, content} objects.
  const messages: ChatMessage[] = Array.from(rawMessages, m => ({ role: m?.role as string, content: m?.content as string }));
  if (messages.some(m => (m.role !== "system" && m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string" || m.content.trim() === "")) throw new Error("chatComplete: messages must not be blank and roles must be system, user or assistant");
  // Brain blueprint body106: body105 refused lone-surrogate embed
  // input, but chat message content was never checked — prompts are
  // built from stored rows (digest slices row content, recall joins
  // whole memories), so a slice splitting an astral character, or a
  // note carrying a JSON "\ud800" escape, rode upstream where the
  // first UTF-8 encode silently rewrote the half-character to
  // U+FFFD: the model answered about text the note never contained
  // and the caller digested it as finished (or a strict upstream
  // rejected the whole call and burned it). Refuse before any call
  // on both faces; whole astral characters pass untouched.
  if (messages.some(m => hasLoneSurrogate(m.content))) throw new Error("chatComplete: refusing to send message content with a lone surrogate");
  // Brain blueprint body27: count/total-size ceiling (see constants).
  if (messages.length > MAX_CHAT_MESSAGES || messages.reduce((sum, m) => sum + m.content.length, 0) > MAX_CHAT_MESSAGE_CHARS) throw new Error(`chatComplete: messages must be at most ${MAX_CHAT_MESSAGES} totalling ${MAX_CHAT_MESSAGE_CHARS} chars`);
  if (!Number.isInteger(maxTokens) || maxTokens < 1 || maxTokens > MAX_CHAT_MAX_TOKENS) throw new Error(`chatComplete: maxTokens must be a positive integer up to ${MAX_CHAT_MAX_TOKENS}`);
  if (provider === "external" && !externalModel.startsWith("@cf/")) {
    const chatApiBase = cleanExternalBase(config.CHAT_API_BASE, "chatComplete: CHAT_API_BASE");
    return chatExternal(env, chatApiBase, { externalModel, messages, maxTokens });
  }
  // Workers AI path: the shipped model by default; under an external
  // provider, a slot held back by a "@cf/" external model uses that model.
  const model = provider === "external" ? externalModel : modelOpt;
  const stream = await runWorkers<ReadableStream>(env, model, {
    messages,
    max_tokens: maxTokens,
    stream: true,
  }, WORKERS_CHAT_TIMEOUT_MS, "chatComplete");
  const text = await readStreamText(stream as ReadableStream, STREAM_TIMEOUT_MS, model);
  // Brain blueprint body9: same blank-answer contract as the external path
  // (body8). A stream of only reasoning/blank chunks is no answer — callers
  // JSON.parse or digest the result as finished text, so fail closed here
  // instead of handing them "" to misread as a completed (empty) result.
  if (text.trim() === "") throw new Error("chatComplete: Workers AI response has no message content");
  return text;
}


/**
 * Firewall: the external chat/embeddings endpoints sit behind gw, but their
 * responses are still upstream-controlled bytes — `response.json()` buffered
 * a huge (or endless) body whole into isolate memory, the same hole the ICS
 * and IMAP caps closed for user-supplied servers. Member actions (capture,
 * recall) trigger these calls, so a broken or compromised upstream could
 * OOM the isolate on demand. Caps are generous against legitimate payloads:
 * chat is floored at 4000 max_tokens (reasoning included), and an embeddings
 * batch is 25 high-dimension float vectors as JSON text.
 */
export const MAX_EXTERNAL_CHAT_RESPONSE_BYTES = 4 * 1024 * 1024;
export const MAX_EXTERNAL_EMBEDDING_RESPONSE_BYTES = 16 * 1024 * 1024;

async function readJsonCapped(response: Response, maxBytes: number, label: string): Promise<any> {
  const declared = Number(response.headers?.get?.("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) {
    await response.body?.cancel().catch(() => {});
    throw new Error(`${label}: response too large (over ${maxBytes} bytes)`);
  }
  if (!response.body) {
    // No stream to count (e.g. a 204-style empty body): read the bytes so
    // the duplicate-key gate below still applies, only when nothing was
    // declared over the cap.
    // Brain blueprint body97: that path never re-checked the cap after
    // text() — with content-length absent or lying small, a multi-MB
    // no-stream body was parsed and digested whole, the one route
    // around the byte cap both external faces rely on. Measure the
    // UTF-8 bytes (chars undercount multibyte text) and fail closed
    // over the same cap before parsing.
    // Brain blueprint body99: text() also replacement-decoded invalid
    // UTF-8 before we could see it, so a corrupted payload parsed with
    // U+FFFD silently substituted inside its strings. Read the raw
    // bytes and fatal-decode like the stream path below.
    const bytes = await response.arrayBuffer();
    if (bytes.byteLength > maxBytes) {
      throw new Error(`${label}: response too large (over ${maxBytes} bytes)`);
    }
    const text = decodeUtf8Fatal(bytes, label);
    return parseExternalJson(text, label);
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new Error(`${label}: response too large (over ${maxBytes} bytes)`);
      }
      chunks.push(value);
    }
  } catch (e) {
    // Body97: a mid-body read error (connection reset during the
    // DEGRADED stretch) left the reader locked and the body
    // uncancelled, holding the connection for a response nobody
    // will finish reading. Cancel on every error exit; the
    // original error still rejects unchanged.
    await reader.cancel().catch(() => {});
    throw e;
  } finally {
    try { reader.releaseLock(); } catch { /* already released */ }
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  // Body99: fatal decoding — invalid UTF-8 in an external payload
  // must fail closed, not parse with U+FFFD substituted in strings.
  const text = decodeUtf8Fatal(merged, label);
  return parseExternalJson(text, label);
}

// Brain210: the byte caps bound size, not nesting -- a broken or
// compromised upstream could nest an unknown field thousands deep
// inside the byte budget and hand JSON.parse (and the duplicate-key
// scan's stack) a depth bomb, though every field read here sits ~6
// deep (choices > message > tool_calls, data > embedding). Scan
// bracket depth outside strings first; over-deep rejects whole,
// exactly like an oversized body, on both the streamed and the
// no-stream path.
function parseExternalJson(text: string, label: string): any {
  let depth = 0; let inString = false; let escaped = false;
  for (const ch of text) {
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{" || ch === "[") {
      if (++depth > 64) throw new Error(`${label}: response nested too deep (over 64)`);
    } else if (ch === "}" || ch === "]") depth--;
  }
  if (hasDuplicateKeys(text)) throw new Error(`${label}: duplicate keys in response`);
  return JSON.parse(text);
}

function decodeUtf8Fatal(bytes: Uint8Array | ArrayBuffer, label: string): string {
  try {
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(bytes);
  } catch {
    throw new Error(`${label}: response is not valid UTF-8`);
  }
}

// Brain blueprint body12: external calls had no timeout — a hung gw/NVIDIA
// upstream stalled brain write/recall indefinitely in the isolate. Chat is
// a reasoning model floored at 4000 tokens, so it gets the longer budget;
// an embeddings batch is one small request. AbortSignal.timeout is native
// in Workers and Node, no timer bookkeeping to leak.
export const EXTERNAL_CHAT_TIMEOUT_MS = 120000;
export const EXTERNAL_EMBEDDING_TIMEOUT_MS = 60000;

// Brain blueprint body24: a secret pasted blank or whitespace-only is not
// a key. "??" only fell back on null/undefined, so a blank CHAT_API_KEY
// shadowed a valid EMBEDDING_API_KEY and threw, while a whitespace-only
// key was sent as a bogus Bearer header and burned the call on a 401.
// Surrounding whitespace from a paste is likewise never part of a key.
// First candidate with real content wins, trimmed; none means not set.
function externalKey(...candidates: (string | undefined)[]): string | undefined {
  for (const candidate of candidates) {
    if (typeof candidate !== "string") continue;
    const key = candidate.trim();
    // Brain blueprint body29: body24 trimmed surrounding pad, but a key
    // with INTERNAL whitespace (a paste that wrapped mid-key) is still
    // no key — it went into the Bearer header as-is, where a line break
    // makes fetch throw and a space burns the call on a 401, and on the
    // chat face it shadowed a valid EMBEDDING_API_KEY fallback exactly
    // like the blank key body24 fixed. Skip it like a blank candidate.
    // Brain blueprint body43: body29/32/34/35 gated whitespace, controls,
    // non-ASCII and length in keys, but separator characters still passed
    // — a key carrying a quote, semicolon, comma, angle bracket, backslash
    // or hash (a corrupted paste) went into the Bearer header as-is, where
    // some upstream layer parses it as a different credential or burns the
    // call on a 401, and on the chat face it shadowed a valid fallback
    // exactly like body24. Bearer tokens are token68-shaped; only
    // unreserved plus "+" "/" "=" pass, skip anything else like a blank.
    if (/^[A-Za-z0-9._~+\/=\-]+$/.test(key) && key.length <= MAX_EXTERNAL_KEY_CHARS) return key;
  }
  return undefined;
}

// Brain blueprint body83: both external faces treated a transient
// upstream failure (429 rate limit, 502/503/504 gateway blip, a
// network TypeError) as terminal — during the embedding DEGRADED
// stretch every brain write/recall died on the first blip even when
// the upstream recovered a second later. Retry only those transient
// shapes, at most twice with short backoff; a definitive answer
// (400/401/403/404, a timeout abort, any 2xx payload) is never
// retried, so a bad key/config still fails closed immediately and
// no call is ever duplicated past a real response.
export const EXTERNAL_RETRY_ATTEMPTS = 3;
const TRANSIENT_HTTP = new Set([429, 502, 503, 504]);

// Brain blueprint body85: body83 retried transient failures after a
// fixed 200/400ms, ignoring the upstream's own Retry-After — during
// a 429 rate-limit stretch that hammers the limiter and can extend
// the ban, the opposite of recovery. Honour Retry-After (delta
// seconds or HTTP-date) as the retry delay, capped at 5s so a
// hostile/broken header cannot stall brain write/recall; the fixed
// backoff stays the floor when the header is absent or unparsable.
export const MAX_RETRY_AFTER_MS = 5000;

export function retryAfterMs(header: string | null, now: number = Date.now()): number | null {
  if (!header) return null;
  const value = header.trim();
  if (/^\d+$/.test(value)) return Math.min(Number(value) * 1000, MAX_RETRY_AFTER_MS);
  if (!/GMT$/i.test(value)) return null;
  const at = Date.parse(value);
  if (Number.isNaN(at)) return null;
  return Math.min(Math.max(at - now, 0), MAX_RETRY_AFTER_MS);
}

async function fetchExternal(url: string, init: Omit<RequestInit, "signal">, timeoutMs: number, signal?: AbortSignal): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= EXTERNAL_RETRY_ATTEMPTS; attempt++) {
    let delay = attempt * 200;
    signal?.throwIfAborted();
    try {
      const response = await fetch(url, { ...init, signal: signal ? AbortSignal.any([AbortSignal.timeout(timeoutMs), signal]) : AbortSignal.timeout(timeoutMs) });
      if (!TRANSIENT_HTTP.has(response.status) || attempt === EXTERNAL_RETRY_ATTEMPTS) return response;
      delay = Math.max(delay, retryAfterMs(response.headers.get("retry-after")) ?? 0);
      await response.body?.cancel().catch(() => {});
    } catch (e) {
      // Timeout aborts and redirect refusals are definitive; only a
      // network-level TypeError is transient.
      if (signal?.aborted || !(e instanceof TypeError) || attempt === EXTERNAL_RETRY_ATTEMPTS) throw e;
      lastError = e;
    }
    await sleepAbortable(jitterRetryDelayMs(delay), signal);
  }
  throw lastError;
}

// Brain blueprint body37: body33/36 gated the configured base's path
// and host, but fetch still followed redirects by default — a 307/308
// from the configured host (compromised, misrouted, or a trailing-slash
// canonicalization nobody configured) re-sent the POST body, Bearer
// header included on same-origin hops, to a route/host that never
// passed cleanExternalBase, including an http downgrade. The shipped
// gw /v1 endpoints answer directly; both external faces refuse
// redirects outright instead of following them out of the gate.
// Workers runtime rejects redirect:"error" without the
// fetch_redirect_error compat flag (append died on indexed rows),
// so use "manual": a 3xx is returned unfollowed and callers fail
// closed on !response.ok, same refusal, no compat flag needed.
async function chatExternal(
  env: Env,
  chatApiBase: string,
  opts: { externalModel: string; messages: readonly ChatMessage[]; maxTokens: number },
): Promise<string> {
  const key = externalKey(env.CHAT_API_KEY, env.EMBEDDING_API_KEY);
  if (!key) throw new Error("chatComplete: the external chat provider is configured but neither the CHAT_API_KEY nor the EMBEDDING_API_KEY secret is set");
  const response = await fetchExternal(`${chatApiBase.replace(/\/+$/, "")}/chat/completions`, {
    method: "POST",
    redirect: "manual",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: opts.externalModel,
      messages: opts.messages,
      max_tokens: Math.max(opts.maxTokens, EXTERNAL_CHAT_MIN_MAX_TOKENS),
      reasoning_effort: "low",
    }),
  }, EXTERNAL_CHAT_TIMEOUT_MS);
  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    throw new Error(`chatComplete: external chat endpoint returned HTTP ${response.status}`);
  }
  const payload = await readJsonCapped(response, MAX_EXTERNAL_CHAT_RESPONSE_BYTES, "chatComplete: external chat");
  // Brain blueprint body13: a 200 carrying an error payload, or a finish
  // reason other than stop, is not a finished answer (see stream path).
  // Brain blueprint body15: reuse the stream gate so a top-level
  // finish_reason (previously ignored here) and a non-string reason
  // fail closed exactly as on the Workers stream path.
  // Brain blueprint body62: same model-claim gate as the Workers
  // stream face above.
  if (payload?.model !== undefined && payload?.model !== null && payload.model !== opts.externalModel) {
    throw new Error("chatComplete: external chat response model does not match the requested model");
  }
  const incomplete = incompleteReason(payload);
  if (incomplete === "length") throw new Error("chatComplete: external chat response was truncated (finish_reason length)");
  if (incomplete) throw new Error(`chatComplete: external chat response ended incomplete (finish_reason ${incomplete})`);
  const choice = payload?.choices?.[0];
  const content = contentText(choice?.message?.content);
  // Brain blueprint body8: a blank answer is no answer (callers JSON.parse
  // or digest it as finished text), and finish_reason "length" means the
  // text was truncated mid-answer — fail closed instead of returning a
  // partial result as if complete.
  if (content.trim() === "") throw new Error("chatComplete: external chat response has no message content");
  if (hasLoneSurrogate(content)) throw new Error("chatComplete: external chat response ended incomplete (finish_reason lone_surrogate)");
  return content;
}

/** Which side of an embeddings call a text sits on. Asymmetric-retrieval models
 * embed stored text and search text differently, so callers say which they are
 * holding; the Workers AI models have no such input, so only the external path
 * (fork patch #3) forwards it, as `input_type`. */
export type EmbedKind = "passage" | "query";

export async function embed(
  text: string,
  env: Env,
  config: Readonly<Config> = DEFAULTS,
  kind: EmbedKind = "passage",
): Promise<number[]> {
  const [vector] = await embedMany([text], env, config, kind);
  return vector;
}

/** Texts per embedding call. The bge-*-en-v1.5 schemas allow 100 (maxItems, Workers AI docs,
 * checked 2026-09-27); bge-m3 documents no limit, so it gets a conservative 25. */
export function embedBatchSize(model: string): number {
  return /^@cf\/baai\/bge-(small|base|large)-en-v1\.5$/.test(model) ? 100 : 25;
}

/**
 * Embeds every text in `texts`, in order, embedBatchSize(model) per AI call: one call for the few texts
 * standing memory (Track 7) and the single-text wrapper pass, a handful for a long note's chunks (T-0089.1.1). bge-m3
 * gets truncate_inputs (it rejects over-length input otherwise; the bge-en models reject the field; #326
 * spec, 10.6). Throws if a call returns a count that does not match its batch, so a caller never pairs a
 * vector with the wrong text.
 *
 * Fork patch #3: when config.EMBEDDING_PROVIDER is "external" and the model is
 * not a "@cf/" model, batches go to the external /embeddings endpoint instead
 * (see embedExternalBatch); `kind` is forwarded there as `input_type` and
 * ignored on the Workers AI path. The default provider keeps the shipped
 * behaviour byte for byte.
 */
// Brain blueprint body22: body5 refused a non-positive dimension, but no
// ceiling — a config value with a few extra zeros (384000 for 384) burned
// an embedding call whose vectors could never match the index, the mirror
// of body19/body20. The config rule already caps EMBEDDING_DIM at 4096;
// enforce the same ceiling here so a directly-passed config cannot bypass
// it. Anything above fails closed before any call.
export const MAX_EMBEDDING_DIM = 4096;

// Brain blueprint body28: body23/body4 checked the container and each
// text, but neither the count nor the total size — the embeddings mirror
// of body27's chat ceiling. A caller handing embedMany an unbounded
// chunk list (or one megabyte text via embed()) burned batch after
// batch of quota before any upstream limit refused it. Shipped callers
// pass chunks of CHUNK_MAX_CHARS=1600 (a 128KB note is ~80 chunks) or
// one/two query texts, so 1024 texts totalling 2M chars is wide
// headroom; anything above fails closed before any call.
export const MAX_EMBED_TEXTS = 1024;
export const MAX_EMBED_TEXT_CHARS = 2 * 1024 * 1024;

export async function embedMany(texts: readonly string[], env: Env, config: Readonly<Config> = DEFAULTS, kind: EmbedKind = "passage"): Promise<number[][]> {
  // Brain blueprint body23: body4 checked each text, but not the container
  // itself — a bare string is iterable, so embedMany("abc") silently
  // embedded one vector per character and paired them with the wrong
  // texts, and an empty array silently returned [] for a caller to
  // destructure into an undefined vector. Every shipped caller passes a
  // non-empty array (chunks, or the one/two-text wrappers); anything else
  // fails closed before any call.
  if (!Array.isArray(texts) || texts.length === 0) throw new Error("embedMany: texts must be a non-empty array");
  // Brain blueprint body30: same snapshot hole as chatComplete — the
  // caller's array was re-read for validation, totals and every batch
  // slice, so a getter-backed element (or a mutation between batches)
  // could send a text that was never validated. Snapshot once
  // (Array.from fills sparse holes with undefined so they fail the
  // blank check instead of embedding as null); everything below uses
  // only the snapshot.
  const snapshot: string[] = Array.from(texts);
  // Brain blueprint body4: a blank text has no meaning to embed; pairing it
  // with a vector would poison recall and burn quota. Reject before any call.
  for (const text of snapshot) {
    if (typeof text !== "string" || text.trim() === "") throw new Error("embedMany: refusing to embed blank text");
  }
  // Brain blueprint body105: body103/104 closed lone surrogates on the
  // answer and chunk-boundary faces, but the embed input itself was
  // never checked — a note/query carrying a JSON "\ud800" escape (or a
  // caller-side slice) passed the blank check, and the first UTF-8
  // encode on the way upstream silently rewrote the half-character
  // to U+FFFD, so the stored vector indexes text the note never
  // contained and recall can never match it honestly. Refuse before
  // any batch/key read; whole astral characters pass untouched.
  for (const text of snapshot) {
    if (hasLoneSurrogate(text)) throw new Error("embedMany: refusing to embed text with a lone surrogate");
  }
  // Brain blueprint body28: count/total-size ceiling (see constants).
  if (snapshot.length > MAX_EMBED_TEXTS || snapshot.reduce((sum, t) => sum + t.length, 0) > MAX_EMBED_TEXT_CHARS) throw new Error(`embedMany: texts must be at most ${MAX_EMBED_TEXTS} totalling ${MAX_EMBED_TEXT_CHARS} chars`);
  // Brain blueprint body5: config/kind are validated before any call, not
  // after quota is burned. A non-positive or fractional EMBEDDING_DIM would
  // truncate external vectors to an empty/short prefix (silent recall
  // poison), a blank model cannot be routed, and an unknown kind would be
  // forwarded as a bogus input_type to the external endpoint.
  // Brain blueprint body31: same scalar re-read hole as chatComplete —
  // a getter EMBEDDING_DIM validated at 2 and read 0 at truncation,
  // returning an empty vector to poison recall, and a getter model
  // validated non-blank then routed under "". Snapshot once.
  const dim = config.EMBEDDING_DIM;
  const rawEmbeddingModel = config.EMBEDDING_MODEL;
  const embeddingProvider = config.EMBEDDING_PROVIDER;
  const rawEmbeddingApiBase = config.EMBEDDING_API_BASE;
  if (!Number.isInteger(dim) || dim < 1 || dim > MAX_EMBEDDING_DIM) throw new Error(`embedMany: EMBEDDING_DIM must be a positive integer up to ${MAX_EMBEDDING_DIM}`);
  if (typeof rawEmbeddingModel !== "string" || rawEmbeddingModel.trim() === "") throw new Error("embedMany: EMBEDDING_MODEL must not be blank");
  // Brain blueprint body25: same padded-model hole on the embeddings
  // face — " @cf/..." failed the startsWith hold-back, the batch-size
  // regex and the bge-m3 equality (dropping truncate_inputs), routing
  // a bogus name external. Trim once; every check below uses this name.
  const embeddingModel = rawEmbeddingModel.trim();
  // Brain blueprint body29: same internal-whitespace hole on the
  // embeddings face (see chatComplete) — no shipped embedding model
  // name contains whitespace; fail closed before any call.
  if (/\s/.test(embeddingModel) || CONTROL_CHARS.test(embeddingModel) || NON_ASCII.test(embeddingModel) || badModelName(embeddingModel)) throw new Error("embedMany: EMBEDDING_MODEL must not contain whitespace, control or non-ASCII characters");
  if (embeddingModel.length > MAX_MODEL_CHARS) throw new Error(`embedMany: EMBEDDING_MODEL is too long (over ${MAX_MODEL_CHARS} chars)`);
  if (kind !== "passage" && kind !== "query") throw new Error("embedMany: kind must be passage or query");
  // Brain blueprint body6: an unknown provider must not silently fall back
  // to Workers AI with a non-@cf model (bogus route, burned quota), and the
  // external base must be a clean https URL before any call is made.
  if (embeddingProvider !== "workers-ai" && embeddingProvider !== "external") throw new Error("embedMany: EMBEDDING_PROVIDER must be workers-ai or external");
  const external = embeddingProvider === "external" && !embeddingModel.startsWith("@cf/");
  // Brain blueprint body26: same padded-base hole on the embeddings face.
  const embeddingApiBase = external ? cleanExternalBase(rawEmbeddingApiBase, "embedMany: EMBEDDING_API_BASE") : rawEmbeddingApiBase;
  // The external path batches at a conservative 25 whatever the model: the
  // endpoint behind gw allows 40 calls/minute, and small batches keep a long
  // note's chunks to a handful of calls.
  const size = external ? 25 : embedBatchSize(embeddingModel);
  // Brain blueprint body89: identical texts in one call (repeated chunks
  // in a long note, the same query text twice) were embedded once per
  // occurrence, burning quota and rate-limit budget for vectors that
  // are identical by construction. Embed each distinct text once, in
  // first-occurrence order, then map back to the caller's order with a
  // copy per position so a caller mutating one vector cannot poison
  // its duplicates.
  const unique: string[] = [...new Set(snapshot)];
  let workersDim: number | undefined;
  // Brain blueprint body60: shared across external batches so a raw
  // dimension change between batches is caught, not just within one.
  // Brain blueprint body91: the external key was re-read from env for
  // every batch, so a getter/rotating env could send batch 1 under one
  // credential and batch 2 under another (different account/quota, and
  // a mid-call revocation failing a half-embedded note). Resolve the
  // key once here — missing key also fails before any batch runs —
  // and every batch of this call uses that one credential.
  const externalKeyOnce = external ? externalKey(env.EMBEDDING_API_KEY) : undefined;
  if (external && !externalKeyOnce) throw new Error("embedMany: the external embedding provider is configured but the EMBEDDING_API_KEY secret is not set");
  const externalTarget = { model: embeddingModel, base: embeddingApiBase, dim, key: externalKeyOnce, rawDim: undefined as number | undefined, identity: {} as Record<string, unknown> };
  const workersIdentity: Record<string, unknown> = {};
  // Brain blueprint body92: batches ran strictly one after another, so
  // a long note paid every batch's upstream latency in series on the
  // brain-write path. Run batches with bounded concurrency (4: well
  // inside the gw 40/min budget, retries still absorb 429s), keep
  // results indexed by batch so caller order is exact, and let any
  // batch failure reject the whole call — no partial pairing. Shared
  // rawDim/identity pinning still catches cross-batch swaps: whichever
  // batch lands first pins, the rest must match.
  // Brain blueprint body94: body93 stopped new batches after the
  // first failure, but batches already in flight kept running (and
  // retrying 429/503s) to completion on a call already doomed to
  // throw — quota burned exactly when the upstream is degraded.
  // One controller for the pool: first failure aborts in-flight
  // external fetches outright and stops Workers retries.
  const poolAbort = new AbortController();
  const runBatch = async (batch: string[]): Promise<number[][]> => {
    if (external) {
      return embedExternalBatch(batch, env, externalTarget, kind, poolAbort.signal);
    }
    const input = embeddingModel === "@cf/baai/bge-m3" ? { text: batch, truncate_inputs: true } : { text: batch };
    // Workers AI requires `as any` here — the SDK types don't cover all models
    const result = await runWorkers<any>(env, embeddingModel, input, WORKERS_EMBEDDING_TIMEOUT_MS, "embedMany", poolAbort.signal);
    // Brain blueprint body57: body13 gated an error payload beside a
    // chat answer, but both embedding faces ignored an error channel
    // beside clean vectors — a partial/degraded upstream result was
    // paired with texts and written to the index as if complete.
    // Present non-empty error fields fail closed on both faces;
    // null/empty placeholders pass.
    if (result?.error !== undefined && result?.error !== null && result.error !== "" &&
        (!Array.isArray(result.error) || result.error.length > 0)) {
      throw new Error("embedMany: Workers AI embeddings response carries an error");
    }
    // Brain blueprint body58: body55 gated extra-channel fields beside
    // a chat answer, but both embedding faces silently dropped them
    // beside clean vectors — thinking / citations / message /
    // response / output_text on the Workers result, the external
    // payload or a row passed as a complete result and was written
    // to the index. We never request those channels; known shipped
    // fields pass, other non-empty extra fields fail closed, empty
    // placeholders pass.
    if (result && typeof result === "object") {
      for (const [k, v] of Object.entries(result)) {
        if (["data", "shape", "error", "usage", "model", "object", "id", "created", "system_fingerprint"].includes(k)) continue;
        if (v === undefined || v === null || v === "") continue;
        if (Array.isArray(v) && v.length === 0) continue;
        throw new Error("embedMany: Workers AI embeddings response carries an extra channel field");
      }
    }
    // Brain blueprint body73: body46 gated the object-identity claim
    // on the external embeddings face, and body58 allowed the field
    // on the Workers face without reading it — a Workers result
    // claiming object "chat.completion" (or a non-string claim)
    // beside clean vectors was paired with texts and written to the
    // index, the upstream's own identity declaration contradicting
    // the payload. A present object must say list, mirroring the
    // external face; absent/null passes (the shipped Workers shape
    // reports shape/data, no object).
    if (result?.object !== undefined && result?.object !== null && result.object !== "list") {
      throw new Error("embedMany: Workers AI embeddings response object is not a list");
    }
    // Brain blueprint body61: body58 allowed the model field on both
    // embedding faces but never read it — a result claiming a
    // different model beside clean vectors was paired with texts and
    // written to the index, a model swap whose vectors are not
    // comparable with the rest, the identity mirror of body59's
    // shape claim. A present model must name the requested model;
    // absent/null passes (not every model reports it).
    if (result?.model !== undefined && result?.model !== null && result.model !== embeddingModel) {
      throw new Error("embedMany: Workers AI embeddings response model does not match the requested model");
    }
    // Brain blueprint body63: same usage-claim gate as the chat faces.
    if (invalidUsage(result?.usage)) {
      throw new Error("embedMany: Workers AI embeddings response usage is inconsistent");
    }
    // Brain blueprint body64: same identity-claim gate as chat.
    if (invalidIdentity(result) || pinIdentity(workersIdentity, result)) {
      throw new Error("embedMany: Workers AI embeddings response identity is inconsistent");
    }
    const data = result?.data as number[][] | undefined;
    if (!Array.isArray(data) || data.length !== batch.length) throw new Error(`embedMany: expected ${batch.length} vectors, got ${data?.length ?? 0}`);
    // Brain blueprint body59: body58 allowed the Workers shape field
    // but never read it — a result claiming shape [2, dim] or
    // [batch, otherDim] beside one batch of vectors was paired with
    // texts and written to the index, the upstream's own declaration
    // contradicting the payload it shipped. A present shape must say
    // exactly [batch, EMBEDDING_DIM]; absent/null passes (not every
    // model reports it).
    if (result?.shape !== undefined && result?.shape !== null &&
        (!Array.isArray(result.shape) || result.shape.length !== 2 ||
         result.shape[0] !== batch.length || result.shape[1] !== dim)) {
      throw new Error("embedMany: Workers AI embeddings response shape does not match the vectors");
    }
    // Brain blueprint body2: same fail-closed contract as external path.
    // A non-finite, empty or all-zero Workers AI vector would silently
    // poison cosine recall; reject whole batch, never pair partial.
    // Brain blueprint body98: body2's every() gate skipped sparse holes
    // (copied onward as undefined) and passed extreme magnitudes —
    // [1e308, 1e308] or [5e-324, 0] are finite non-zero float64, but
    // the float32 index casts them to Inf / 0, the exact zero-vector
    // poison body2 exists to refuse (the external face renormalizes
    // to unit length; Workers rows go in as-is). Every slot must hold
    // a finite number and the largest component must survive float32
    // finite and non-zero; shipped unit vectors sit near 0.1.
    for (const row of data) {
      let maxAbs = 0;
      let denseFinite = Array.isArray(row) && row.length > 0;
      if (denseFinite) {
        for (let i = 0; i < row.length; i++) {
          const v = row[i];
          if (typeof v !== "number" || !Number.isFinite(v)) { denseFinite = false; break; }
          if (Math.abs(v) > maxAbs) maxAbs = Math.abs(v);
        }
      }
      if (!denseFinite || maxAbs < 1.4e-45 || maxAbs > 3.4e38) {
        throw new Error("embedMany: Workers AI embeddings response has no finite non-zero float32-survivable vector");
      }
      // Brain blueprint body3: vectors of mixed dimension cannot share one
      // cosine index; a short/long row would poison recall silently.
      if (workersDim === undefined) workersDim = row.length;
      else if (row.length !== workersDim) throw new Error("embedMany: Workers AI embeddings response has inconsistent vector dimension");
      // Brain blueprint body4: consistent with each other is not enough —
      // the vector must match the index dimension (EMBEDDING_DIM), or a
      // model swap silently writes vectors the index cannot compare.
      if (row.length !== dim) throw new Error("embedMany: Workers AI vector dimension does not match EMBEDDING_DIM");
    }
    // Brain blueprint body90: Workers rows were returned by reference,
    // so a caller mutating a vector also mutated the upstream result
    // object (shared/cached by the binding) and could poison a later
    // call reusing it. Copy each row; external rows are already fresh
    // arrays from truncateRenormalize.
    return data.map(row => [...row]);
  };
  const batches: string[][] = [];
  for (let i = 0; i < unique.length; i += size) batches.push(unique.slice(i, i + size));
  const batchResults: number[][][] = new Array(batches.length);
  let nextBatch = 0;
  // Brain blueprint body93: body92's pool rejected on the first batch
  // failure via Promise.all, but the other pool workers kept claiming
  // and running the remaining batches — burning quota/rate budget on
  // a call already doomed to throw, worst exactly when the upstream
  // is degraded. First failure stops new batches from starting;
  // in-flight batches settle, the original error still rejects.
  let batchFailed = false;
  let firstError: unknown;
  const poolWorker = async (): Promise<void> => {
    for (;;) {
      if (batchFailed) return;
      const index = nextBatch++;
      if (index >= batches.length) return;
      try {
        batchResults[index] = await runBatch(batches[index]);
      } catch (e) {
        if (!batchFailed) {
          batchFailed = true;
          firstError = e;
          poolAbort.abort(e);
        }
        return;
      }
    }
  };
  // Brain blueprint body95: Promise.all rejected on the first
  // worker while its siblings were still in flight — orphan
  // batches kept burning quota after embedMany had already thrown
  // to a caller that moved on (or whose isolate was torn down
  // mid-write). Settle every worker first; body94's abort plus
  // abortable backoff keep that wait short, and the first error
  // still rejects unchanged.
  await Promise.allSettled(Array.from({ length: Math.min(4, batches.length) }, () => poolWorker()));
  if (batchFailed) throw firstError;
  const out: number[][] = batchResults.flat();
  if (unique.length === snapshot.length) return out;
  const byText = new Map(unique.map((t, i) => [t, out[i]]));
  return snapshot.map(t => [...byText.get(t)!]);
}

/**
 * Fork patch #3: one batch against the external OpenAI-compatible /embeddings
 * endpoint (config.EMBEDDING_API_BASE, reached through gw). Response rows are
 * matched back to the batch by their `index`, then every vector is cut to
 * config.EMBEDDING_DIM and re-normalized — the model emits more dimensions
 * than Vectorize can store, and a truncated prefix only stays comparable
 * (cosine) at unit length. Same contract as the Workers AI path above: a
 * count mismatch throws rather than pairing a vector with the wrong text.
 */
async function embedExternalBatch(batch: readonly string[], env: Env, target: { model: string; base: string; dim: number; key?: string; rawDim?: number; identity?: Record<string, unknown> }, kind: EmbedKind, signal?: AbortSignal): Promise<number[][]> {
  const key = target.key ?? externalKey(env.EMBEDDING_API_KEY);
  if (!key) throw new Error("embedMany: the external embedding provider is configured but the EMBEDDING_API_KEY secret is not set");
  const response = await fetchExternal(`${target.base.replace(/\/+$/, "")}/embeddings`, {
    method: "POST",
    redirect: "manual",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({ model: target.model, input: batch, input_type: kind, encoding_format: "float" }),
  }, EXTERNAL_EMBEDDING_TIMEOUT_MS, signal);
  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    throw new Error(`embedMany: external embeddings endpoint returned HTTP ${response.status}`);
  }
  const payload = await readJsonCapped(response, MAX_EXTERNAL_EMBEDDING_RESPONSE_BYTES, "embedMany: external embeddings");
  // Brain blueprint body46: same identity hole on the embeddings face —
  // a payload/row object claiming to be something else (a chat
  // completion shape carrying a data array) was paired with texts and
  // written to the index. Present object fields must say list/embedding.
  if (payload?.object !== undefined && payload?.object !== null && payload.object !== "list") {
    throw new Error("embedMany: external embeddings response object is not a list");
  }
  // Brain blueprint body57: same error-channel gate as the Workers
  // face above, at payload and row level.
  if (payload?.error !== undefined && payload?.error !== null && payload.error !== "" &&
      (!Array.isArray(payload.error) || payload.error.length > 0)) {
    throw new Error("embedMany: external embeddings response carries an error");
  }
  // Brain blueprint body58: same extra-channel gate as the Workers
  // face above, at payload and row level.
  const extraChannel = (obj: any, allowed: string[]) => {
    if (!obj || typeof obj !== "object") return false;
    for (const [k, v] of Object.entries(obj)) {
      if (allowed.includes(k)) continue;
      if (v === undefined || v === null || v === "") continue;
      if (Array.isArray(v) && v.length === 0) continue;
      return true;
    }
    return false;
  };
  if (extraChannel(payload, ["id", "object", "data", "model", "usage", "error", "created", "system_fingerprint"])) {
    throw new Error("embedMany: external embeddings response carries an extra channel field");
  }
  // Brain blueprint body61: same model-claim gate as the Workers
  // face above.
  if (payload?.model !== undefined && payload?.model !== null && payload.model !== target.model) {
    throw new Error("embedMany: external embeddings response model does not match the requested model");
  }
  // Brain blueprint body63: same usage-claim gate as the chat faces.
  if (invalidUsage(payload?.usage)) {
    throw new Error("embedMany: external embeddings response usage is inconsistent");
  }
  // Brain blueprint body64: same identity-claim gate as chat.
  target.identity ??= {};
  if (invalidIdentity(payload) || pinIdentity(target.identity, payload)) {
    throw new Error("embedMany: external embeddings response identity is inconsistent");
  }
  const rows = payload?.data as { index?: number; embedding?: number[]; object?: string; error?: unknown }[] | undefined;
  if (!Array.isArray(rows) || rows.length !== batch.length) throw new Error(`embedMany: expected ${batch.length} vectors, got ${rows?.length ?? 0}`);
  // Brain blueprint: a vector paired with the wrong text silently poisons
  // recall. Sorting alone does not prove the pairing — duplicate, missing,
  // out-of-range or non-integer indices must fail closed, as must non-finite
  // components (NaN/Infinity would survive truncation and corrupt cosine).
  const seen = new Set<number>();
  for (const row of rows) {
    if (row.object !== undefined && row.object !== null && row.object !== "embedding") {
      throw new Error("embedMany: external embeddings response row object is not an embedding");
    }
    if (row.error !== undefined && row.error !== null && row.error !== "" &&
        (!Array.isArray(row.error) || row.error.length > 0)) {
      throw new Error("embedMany: external embeddings response row carries an error");
    }
    if (extraChannel(row, ["index", "embedding", "object", "error"])) {
      throw new Error("embedMany: external embeddings response row carries an extra channel field");
    }
    const rowIndex = row.index;
    if (rowIndex === undefined || !Number.isInteger(rowIndex) || rowIndex < 0 || rowIndex >= batch.length || seen.has(rowIndex)) {
      throw new Error("embedMany: external embeddings response has duplicate or out-of-range index");
    }
    seen.add(rowIndex);
    if (!Array.isArray(row.embedding) || row.embedding.length < target.dim || !row.embedding.every(v => typeof v === "number" && Number.isFinite(v))) {
      throw new Error("embedMany: external embeddings response row has no finite embedding array");
    }
    // Brain blueprint body60: body3 gated mixed dimensions on the
    // Workers face, but external rows were only checked against the
    // truncation floor — rows of raw length 3 and 2 (or a raw length
    // changing between batches) were truncated to the same prefix
    // length and written to the index, hiding a model swap whose
    // prefixes are not comparable. Every row, in every batch, must
    // share one raw dimension.
    if (target.rawDim === undefined) target.rawDim = row.embedding.length;
    else if (row.embedding.length !== target.rawDim) {
      throw new Error("embedMany: external embeddings response has inconsistent vector dimension");
    }
  }
  const ordered = [...rows].sort((a, b) => (a.index as number) - (b.index as number));
  return ordered.map(row => truncateRenormalize(row.embedding as number[], target.dim));
}

/** The first `dim` components of `vector`, scaled back to unit length.
 * A zero-energy prefix fails closed: a zero vector poisons cosine recall. */
function truncateRenormalize(vector: readonly number[], dim: number): number[] {
  const sliced = vector.slice(0, dim);
  // Scale by the largest component first: squaring finite-but-huge values
  // overflows to Infinity (norm Infinity -> all-zero vector) and squaring
  // finite-but-tiny values underflows to 0 (false zero-energy rejection).
  const scale = Math.max(...sliced.map(v => Math.abs(v)));
  if (scale === 0) throw new Error("embedMany: external embedding prefix has zero energy");
  let sum = 0;
  for (const v of sliced) { const u = v / scale; sum += u * u; }
  const norm = Math.sqrt(sum);
  return sliced.map(v => v / scale / norm);
}
