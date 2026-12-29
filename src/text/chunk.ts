import { CHUNK_MAX_CHARS, CHUNK_OVERLAP_CHARS } from "../constants";

// Brain blueprint body104: chunk boundaries were raw UTF-16 code-unit
// offsets, so an astral character (emoji, CJK ext) straddling the
// maxChars end — or the overlap start of the next chunk — was split
// into lone surrogates. The mangled chunk is what gets embedded (and
// any UTF-8 encode of it silently rewrites the half-character to
// U+FFFD, the body103 alteration on the write path), so recall
// indexes text the note never contained. Pull a split end back
// before the pair (the overlap carries it whole into the next
// chunk) and push a split overlap start past it (the previous chunk
// already holds the pair whole).
function splitsPair(text: string, at: number): boolean {
  if (at <= 0 || at >= text.length) return false;
  const before = text.charCodeAt(at - 1);
  const after = text.charCodeAt(at);
  return before >= 0xd800 && before <= 0xdbff && after >= 0xdc00 && after <= 0xdfff;
}

// A lone surrogate (JSON "\ud800" escape, or a caller slicing an
// astral pair in half) is silently rewritten to U+FFFD by the first
// UTF-8 encode downstream, so text carrying one is not the text its
// author sent and distinct ids collapse onto the replacement-char
// id. Faces that dispatch, store, or display member text check with
// this before the text leaves.
export function hasLoneSurrogate(text: string): boolean {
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

// Display faces rebuild stored text for the canvas/list: a stored
// lone surrogate cannot be shown as authored (UTF-8 encode rewrites
// it to U+FFFD), so drop the half-character and keep whole pairs.
export function stripLoneSurrogates(text: string): string {
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = text.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) { out += text[i] + text[i + 1]; i++; }
    } else if (!(code >= 0xdc00 && code <= 0xdfff)) out += text[i];
  }
  return out;
}

// Brain blueprint body109: prompt builders slice stored rows to a
// char budget (digest 400, classify 500) with raw slice — an astral
// character straddling the cut left a lone high surrogate in the
// prompt, which body106's chatComplete gate now refuses outright,
// killing the whole digest/classify call over one emoji at the
// boundary (before body106 the half-character was silently rewritten
// to U+FFFD upstream). Pull a split cut back before the pair; a pair
// wholly inside the budget is kept intact.
export function sliceWholeChars(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return text.slice(0, splitsPair(text, maxChars) ? maxChars - 1 : maxChars);
}

// Brain blueprint body110: the duplicate-check sample cuts three
// windows out of a long note (head/middle/tail) with raw slice — an
// astral character straddling any window edge left a lone surrogate
// in the sample, which body105's embed gate now refuses outright,
// killing duplicate detection (and the capture awaiting it) over one
// emoji at a boundary. A split start moves past the pair, a split
// end pulls back before it; pairs wholly inside are kept intact.
export function sliceWholeRange(text: string, start: number, end: number): string {
  const s = splitsPair(text, start) ? start + 1 : start;
  const e = splitsPair(text, end) ? end - 1 : end;
  return text.slice(s, Math.max(s, e));
}

export function chunkText(text: string, maxChars = CHUNK_MAX_CHARS, overlapChars = CHUNK_OVERLAP_CHARS): string[] {
  if (text.length <= maxChars) return [text];

  const chunks: string[] = [];
  let start = 0;

  while (start < text.length) {
    let end = start + maxChars;
    if (end < text.length) {
      const lastPeriod = text.lastIndexOf(".", end);
      const lastNewline = text.lastIndexOf("\n", end);
      const breakPoint = Math.max(lastPeriod, lastNewline);
      if (breakPoint > start + maxChars / 2) end = breakPoint + 1;
      if (end - 1 > start && splitsPair(text, end)) end--;
    }
    chunks.push(text.slice(start, Math.min(end, text.length)).trim());
    // Stepping back by the overlap after the last chunk would only re-chunk its tail.
    if (end >= text.length) break;
    start = end - overlapChars;
    if (splitsPair(text, start)) start++;
  }

  return chunks.filter((c) => c.length > 0);
}
