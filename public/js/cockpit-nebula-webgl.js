// Living nebula background organ: ittybitty nebula WebGL2 shader
// (MIT, Blake Cyze, https://ittybitty.dev/shaders/nebula), vendored
// under js/vendor/ittybitty/ with its LICENSE. Fused as ONE organ
// only (no whole package): low density/glow + CSS opacity cap .45
// over the pinned deep-space base, so it can never wash white.
// Rollback: revert this commit returns to 67a4c8e19 cockpit.
// price=null, not deployed by this file.
import { nebula } from "./vendor/ittybitty/nebula.js";

const NEBULA_CONFIG = Object.freeze({
  palette: "custom",
  colorA: "#1d4ed8",
  colorB: "#22d3ee",
  form: "clouds",
  density: 0.32,
  glow: 0.55,
  dust: 0.5,
  turbulence: 0.7,
  stars: 0.35,
  spikes: false,
  speed: 0.25,
  camera: "drift",
  interactive: false,
  dpr: 1,
  adaptive: true,
  opacity_cap: 0.45,
});

function mountNebula() {
  const room = document.getElementById("cockpit-control-room");
  if (!room || room.querySelector(".cockpit-nebula-webgl")) return;
  const canvas = document.createElement("canvas");
  canvas.className = "cockpit-nebula-webgl";
  canvas.setAttribute("aria-hidden", "true");
  room.prepend(canvas);
  try {
    const { opacity_cap, ...options } = NEBULA_CONFIG;
    canvas.style.opacity = String(opacity_cap);
    nebula(canvas, options);
  } catch {
    canvas.remove(); // no WebGL2: deep base + 2D layers remain
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", mountNebula, { once: true });
} else {
  mountNebula();
}
// Room may mount after this module runs; one bounded retry.
setTimeout(mountNebula, 1500);
