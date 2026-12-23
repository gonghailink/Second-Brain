// Glow brain center client: dead-center glowing brain canvas
// over the single-face control room. Two-hemisphere outline,
// breathing halo, neural synapse pulses. No earth. Tamper
// payload rejected whole; reduced-motion static; hidden pause.
(function () {
  "use strict";
  function holoVar(name){try{return getComputedStyle(document.documentElement).getPropertyValue(name).trim();}catch(e){return "";}}
  function valid(p) {
    return p && p.ok === true && p.price === null &&
      p.center && p.center.kind === "glowing_brain" && p.center.earth === false &&
      p.center.x === 0.5 && p.center.y === 0.5 &&
      Array.isArray(p.neurons) && Array.isArray(p.synapses) &&
      p.neuron_count === p.neurons.length &&
      Array.isArray(p.particles) && p.particle_count === p.particles.length &&
      p.particle_count >= 1000 &&
      p.particle_spec && p.particle_spec.model === "particle_brain" &&
      p.particle_spec.asset && p.particle_spec.asset.license === "CC0-1.0" &&
      p.particle_spec.asset.base_removed === true && p.particle_spec.asset.pedestal === false &&
      p.particle_spec.asset.sampled_points >= 3000 &&
      p.particle_spec.asset.auto_twinkle && p.particle_spec.asset.auto_twinkle.auto === true &&
      p.particle_spec.asset.auto_twinkle.mode === "breathing" &&
      p.particle_spec.asset.auto_twinkle.per_particle_phase === true &&
      p.particle_spec.asset.auto_twinkle.rhythm &&
      p.particle_spec.asset.auto_twinkle.rhythm.gentle === true &&
      p.particle_spec.asset.auto_twinkle.rhythm.dazzle === false &&
      p.particle_spec.asset.auto_twinkle.rhythm.particle_cycle_ms >= 4000 &&
      p.particle_spec.asset.auto_twinkle.rhythm.particle_freq_hz <= 0.25 &&
      p.particle_spec.asset.auto_twinkle.rhythm.particle_amp <= 0.2 &&
      p.particle_spec.asset.auto_twinkle.rhythm.neuron_amp <= 0.18 &&
      p.particle_spec.asset.auto_twinkle.rhythm.pulse_alpha_cap <= 0.6 &&
      p.particle_spec.asset.auto_twinkle.rhythm.swing_ratio_cap <= 1.7 &&
      p.particle_spec.density && p.particle_spec.density.interpolated_surface === true &&
      p.particle_spec.density.unique_fill === true &&
      p.particle_spec.density.true_star_diameter === true &&
      p.particle_spec.density.desktop_alpha_floor >= 0.4 &&
      p.particle_spec.density.mobile_alpha_floor >= 0.45 &&
      p.particle_spec.orientation &&
      p.particle_spec.orientation.view === "side_profile" &&
      p.particle_spec.orientation.reference === "cockpit_main_screen" &&
      p.particle_spec.orientation.facing === "frontal_left" &&
      p.particle_spec.orientation.horizontal_axis === "neg_z_front_back" &&
      p.particle_spec.orientation.vertical_axis === "y" &&
      p.particle_spec.orientation.depth_axis === "x_left_right" &&
      p.particle_spec.orientation.front_view === false &&
      p.particle_spec.orientation.yaw_sway_rad <= 0.15 &&
      p.particle_spec.orientation.cerebellum_side === "right" &&
      p.particle_spec.orientation.outline === "mesh_silhouette" &&
      p.particle_spec.orientation.rotation &&
      p.particle_spec.orientation.rotation.auto === true &&
      p.particle_spec.orientation.rotation.full_turn === true &&
      p.particle_spec.orientation.rotation.period_ms >= 12000 &&
      p.particle_spec.orientation.rotation.period_ms <= 60000 &&
      p.particle_spec.orientation.rotation.start === "side_profile_frontal_left" &&
      p.particle_spec.orientation.mesh &&
      p.particle_spec.orientation.mesh.vertex_count >= 2000 &&
      p.particle_spec.orientation.mesh.triangle_count >= 4000 &&
      typeof p.particle_spec.orientation.mesh.vertices_b64 === "string" &&
      typeof p.particle_spec.orientation.mesh.indices_b64 === "string" &&
      p.particle_count >= 4200 &&
      p.particle_spec.earth === false &&
      p.particle_spec.render && p.particle_spec.render.subject === "particles" &&
      p.particle_spec.render.light_ball === false &&
      p.particle_spec.render.neural_links &&
      p.particle_spec.render.neural_links.visible_in_frame === true &&
      p.synapses.length >= p.particle_spec.render.neural_links.min_synapse_count &&
      p.particle_spec.render.neural_links.alpha_floor >= 0.3 &&
      p.particle_spec.render.neural_links.alpha_cap <= 0.8 &&
      p.particle_spec.render.neural_links.line_width_px >= 1.2 &&
      p.particle_spec.render.neural_links.additive === true &&
      p.particle_spec.render.neural_links.first_frame_static === true &&
      p.particle_spec.render.neural_links.fallback_on_config_failure === true &&
      p.particle_spec.render.gyri &&
      p.particle_spec.render.gyri.texture === "curvature_shading" &&
      p.particle_spec.render.gyri.source === "knn12_radius_residual" &&
      p.particle_spec.render.gyri.crest_alpha_boost >= 1.25 &&
      p.particle_spec.render.gyri.crest_alpha_boost <= 1.5 &&
      p.particle_spec.render.gyri.sulcus_alpha_dim >= 0.45 &&
      p.particle_spec.render.gyri.sulcus_alpha_dim <= 0.65 &&
      p.particle_spec.render.gyri.alpha_contrast_ratio >= 2 &&
      p.particle_spec.render.gyri.white_core_crest_only === true &&
      p.particle_spec.render.gyri.sulcus_visible === true &&
      typeof p.particles[0].fold === "number" &&
      p.particles[0].fold >= -1 && p.particles[0].fold <= 1 &&
      p.particle_spec.render.halo_alpha_cap <= 0.1 &&
      p.particle_spec.render.fresnel_alpha_cap <= 0.2 &&
      p.particle_spec.render.particle_alpha_cap <= 0.85 &&
      p.particle_spec.render.exposure_cap <= 0.85 &&
      p.particle_spec.render.frame_width_ratio >= 0.45 && p.particle_spec.render.frame_width_ratio <= 0.52 &&
      p.particle_spec.render.frame_height_ratio >= 0.45 && p.particle_spec.render.frame_height_ratio <= 0.52 &&
      p.particle_spec.render.frame_center_y >= 0.5 && p.particle_spec.render.frame_center_y <= 0.54 && p.particle_spec.render.title_clear === true &&
      p.particle_spec.render.frame_extent && p.particle_spec.render.frame_extent.scale === 0.49 &&
      p.particle_spec.render.frame_extent.span_factor <= 1.3 &&
      p.particle_spec.render.frame_extent.max_width_ratio <= 0.52 &&
      p.particle_spec.render.frame_extent.max_height_ratio <= 0.52 &&
      p.particle_spec.render.frame_extent.bottom_clear === true &&
      p.particle_spec.render.frame_extent.bottom_edge_max_ratio <= 0.82 &&
      p.particle_spec.render.particle_size_scale >= 2 &&
      p.particle_spec.render.mobile && p.particle_spec.render.mobile.mounted === true &&
      p.particle_spec.render.mobile.center_glow === true &&
      p.particle_spec.render.mobile.max_width_px >= 390 &&
      p.particle_spec.render.mobile.frame_width_ratio >= 0.66 &&
      p.particle_spec.render.mobile.frame_width_ratio <= 0.74 &&
      p.particle_spec.render.mobile.frame_height_width_ratio >= 0.53 &&
      p.particle_spec.render.mobile.frame_height_width_ratio <= 0.61 &&
      p.particle_spec.render.mobile.contrast_scrim &&
      p.particle_spec.render.mobile.contrast_scrim.dark === true &&
      p.particle_spec.render.mobile.contrast_scrim.alpha_cap <= 0.4 &&
      p.particle_spec.render.mobile.frame_center_y >= 0.36 &&
      p.particle_spec.render.mobile.frame_center_y <= 0.42 &&
      p.particle_spec.render.mobile.no_washout === true &&
      p.particle_spec.render.mobile.clear_of_title === true &&
      p.particle_spec.render.mobile.clear_of_columns === true &&
      p.particle_spec.render.mobile.clear_of_buttons === true &&
      p.particle_spec.render.mobile.exposure &&
      p.particle_spec.render.mobile.exposure.exposure_cap <= 0.7 &&
      p.particle_spec.render.mobile.exposure.halo_alpha_cap <= 0.05 &&
      p.particle_spec.render.mobile.exposure.fresnel_alpha_cap <= 0.12 &&
      p.particle_spec.render.mobile.exposure.particle_alpha_cap <= 0.75 &&
      p.particle_spec.render.mobile.exposure.particle_alpha_floor >= 0.45 &&
      p.particle_spec.render.mobile.exposure.white_core_alpha <= 0.6 &&
      p.particle_spec.render.mobile.exposure.hemisphere_fill_alpha === 0 &&
      p.particle_spec.render.mobile.exposure.particle_size_scale <= 1.8 &&
      p.particle_spec.render.mobile.star_points &&
      p.particle_spec.render.mobile.star_points.shape === "circle" &&
      p.particle_spec.render.mobile.star_points.square === false &&
      p.particle_spec.render.mobile.star_points.light_ball === false &&
      p.particle_spec.render.mobile.star_points.max_diameter_px <= 3.0 &&
      p.particle_spec.render.mobile.star_points.core_max_diameter_px <= 1.5 &&
      p.particle_spec.render.mobile.star_points.outline_alpha_cap <= 0.32 &&
      p.particle_spec.render.mobile.star_points.rim_alpha_cap <= 0.4 &&
      p.particle_spec.render.mobile.star_points.shadow_blur_px === 0 &&
      p.particle_spec.render.desktop && p.particle_spec.render.desktop.mounted === true &&
      p.particle_spec.render.desktop.center_glow === true &&
      p.particle_spec.render.desktop.min_width_px > p.particle_spec.render.mobile.max_width_px &&
      p.particle_spec.render.desktop.frame_center_x === 0.5 &&
      p.particle_spec.render.desktop.frame_width_ratio >= 0.44 &&
      p.particle_spec.render.desktop.frame_width_ratio <= 0.52 &&
      p.particle_spec.render.desktop.frame_height_ratio >= 0.54 &&
      p.particle_spec.render.desktop.frame_height_ratio <= 0.62 &&
      p.particle_spec.render.desktop.profile_aspect &&
      p.particle_spec.render.desktop.profile_aspect.narrowed === true &&
      p.particle_spec.render.desktop.profile_aspect.desktop_only === true &&
      p.particle_spec.render.desktop.profile_aspect.width_height_max <= 1.1 &&
      p.particle_spec.render.desktop.profile_aspect.frame_width_cap_h <= 0.62 &&
      p.particle_spec.render.desktop.frame_center_y >= 0.5 &&
      p.particle_spec.render.desktop.frame_center_y <= 0.54 &&
      p.particle_spec.render.desktop.exposure &&
      p.particle_spec.render.desktop.exposure.exposure_cap <= 0.68 &&
      p.particle_spec.render.desktop.exposure.halo_alpha_cap <= 0.06 &&
      p.particle_spec.render.desktop.exposure.fresnel_alpha_cap <= 0.14 &&
      p.particle_spec.render.desktop.exposure.particle_alpha_cap <= 0.62 &&
      p.particle_spec.render.desktop.exposure.white_core_alpha <= 0.5 &&
      p.particle_spec.render.desktop.exposure.hemisphere_fill_alpha === 0 &&
      p.particle_spec.render.desktop.exposure.particle_size_scale <= 1.7 &&
      p.particle_spec.render.desktop.star_points &&
      p.particle_spec.render.desktop.star_points.shape === "circle" &&
      p.particle_spec.render.desktop.star_points.square === false &&
      p.particle_spec.render.desktop.star_points.light_ball === false &&
      p.particle_spec.render.desktop.star_points.max_diameter_px <= 3.2 &&
      p.particle_spec.render.desktop.star_points.core_max_diameter_px <= 1.6 &&
      p.particle_spec.render.desktop.star_points.outline_alpha_cap <= 0.3 &&
      p.particle_spec.render.desktop.star_points.rim_alpha_cap <= 0.36 &&
      p.particle_spec.render.desktop.star_points.shadow_blur_px === 0 &&
      p.brain && p.brain.hemispheres === 2 &&
      p.brain.fresnel && p.brain.fresnel.model === "fresnel_rim" &&
      p.brain.fresnel.exponent >= 2 && p.brain.fresnel.exponent <= 3 &&
      p.brain.fresnel.intensity > 0 && p.brain.fresnel.intensity <= 1 &&
      Array.isArray(p.brain.fresnel.curve) && p.brain.fresnel.curve.length === 9 &&
      p.brain.fresnel.curve[0].factor === 0 && p.brain.fresnel.curve[8].factor === 1;
  }
  var meshCache = null, projCache = null, orderCache = null;
  function decodeMesh(mesh) {
    function bytes(b64) {
      var bin = atob(b64), out = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
    return {
      verts: new Int16Array(bytes(mesh.vertices_b64).buffer),
      idx: new Uint16Array(bytes(mesh.indices_b64).buffer),
    };
  }
  function mount(plan) {
    var host = document.getElementById("cockpit-control-room");
    if (!host || !valid(plan)) return;
    var canvas = document.createElement("canvas");
    canvas.className = "cockpit-glow-brain";
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2";
    canvas.setAttribute("aria-hidden", "true");
    canvas.dataset.mounted = "glow_brain";
    canvas.dataset.particles = String(plan.particle_count);
    canvas.dataset.synapses = String(plan.synapses.length);
    canvas.dataset.neuralLinks = "visible";
    canvas.dataset.orientation = plan.particle_spec.orientation.view;
    canvas.dataset.rotation = "auto_yaw";
    canvas.dataset.meshTriangles = String(plan.particle_spec.orientation.mesh.triangle_count);
    canvas.dataset.gyri = plan.particle_spec.render.gyri.texture;
    host.appendChild(canvas);
    var ctx = canvas.getContext("2d");
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var t0 = performance.now();
    function frame(now) {
      if (document.hidden) { requestAnimationFrame(frame); return; }
      var guard = window.__cockpitFpsGuard;
      var dpr = Math.min(window.devicePixelRatio || 1, guard ? guard.dpr_cap : 2);
      var W = host.clientWidth, H = host.clientHeight;
      if (canvas.width !== W * dpr) { canvas.width = W * dpr; canvas.height = H * dpr; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      var t = reduced || !plan.motion ? 0 : (now - t0) / plan.brain.breathing.period_ms * Math.PI * 2;
      var breathe = 1 + Math.sin(t) * plan.brain.breathing.scale_amp;
      var glow = 0.75 + Math.sin(t) * plan.brain.breathing.glow_amp;
      var fr2 = plan.particle_spec.render;
      var mob = W <= fr2.mobile.max_width_px;
      var ex = mob ? fr2.mobile.exposure : fr2.desktop.exposure;
      var sp = mob ? fr2.mobile.star_points : fr2.desktop.star_points;
      var cx = W * (mob ? 0.5 : fr2.desktop.frame_center_x), cy = H * (mob ? fr2.mobile.frame_center_y : fr2.frame_center_y);
      // Desktop brain 55-65% dropped below center reveals
      // title; mobile portrait widens/lifts so the particle
      // brain mounts center-frame above the glass columns.
      var bw = (mob ? W * fr2.mobile.frame_width_ratio
        : Math.min(W * fr2.desktop.frame_width_ratio,
            H * fr2.desktop.profile_aspect.frame_width_cap_h)) * breathe;
      var bh = (mob ? W * fr2.mobile.frame_height_width_ratio
        : Math.min(H * fr2.desktop.frame_height_ratio, W * 0.52)) * breathe;
      // Mobile contrast scrim: dark radial backing so bright
      // particles read against a washed background; adds no
      // light, desktop untouched.
      if (mob && fr2.mobile.contrast_scrim) {
        var sr = bw * fr2.mobile.contrast_scrim.radius_ratio;
        var sg = ctx.createRadialGradient(cx, cy, sr * 0.15, cx, cy, sr);
        sg.addColorStop(0, "rgba(2,8,23," + fr2.mobile.contrast_scrim.alpha_cap + ")");
        sg.addColorStop(1, "rgba(2,8,23,0)");
        ctx.globalAlpha = 1; ctx.fillStyle = sg;
        ctx.beginPath(); ctx.arc(cx, cy, sr, 0, Math.PI * 2); ctx.fill();
      }
      // colorful breathing halo layers
      plan.brain.halo.tints.forEach(function (tint, i) {
        var r = bw * (0.37 + i * 0.1);
        var g = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r);
        g.addColorStop(0, tint + "22"); g.addColorStop(1, tint + "00");
        ctx.globalAlpha = Math.min(ex.halo_alpha_cap, glow * (0.14 - i * 0.03));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalAlpha = 1;
      // Real anatomical mesh (真立体大脑): translucent cyan
      // surface + gyri edges, painter-sorted, auto-rotating
      // full yaw from the reference side profile. The old
      // hand-drawn ellipse outline is gone; silhouette is
      // the asset itself (frontal left, cerebellum right).
      var ori = plan.particle_spec.orientation;
      var rot = ori.rotation;
      var yaw = plan.motion && !reduced
        ? ((now - t0) / rot.period_ms * Math.PI * 2) % (Math.PI * 2) : 0;
      var cosY = Math.cos(yaw), sinY = Math.sin(yaw);
      if (!meshCache) meshCache = decodeMesh(ori.mesh);
      var mv = meshCache.verts, mi = meshCache.idx;
      var nv = mv.length / 3;
      if (!projCache || projCache.length < nv * 3) projCache = new Float32Array(nv * 3);
      for (var vi = 0; vi < nv; vi++) {
        var hx = -mv[vi * 3 + 2] / 1000 * bw * 0.39;
        var dep = (mv[vi * 3] - 500) / 1000 * bw * ori.depth_scale;
        projCache[vi * 3] = cx + hx * cosY + dep * sinY;
        projCache[vi * 3 + 1] = cy + (mv[vi * 3 + 1] - 500) / 1000 * bh * fr2.vertical_span_factor;
        projCache[vi * 3 + 2] = -hx * sinY + dep * cosY;
      }
      var nt = mi.length / 3;
      if (!orderCache || orderCache.length < nt) orderCache = new Uint32Array(nt);
      for (var ti2 = 0; ti2 < nt; ti2++) orderCache[ti2] = ti2;
      var ord = Array.prototype.slice.call(orderCache.subarray(0, nt));
      ord.sort(function (a2, b2) {
        return (projCache[mi[a2 * 3] * 3 + 2] + projCache[mi[a2 * 3 + 1] * 3 + 2] + projCache[mi[a2 * 3 + 2] * 3 + 2]) -
               (projCache[mi[b2 * 3] * 3 + 2] + projCache[mi[b2 * 3 + 1] * 3 + 2] + projCache[mi[b2 * 3 + 2] * 3 + 2]);
      });
      var edgeStride = mob ? 2 : 1;
      ctx.globalCompositeOperation = "source-over";
      for (var oi = 0; oi < nt; oi++) {
        var tix = ord[oi] * 3;
        var i0 = mi[tix] * 3, i1 = mi[tix + 1] * 3, i2 = mi[tix + 2] * 3;
        var dz = (projCache[i0 + 2] + projCache[i1 + 2] + projCache[i2 + 2]) / 3;
        var dn = Math.max(0, Math.min(1, dz / (bw * 0.55) + 0.5));
        ctx.beginPath();
        ctx.moveTo(projCache[i0], projCache[i0 + 1]);
        ctx.lineTo(projCache[i1], projCache[i1 + 1]);
        ctx.lineTo(projCache[i2], projCache[i2 + 1]);
        ctx.closePath();
        ctx.globalAlpha = 0.1 + dn * 0.22;
        ctx.fillStyle = "rgba(8,80,140,1)";
        ctx.fill();
        if (oi % edgeStride === 0) {
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = 0.04 + dn * 0.2;
          ctx.strokeStyle = "rgba(125,230,255,1)";
          ctx.lineWidth = 0.6;
          ctx.stroke();
          ctx.globalCompositeOperation = "source-over";
        }
      }
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      // 7000-particle brain: additive glowing points, slow yaw
      // sway gives depth; z drives size/alpha. fillRect for perf,
      // no per-particle shadow (halo+fresnel carry the glow).
      ctx.globalCompositeOperation = "lighter";
      var budget = guard ? guard.particle_budget : plan.particles.length;
      var stride = Math.max(1, Math.ceil(plan.particles.length / budget));
      for (var pi = 0; pi < plan.particles.length; pi += stride) {
        var pt = plan.particles[pi];
        var px0 = -pt.z * bw * ori.horizontal_scale * fr2.frame_extent.span_factor;
        var pz0 = (pt.x - 0.5) * bw * ori.depth_scale;
        var rx = px0 * cosY + pz0 * sinY;
        var rz = -px0 * sinY + pz0 * cosY;
        var depth = 0.55 + (rz / (bw * 0.9) + 0.5) * 0.65;
        var rh = plan.particle_spec.asset.auto_twinkle.rhythm;
        var tw2 = plan.motion && !reduced ? rh.particle_center + rh.particle_amp * Math.sin(t * (plan.brain.breathing.period_ms / rh.particle_cycle_ms) + pt.phase) : 1;
        var pscale = ex.particle_size_scale;
        // Gyri shading: crest brighter/bigger, groove dimmer/
        // smaller; groove floor is dimmed floor, never zero.
        var gy = fr2.gyri, fold = pt.fold || 0;
        var shade = fold >= 0 ? 1 + fold * (gy.crest_alpha_boost - 1)
          : 1 + fold * (1 - gy.sulcus_alpha_dim);
        var fsize = fold >= 0 ? 1 + fold * (gy.crest_size_boost - 1)
          : 1 + fold * (1 - gy.sulcus_size_dim);
        ctx.globalAlpha = Math.max(ex.particle_alpha_floor * shade,
          Math.min(ex.particle_alpha_cap, depth * tw2 * shade) * glow);
        ctx.fillStyle = pt.tint;
        var sz = pt.r * depth * pscale * fsize;
        var py = cy + (pt.y - 0.5) * bh * fr2.vertical_span_factor;
        // round star, diameter hard-capped, both frames
        var rad = Math.min(sz * 1.6, sp.max_diameter_px) / 2; // true star diameter, not halved faint
        ctx.beginPath(); ctx.arc(cx + rx, py, rad, 0, Math.PI * 2); ctx.fill();
        if (pt.r > 1.1 && fold >= gy.white_core_fold_min) { // white core on crests only
          ctx.globalAlpha = Math.min(ctx.globalAlpha, ex.white_core_alpha);
          ctx.fillStyle = holoVar("--holo-white") || "white";
          var cz = Math.max(1, sz * 0.38);
          var crad = Math.min(cz * 1.6, sp.core_max_diameter_px) / 2;
          ctx.beginPath(); ctx.arc(cx + rx, py, crad, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      // synapse links with travelling light pulses
      var pos = plan.neurons.map(function (n) {
        return { x: cx + (n.x - 0.5) * bw * 0.72, y: cy + (n.y - 0.5) * bh * 0.62 };
      });
      var nl = fr2.neural_links;
      ctx.globalCompositeOperation = "lighter";
      plan.synapses.forEach(function (s) {
        var a = pos[s.from], b = pos[s.to];
        var la = Math.min(nl.alpha_cap, (nl.alpha_floor + s.strength * 0.38) * ex.synapse_alpha_scale);
        ctx.globalAlpha = la;
        ctx.strokeStyle = holoVar("--holo-cyan") || "cyan";
        ctx.lineWidth = mob ? nl.mobile_line_width_px : nl.line_width_px;
        ctx.shadowColor = holoVar("--holo-cyan"); ctx.shadowBlur = 4;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.shadowBlur = 0;
        if (plan.motion && !reduced) {
          var p = ((now / 1000) * s.pulse_speed + s.from * 0.37) % 1;
          ctx.globalAlpha = plan.particle_spec.asset.auto_twinkle.rhythm.pulse_alpha_cap;
          ctx.fillStyle = holoVar("--holo-gold") || "gold";
          ctx.beginPath(); ctx.arc(a.x + (b.x - a.x) * p, a.y + (b.y - a.y) * p, 1.8, 0, Math.PI * 2); ctx.fill();
        }
      });
      // neurons twinkle
      plan.neurons.forEach(function (n, i) {
        var rh2 = plan.particle_spec.asset.auto_twinkle.rhythm;
        var tw = plan.motion && !reduced ? rh2.neuron_center + rh2.neuron_amp * Math.sin(t * (plan.brain.breathing.period_ms / rh2.neuron_cycle_ms) + n.phase) : 1;
        ctx.fillStyle = n.tint; ctx.globalAlpha = tw * ex.neuron_alpha_scale;
        ctx.shadowColor = n.tint; ctx.shadowBlur = sp.shadow_blur_px;
        ctx.beginPath(); ctx.arc(pos[i].x, pos[i].y, Math.min(n.r, mob ? 1.6 : 2), 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalAlpha = 1; ctx.shadowBlur = 0;
      if (plan.motion && !reduced) requestAnimationFrame(frame);
    }
    frame(performance.now()); // first static frame: lines in shot
  }
  function mountFallback() {
    // Config failed (401/429/network): relation lines must
    // still be in frame. Deterministic local neuron web,
    // named colors only, no hex literals.
    var host = document.getElementById("cockpit-control-room");
    if (!host || host.querySelector(".cockpit-glow-brain")) return;
    var canvas = document.createElement("canvas");
    canvas.className = "cockpit-glow-brain";
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2";
    canvas.setAttribute("aria-hidden", "true");
    canvas.dataset.mounted = "glow_brain_fallback";
    canvas.dataset.neuralLinks = "visible";
    canvas.dataset.orientation = "side_profile";
    host.appendChild(canvas);
    var ctx = canvas.getContext("2d");
    var seed = 987654321;
    function rnd() { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }
    var tints = ["cyan", "gold", "violet", "mint", "pink"].map(function (n) { return holoVar("--holo-" + n) || n; });
    var nodes = [];
    for (var i = 0; i < 96; i++) {
      var a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd());
      nodes.push({ x: 0.5 + Math.cos(a) * rr * 0.3, y: 0.56 + Math.sin(a) * rr * 0.2, tint: tints[i % tints.length] });
    }
    var links = [], seen = {};
    nodes.forEach(function (n, i) {
      var near = nodes.map(function (m, j) { return { j: j, d: (m.x - n.x) * (m.x - n.x) + (m.y - n.y) * (m.y - n.y) }; })
        .filter(function (e) { return e.j !== i; }).sort(function (x, y) { return x.d - y.d; }).slice(0, 2);
      near.forEach(function (e) {
        var key = Math.min(i, e.j) + "-" + Math.max(i, e.j);
        if (!seen[key]) { seen[key] = 1; links.push([i, e.j]); }
      });
    });
    canvas.dataset.synapses = String(links.length);
    function draw() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var W = host.clientWidth, H = host.clientHeight;
      if (!W || !H) return;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";
      var bw = W <= 640 ? Math.min(W * 0.6, H * 0.75) : Math.min(W * 0.48, H * 0.62), bh = Math.min(H * 0.58, W * 0.52);
      var pos = nodes.map(function (n) { return { x: W / 2 + (n.x - 0.5) * bw * 1.3, y: H * 0.52 + (n.y - 0.56) * bh * 1.3 }; });
      ctx.lineWidth = W <= 640 ? 1.1 : 1.4;
      ctx.shadowColor = holoVar("--holo-cyan"); ctx.shadowBlur = 4;
      links.forEach(function (e) {
        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = holoVar("--holo-cyan") || "cyan";
        ctx.beginPath(); ctx.moveTo(pos[e[0]].x, pos[e[0]].y); ctx.lineTo(pos[e[1]].x, pos[e[1]].y); ctx.stroke();
      });
      ctx.shadowBlur = 0;
      nodes.forEach(function (n, i) {
        ctx.fillStyle = n.tint; ctx.globalAlpha = 0.85;
        ctx.beginPath(); ctx.arc(pos[i].x, pos[i].y, 2, 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalAlpha = 1;
    }
    draw();
    window.addEventListener("resize", draw);
    if (window.CockpitMountGuard) window.CockpitMountGuard.report("glow_brain", true, "fallback_mounted");
  }
  function boot() {
    var call = window.cockpitCall || window.__cockpitCall;
    if (typeof call !== "function") { mountFallback(); return; }
    call("cockpit_glow_brain", ["luxury", true, false]).then(function (plan) {
      var p = plan && plan.ok === true && plan.result ? plan.result : plan;
      if (valid(p)) mount(p); else mountFallback();
    }).catch(function () { mountFallback(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
