import { describe, expect, it } from "vitest";
import {
  classifyHandLandmarks, parseGestureIntent,
} from "../../src/lib/cockpit-gesture-intent-core";

const local = { granted: true, localOnly: true };

function hand() {
  const pts = Array.from({ length: 21 },
    () => ({ x: 0.5, y: 0.9 }));
  pts[4] = { x: 0.32, y: 0.9 };
  [5, 9, 13, 17].forEach((mcp, i) => {
    const x = [0.42, 0.5, 0.58, 0.66][i];
    pts[mcp] = { x, y: 0.6 };
    pts[mcp + 3] = { x, y: 0.25 };
  });
  return pts;
}

describe("cockpit gesture intent own face", () => {
  it("inherited/hidden/accessor grant never impersonates", () => {
    const inh = Object.create(
      { granted: true, localOnly: true });
    expect((parseGestureIntent("pinch", inh) as any).reason)
      .toBe("camera_grant_required");
    const hidden: any = { localOnly: true };
    Object.defineProperty(hidden, "granted",
      { value: true, enumerable: false });
    expect((parseGestureIntent("pinch", hidden) as any).reason)
      .toBe("invalid_gesture_intent_input");
    let calls = 0;
    const acc: any = { localOnly: true };
    Object.defineProperty(acc, "granted",
      { enumerable: true,
        get() { calls++; return true; } });
    expect((parseGestureIntent("pinch", acc) as any).reason)
      .toBe("camera_grant_required");
    expect(calls).toBe(0);
    const inhLocal = Object.assign(
      Object.create({ localOnly: true }), { granted: true });
    expect((parseGestureIntent("pinch", inhLocal) as any).reason)
      .toBe("upload_recognition_forbidden");
  });
  it("ghost/symbol/null/array opts reject, never crash", () => {
    expect((parseGestureIntent("pinch",
      { ...local, sellable: 1 } as any) as any).reason)
      .toBe("invalid_gesture_intent_input");
    expect((parseGestureIntent("pinch",
      { ...local, [Symbol("s")]: 1 } as any) as any).reason)
      .toBe("invalid_gesture_intent_input");
    expect((parseGestureIntent("pinch", null as any) as any)
      .reason).toBe("invalid_gesture_intent_input");
    expect((parseGestureIntent("pinch", [] as any) as any)
      .reason).toBe("invalid_gesture_intent_input");
    const clean: any = parseGestureIntent("thumbs_up", local);
    expect(clean.ok).toBe(true);
    expect(clean.requires_confirm).toBe(true);
    expect(clean.price).toBeNull();
  });
  it("landmarks: inherited coords/slots never impersonate", () => {
    expect((classifyHandLandmarks(hand()) as any).gesture)
      .toBe("open_palm");
    const inhCoord = hand();
    inhCoord[8] = Object.create({ x: 0.42, y: 0.25 });
    (inhCoord[8] as any).y = 0.25;
    expect((classifyHandLandmarks(inhCoord) as any).reason)
      .toBe("landmark_out_of_range");
    const sparse: any = hand(); delete sparse[8];
    expect((classifyHandLandmarks(sparse) as any).reason)
      .toBe("landmark_bad");
    let calls = 0;
    const acc = hand();
    const p: any = { y: 0.25 };
    Object.defineProperty(p, "x",
      { enumerable: true, get() { calls++; return 0.42; } });
    acc[8] = p;
    expect((classifyHandLandmarks(acc) as any).reason)
      .toBe("landmark_out_of_range");
    expect(calls).toBe(0);
  });
});
