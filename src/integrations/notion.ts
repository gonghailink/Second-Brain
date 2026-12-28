/**
 * Second Brain — Notion provider.
 *
 * Mirrors every page shared with the user's internal Notion connection into
 * memory. Notion's sharing model IS the selection mechanism: users share pages
 * (and their subtrees) with the connection in Notion, and the search listing
 * returns exactly that set.
 */

import type { IntegrationEnv, IntegrationProvider, ItemMapEntry, MirrorStore, SyncOutcome } from "./framework";
import { ItemMapDeltas, loadIntegration, updateIntegration } from "./framework";
import { hasLoneSurrogate, sliceWholeChars, stripLoneSurrogates } from "../text/chunk";

// ─── API client ───────────────────────────────────────────────────────────────

const NOTION_API_BASE = "https://api.notion.com/v1";
const NOTION_VERSION = "2022-06-28";

// Bounds tuned for the Workers free-plan budget of 50 external fetches per
// invocation: a full sync batch costs ≤ MAX_LISTING_REQUESTS +
// SYNC_PAGE_BATCH × (ROOT_BLOCK_REQUESTS + NESTED_BLOCK_REQUESTS) ≈ 35.
const SEARCH_PAGE_SIZE = 100;
const MAX_LISTING_REQUESTS = 5;    // ≤ 500 accessible pages listed per sync
export const SYNC_PAGE_BATCH = 5;  // pages ingested per sync call; callers loop on `remaining`
const BLOCK_PAGE_SIZE = 100;
const ROOT_BLOCK_REQUESTS = 2;     // ≤ 200 top-level blocks per page
const NESTED_BLOCK_REQUESTS = 4;   // one level of children for the first 4 nested blocks
const MAX_PAGE_CONTENT_CHARS = 8000;

// Brain147: the response bytes were capped (8MiB) but the page-meta fields
// inside were trusted as-is — an unbounded/non-string id, title, url or
// last_edited_time went straight into the mirror entry (buildPageContent
// capped only the body, so a multi-MB title/url became the memory) and into
// the itemMap version (which the stored-record rebuild then drops, so the
// page resyncs forever); a lone-surrogate id/title encodes to U+FFFD and
// collides; a non-array results or non-string next_cursor broke the listing.
// Rebuild to producer shape (Notion ids are UUIDs, titles/urls bounded).
const cleanBounded = (v: unknown, max: number): string =>
  typeof v === "string" ? sliceWholeChars(stripLoneSurrogates(v), max) : "";
const validPageId = (v: unknown): v is string =>
  typeof v === "string" && v.length > 0 && v.length <= 128
  && !/[\s\u0000-\u001f\u007f]/.test(v) && !hasLoneSurrogate(v);

// Firewall: api.notion.com is a fixed official domain and page_size bounds
// every listing (≤100 pages/blocks per response), but the response bytes are
// still upstream-controlled — `res.json()` buffered a huge (or endless) body
// whole into isolate memory, the same hole the ICS/IMAP/external-AI caps
// closed. Member connect/sync actions trigger these calls, so a broken or
// compromised upstream could OOM the isolate on demand. 8MiB is generous
// against a legitimate 100-item page/block listing.
export const MAX_NOTION_RESPONSE_BYTES = 8 * 1024 * 1024;

// Brain155: JSON is UTF-8 by definition; decode fatally so invalid bytes
// reject instead of silently rewriting page text to U+FFFD before parse.
export async function readNotionJsonCapped(res: Response): Promise<any> {
  const declared = Number(res.headers?.get?.("content-length"));
  if (Number.isFinite(declared) && declared > MAX_NOTION_RESPONSE_BYTES) {
    await res.body?.cancel().catch(() => {});
    throw new Error(`Notion: response too large (over ${MAX_NOTION_RESPONSE_BYTES} bytes)`);
  }
  // Brain212: a body-less response bypassed both caps via res.json();
  // a real Response with no body carries no JSON, reject it named.
  if (!res.body) throw new Error("Notion: response has no body");
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_NOTION_RESPONSE_BYTES) {
      await reader.cancel().catch(() => {});
      throw new Error(`Notion: response too large (over ${MAX_NOTION_RESPONSE_BYTES} bytes)`);
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(merged);
  // Brain209: the 8MiB cap bounds bytes, not nesting -- a compromised or
  // broken upstream could nest an unknown field thousands deep inside the
  // byte budget and hand JSON.parse (and every recursive walk after it) a
  // stack-depth bomb, though every field this module reads sits ~8 deep
  // (results > page > properties > prop > title > rich text > annotations).
  // Scan bracket depth outside strings first; over-deep rejects whole,
  // exactly like an oversized body.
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
      if (++depth > 64) throw new Error("Notion: response nested too deep (over 64)");
    } else if (ch === "}" || ch === "]") depth--;
  }
  return JSON.parse(text);
}

async function notionFetch(token: string, path: string, init?: RequestInit): Promise<any> {
  const res = await fetch(`${NOTION_API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Notion-Version": NOTION_VERSION,
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
    },
  });
  if (!res.ok) {
    let message = `Notion API error (${res.status})`;
    try {
      const body = await readNotionJsonCapped(res);
      if (body?.message) message = `Notion: ${sliceWholeChars(stripLoneSurrogates(String(body.message)), 500)}`; // body120 whole-char cap
    } catch { /* non-JSON/oversized error body — keep the status message */ }
    throw new Error(message);
  }
  return readNotionJsonCapped(res);
}

// Validate an internal-connection token and return the workspace name for the
// settings UI's "Connected to …" confirmation.
export async function notionValidateToken(token: string): Promise<string> {
  const me = await notionFetch(token, "/users/me");
  return cleanBounded(me?.bot?.workspace_name, 200) || cleanBounded(me?.name, 200) || "Notion workspace";
}

export interface NotionPageMeta {
  id: string;
  lastEdited: string;
  title: string;
  url: string;
  archived: boolean;
}

// List every page the connection can access.
export async function notionListPages(token: string): Promise<{ pages: NotionPageMeta[]; complete: boolean }> {
  const pages: NotionPageMeta[] = [];
  const seen = new Set<string>();
  let cursor: string | undefined;
  let complete = false;
  for (let i = 0; i < MAX_LISTING_REQUESTS; i++) {
    const body: Record<string, unknown> = {
      filter: { property: "object", value: "page" },
      page_size: SEARCH_PAGE_SIZE,
    };
    if (cursor) body.start_cursor = cursor;
    const data = await notionFetch(token, "/search", { method: "POST", body: JSON.stringify(body) });
    const results = Array.isArray(data?.results) ? data.results.slice(0, SEARCH_PAGE_SIZE) : [];
    for (const p of results as any[]) {
      if (p?.object !== "page" || !validPageId(p.id) || seen.has(p.id)) continue;
      seen.add(p.id);
      pages.push({
        id: p.id,
        lastEdited: cleanBounded(p.last_edited_time, 64),
        title: extractPageTitle(p),
        url: cleanBounded(p.url, 2048),
        archived: p.archived === true || p.in_trash === true,
      });
    }
    if (!data?.has_more) { complete = true; break; }
    // A malformed cursor cannot continue the listing; stay incomplete so a
    // truncated listing never triggers deletions.
    if (typeof data.next_cursor !== "string" || data.next_cursor.length === 0
      || data.next_cursor.length > 512 || hasLoneSurrogate(data.next_cursor)) break;
    cursor = data.next_cursor;
  }
  return { pages, complete };
}

// A page's title lives in whichever property has type "title" (name varies by
// parent database; standalone pages use "title").
export function extractPageTitle(page: any): string {
  const props = page?.properties ?? {};
  // Brain214: scan at most 1024 property keys — a flood of non-title
  // properties previously iterated every key in the 8MiB reply.
  for (const key of Object.keys(props).slice(0, 1024)) {
    const prop = props[key];
    if (prop?.type === "title" && Array.isArray(prop.title)) {
      const text = cleanBounded(
        prop.title.slice(0, 100).map((t: any) => (typeof t?.plain_text === "string" ? t.plain_text : "")).join(""),
        1000,
      ).trim();
      if (text) return text;
    }
  }
  return "Untitled";
}

function blockText(block: any): string {
  const data = block?.[block?.type];
  const rich = data?.rich_text;
  if (!Array.isArray(rich)) return "";
  return stripLoneSurrogates(
    rich.slice(0, 1000).map((t: any) => (typeof t?.plain_text === "string" ? t.plain_text : "")).join(""),
  );
}

// Flatten Notion blocks to plain text for embedding. Nested children (attached
// as `_children` by notionFetchPageText) indent one level per depth.
export function flattenBlocks(blocks: any[], depth = 0): string {
  // Brain214: _children recursion and the block scan were unbounded for
  // any caller handing in a crafted tree; legitimate fetches attach one
  // level and ≤200 blocks. Cap both, truncate rather than stack-overflow.
  if (depth > 32) return "";
  const indent = "  ".repeat(depth);
  const lines: string[] = [];
  for (const block of (blocks ?? []).slice(0, 1000)) {
    const text = blockText(block);
    let line = "";
    switch (block?.type) {
      case "heading_1": line = `# ${text}`; break;
      case "heading_2": line = `## ${text}`; break;
      case "heading_3": line = `### ${text}`; break;
      case "bulleted_list_item":
      case "numbered_list_item": line = `- ${text}`; break;
      case "to_do": line = `[${block.to_do?.checked ? "x" : " "}] ${text}`; break;
      case "quote":
      case "callout": line = `> ${text}`; break;
      case "code": line = "```" + (block.code?.language ?? "") + "\n" + text + "\n```"; break;
      case "divider": line = "---"; break;
      // Child pages sync as their own entries when shared — reference, don't inline.
      case "child_page": line = `[Sub-page: ${block.child_page?.title ?? "Untitled"}]`; break;
      case "child_database": line = `[Database: ${block.child_database?.title ?? "Untitled"}]`; break;
      case "bookmark": line = block.bookmark?.url ?? ""; break;
      default: line = text; // paragraph, toggle, and anything else with rich_text
    }
    if (line.trim()) lines.push(indent + line);
    if (Array.isArray(block?._children) && block._children.length) {
      const childText = flattenBlocks(block._children, depth + 1);
      if (childText) lines.push(childText);
    }
  }
  return lines.join("\n");
}

async function notionListChildren(token: string, blockId: string, maxRequests: number): Promise<any[]> {
  const blocks: any[] = [];
  let cursor: string | undefined;
  for (let i = 0; i < maxRequests; i++) {
    const qs = new URLSearchParams({ page_size: String(BLOCK_PAGE_SIZE) });
    if (cursor) qs.set("start_cursor", cursor);
    const data = await notionFetch(token, `/blocks/${blockId}/children?${qs}`);
    // Brain212: unlike the search listing (sliced to page_size), the block
    // listing spread `results` whole — a non-array threw on spread, and an
    // upstream returning millions of tiny entries inside the 8MiB cap blew
    // the spread/flatten walk despite page_size=100. Rebuild to producer
    // shape, and validate the cursor like notionListPages does.
    if (Array.isArray(data?.results)) blocks.push(...data.results.slice(0, BLOCK_PAGE_SIZE));
    if (!data?.has_more) break;
    if (typeof data.next_cursor !== "string" || data.next_cursor.length === 0
      || data.next_cursor.length > 512 || hasLoneSurrogate(data.next_cursor)) break;
    cursor = data.next_cursor;
  }
  return blocks;
}

// Fetch a page's content as flattened text. One level of nesting only
// (indented bullets, toggle bodies) under a bounded request budget — deep
// trees truncate rather than risk the Worker's subrequest limit.
export async function notionFetchPageText(token: string, pageId: string): Promise<string> {
  const blocks = await notionListChildren(token, pageId, ROOT_BLOCK_REQUESTS);
  let nestedBudget = NESTED_BLOCK_REQUESTS;
  for (const block of blocks) {
    if (nestedBudget <= 0) break;
    if (block?.has_children && block.type !== "child_page" && block.type !== "child_database") {
      nestedBudget--;
      try {
        block._children = await notionListChildren(token, block.id, 1);
      } catch (e) {
        console.error(`Notion nested block fetch failed for ${block.id} (non-fatal):`, e);
      }
    }
  }
  return flattenBlocks(blocks);
}

// Title + source URL lead the content: the title sharpens embedding quality,
// and the URL lets recall results link back to the live page.
export function buildPageContent(title: string, url: string, text: string): string {
  // Brain blueprint body114: whole-char cap, never split an astral pair.
  const body = text.length > MAX_PAGE_CONTENT_CHARS ? `${sliceWholeChars(text, MAX_PAGE_CONTENT_CHARS)}\n…` : text;
  return [`# ${cleanBounded(title, 1000) || "Untitled"}`, cleanBounded(url, 2048), "", body].join("\n").trim();
}

// ─── Sync planning ────────────────────────────────────────────────────────────
// Per-page version comparison against the itemMap (not a global cursor):
// robust to Notion's minute-granularity timestamps, and a partially-processed
// batch simply leaves the unprocessed pages "changed" for the next run.

export interface SyncPlan {
  changed: NotionPageMeta[]; // new or edited, oldest first so partial batches converge
  deleted: string[];         // page ids whose mirrors should be removed
}

export function computeSyncPlan(
  pages: NotionPageMeta[],
  itemMap: Record<string, ItemMapEntry>,
  listingComplete: boolean,
): SyncPlan {
  // Item ids are arbitrary external strings, so a plain bracket read can hit an
  // inherited name ("constructor", "__proto__") and report a mirror that is not there.
  const mirrored = (id: string) => (Object.hasOwn(itemMap, id) ? itemMap[id] : undefined);

  const changed = pages
    .filter(p => !p.archived && mirrored(p.id)?.version !== p.lastEdited)
    .sort((a, b) => (a.lastEdited < b.lastEdited ? -1 : 1));

  const deleted: string[] = [];
  // Archived/trashed pages are an explicit delete signal even on a truncated listing.
  for (const p of pages) {
    if (p.archived && mirrored(p.id)) deleted.push(p.id);
  }
  // Silent disappearance (page unshared or connection access revoked) is only
  // trustworthy when the listing was complete — a truncated listing must never
  // trigger deletions.
  if (listingComplete) {
    const listed = new Set(pages.map(p => p.id));
    for (const id of Object.keys(itemMap)) {
      if (!listed.has(id)) deleted.push(id);
    }
  }
  return { changed, deleted };
}

// ─── Sync loop ────────────────────────────────────────────────────────────────

async function runNotionSync(env: IntegrationEnv, store: MirrorStore): Promise<SyncOutcome> {
  const record = await loadIntegration(env, notionProvider.id);
  if (!record) return { ok: false, error: "Notion is not connected" };

  let pages: NotionPageMeta[];
  let complete: boolean;
  try {
    ({ pages, complete } = await notionListPages(record.credentials.token));
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    await updateIntegration(env, notionProvider.id, (r) => {
      r.status = "error";
      r.lastSyncError = error;
      r.updatedAt = Date.now();
    });
    return { ok: false, error };
  }

  const plan = computeSyncPlan(pages, record.itemMap, complete);
  const batch = plan.changed.slice(0, SYNC_PAGE_BATCH);

  // `record` is only the read snapshot (credentials, plan input). Writes are
  // deltas, applied to a freshly read record at save time (#348); in-batch
  // lookups go through the deltas so they see this run's earlier work.
  const delta = new ItemMapDeltas(record.itemMap);

  let created = 0, updated = 0, failed = 0;
  for (const page of batch) {
    try {
      const text = await notionFetchPageText(record.credentials.token, page.id);
      const content = buildPageContent(page.title, page.url, text);
      const existing = delta.get(page.id);
      const result = existing ? await store.updateEntry(existing.entryId, content) : "not_found";
      if (result === "updated") {
        delta.put(page.id, { entryId: existing!.entryId, version: page.lastEdited });
        updated++;
      } else if (result === "busy") {
        // Still live, just lost every compare-and-set: leave the item map untouched so the
        // next sync retries this same page rather than duplicating it (round 2 adversary).
        failed++;
      } else {
        // New page — or its mirror was deleted out-of-band; (re-)create it.
        const entryId = await store.createEntry(content, [notionProvider.id], notionProvider.id);
        delta.put(page.id, { entryId, version: page.lastEdited });
        created++;
      }
    } catch (e) {
      // Per-page failure is non-fatal: the itemMap doesn't advance for this
      // page, so the next sync retries it.
      console.error(`Notion sync failed for page ${page.id} (non-fatal):`, e);
      failed++;
    }
  }

  let deleted = 0;
  for (const pageId of plan.deleted) {
    const mapped = delta.get(pageId);
    if (!mapped) continue;
    try {
      await store.deleteEntry(mapped.entryId);
      delta.delete(pageId);
      deleted++;
    } catch (e) {
      console.error(`Notion mirror delete failed for page ${pageId} (non-fatal):`, e);
    }
  }

  // null (disconnected mid-sync) needs no handling: nothing left to record against.
  await updateIntegration(env, notionProvider.id, (r) => {
    delta.applyTo(r.itemMap);
    r.status = "connected";
    r.lastSyncedAt = Date.now();
    r.lastSyncError = null;
    r.updatedAt = Date.now();
  });

  return {
    ok: true,
    created,
    updated,
    deleted,
    failed,
    remaining: plan.changed.length - batch.length,
    total: pages.filter(p => !p.archived).length,
  };
}

export const notionProvider: IntegrationProvider = {
  id: "notion",
  name: "Notion",
  category: "knowledge",
  validateToken: notionValidateToken,
  sync: runNotionSync,
};
