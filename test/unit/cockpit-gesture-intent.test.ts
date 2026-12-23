import { describe, expect, it } from "vitest";
// @ts-ignore plain JS client
import client from "../../public/js/cockpit-gesture-intent.js";
import {
  classifyHandLandmarks, parseGestureIntent,
  planCockpitGestureIntentFace,
} from "../../src/lib/cockpit-gesture-intent-core";

const local = { granted: true, localOnly: true };

// Build 21 landmarks: wrist origin, fingers along -y when
// extended, curled toward wrist when not.
function hand(open: boolean[], thumbTip = { x: -0.18, y: 0.35 }) {
  const pts = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.9 }));
  pts[0] = { x: 0.5, y: 0.9 };
  pts[4] = thumbTip;
  const mcpX = [0.42, 0.5, 0.58, 0.66];
  [5, 9, 13, 17].forEach((mcp, i) => {
    pts[mcp] = { x: mcpX[i], y: 0.6 };
    const tip = mcp + 3;
    pts[tip] = open[i]
      ? { x: mcpX[i], y: 0.25 }
      : { x: mcpX[i], y: 0.72 };
  });
  return pts;
}

describe("cockpit gesture intent", () => {
  it("face catalog: local-only, gestures, price null", () => {
    const r: any = planCockpitGestureIntentFace();
    expect(r.ok).toBe(true); expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.local_only).toBe(true);
    expect(r.uploaded).toBe(false);
    expect(r.gesture_count).toBe(r.gestures.length);
    expect(r.gesture_count).toBe(6);
    expect(client.validGestureIntentFace(r)).toBe(true);
    const tampered = JSON.parse(JSON.stringify(r));
    tampered.uploaded = true;
    expect(client.validGestureIntentFace(tampered)).toBe(false);
    const priced = JSON.parse(JSON.stringify(r));
    priced.price = 9;
    expect(client.validGestureIntentFace(priced)).toBe(false);
  });
  it("maps gestures onto the unified intent bus", () => {
    const sel: any = parseGestureIntent("pinch", local);
    expect(sel.ok).toBe(true); expect(sel.intent).toBe("select");
    expect(sel.channel).toBe("gesture");
    expect(sel.uploaded).toBe(false);
    const zoom: any = parseGestureIntent("two_hand_spread", local);
    expect(zoom.intent).toBe("zoom");
    const drag: any = parseGestureIntent("fist_drag", local);
    expect(drag.intent).toBe("drag");
    const nav: any = parseGestureIntent("swipe", local);
    expect(nav.intent).toBe("navigate");
    const cancel: any = parseGestureIntent("open_palm", local);
    expect(cancel.intent).toBe("cancel");
    expect(cancel.requires_confirm).toBe(false);
  });
  it("confirm gesture always requires on-screen re-confirm", () => {
    const r: any = parseGestureIntent("thumbs_up", local);
    expect(r.ok).toBe(true); expect(r.intent).toBe("confirm");
    expect(r.requires_confirm).toBe(true);
  });
  it("refuses no grant, upload recognition, unknown, low conf", () => {
    expect((parseGestureIntent("pinch",
      { localOnly: true }) as any).reason)
      .toBe("camera_grant_required");
    expect((parseGestureIntent("pinch",
      { granted: true }) as any).reason)
      .toBe("upload_recognition_forbidden");
    expect((parseGestureIntent("wave_magic", local) as any).reason)
      .toBe("unknown_gesture");
    expect((parseGestureIntent("pinch",
      { ...local, confidence: 0.4 }) as any).reason)
      .toBe("gesture_confidence_low");
    expect((parseGestureIntent("pinch",
      { ...local, confidence: 2 }) as any).reason)
      .toBe("confidence_out_of_range");
    expect((parseGestureIntent("pinch",
      { ...local, confidence: "high" }) as any).reason)
      .toBe("confidence_out_of_range");
  });
  it("classifies landmarks locally: palm, fist, pinch", () => {
    const palm: any = classifyHandLandmarks(
      hand([true, true, true, true]));
    expect(palm.gesture).toBe("open_palm");
    const fist: any = classifyHandLandmarks(
      hand([false, false, false, false],
        { x: 0.44, y: 0.66 }));
    expect(fist.gesture).toBe("fist_drag");
    const pinchPts = hand([true, true, true, true]);
    pinchPts[4] = { x: 0.43, y: 0.27 };
    const pinch: any = classifyHandLandmarks(pinchPts);
    expect(pinch.gesture).toBe("pinch");
    expect((classifyHandLandmarks([]) as any).reason)
      .toBe("landmarks_required_21");
    const bad = hand([true, true, true, true]);
    bad[8] = { x: 9, y: 0 };
    expect((classifyHandLandmarks(bad) as any).reason)
      .toBe("landmark_out_of_range");
    // Client classifier agrees with the core.
    const cp: any = client.classifyHandLandmarks(
      hand([true, true, true, true]));
    expect(cp.gesture).toBe("open_palm");
    const ce: any = client.parseGestureIntent("pinch", local);
    expect(ce.ok).toBe(true); expect(ce.intent).toBe("select");
  });
});
