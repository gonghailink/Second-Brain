/**
 * REST write-body cap firewall (registry: docs/firewall-registry/README.md).
 *
 * Every password face now carries a brake and a body cap, but the REST
 * write routes behind requireIdentity (capture/append/update/chat/admin/…)
 * still read `request.json()` unbounded: one member token (or a guessing
 * flood that never authenticates) could stream an arbitrarily large body
 * into isolate memory before any field-level limit (content ≤128KB) ever
 * runs. The cap sits in the default handler, measured on the actual byte
 * stream, before identity resolution burns a D1 read.
 *
 * POST /import resends the whole export file per page (its own paging
 * contract), so it carries its own generous memory bound instead of the
 * 2MiB write cap — but it was the last unbounded write face: a member
 * token (or unauthenticated flood, since the cap runs before identity)
 * could stream an arbitrarily large body into isolate memory and the
 * JSON parser. /cockpit/* and /oauth/* already carry tighter caps.
 */
import { describe, it, expect } from "vitest";
import {
  capRestWriteBody,
  restBodyDenyResponse,
  REST_WRITE_MAX_BODY_BYTES,
  IMPORT_MAX_BODY_BYTES,
} from "../../src/lib/rest-body-cap";

function post(path: string, body: BodyInit): Request {
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer x" },
    body,
    // Node's fetch requires duplex for stream bodies; ignored otherwise.
    ...(body instanceof ReadableStream ? { duplex: "half" } : {}),
  } as RequestInit);
}

describe("REST write-body cap", () => {
  it("refuses an oversize write body before any handler runs", async () => {
    const big = "x".repeat(REST_WRITE_MAX_BODY_BYTES + 1);
    expect(await capRestWriteBody(post("/capture", big), "/capture")).toBeNull();
  });

  it("measures the actual stream, not content-length (chunked oversize refused)", async () => {
    const chunk = new Uint8Array(REST_WRITE_MAX_BODY_BYTES / 2 + 1);
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(chunk);
        controller.enqueue(chunk);
        controller.close();
      },
    });
    expect(await capRestWriteBody(post("/chat", stream), "/chat")).toBeNull();
  });

  it("passes an under-cap body through byte-faithfully with headers intact", async () => {
    const raw = new Uint8Array([0x7b, 0x22, 0x61, 0x22, 0x3a, 0xff, 0x7d]); // invalid UTF-8 inside
    const capped = await capRestWriteBody(post("/capture", raw), "/capture");
    expect(capped).not.toBeNull();
    expect(capped!.method).toBe("POST");
    expect(capped!.headers.get("Authorization")).toBe("Bearer x");
    expect(new Uint8Array(await capped!.arrayBuffer())).toEqual(raw);
  });

  it("leaves read methods untouched", async () => {
    const req = new Request("http://localhost/list");
    expect(await capRestWriteBody(req, "/list")).toBe(req);
  });

  it("exempts the tighter-capped faces", async () => {
    const big = "x".repeat(REST_WRITE_MAX_BODY_BYTES + 1);
    for (const path of ["/cockpit/api/call", "/oauth/token"]) {
      const req = post(path, big);
      expect(await capRestWriteBody(req, path)).toBe(req);
    }
  });

  it("/import keeps its whole-file paging headroom above the write cap", async () => {
    const body = "x".repeat(REST_WRITE_MAX_BODY_BYTES + 1);
    const capped = await capRestWriteBody(post("/import", body), "/import");
    expect(capped).not.toBeNull();
    expect((await capped!.text()).length).toBe(body.length);
  });

  it("/import refuses a body past its own memory bound, measured on the stream", async () => {
    const chunk = new Uint8Array(IMPORT_MAX_BODY_BYTES / 2 + 1);
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(chunk);
        controller.enqueue(chunk);
        controller.close();
      },
    });
    expect(await capRestWriteBody(post("/import", stream), "/import")).toBeNull();
  });

  it("denial is 413, private no-store, and carries no CORS wildcard", async () => {
    const res = restBodyDenyResponse();
    expect(res.status).toBe(413);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(res.headers.get("Access-Control-Allow-Origin")).toBeNull();
    expect(await res.json()).toEqual({ ok: false, error: "body_too_large" });
  });
});
