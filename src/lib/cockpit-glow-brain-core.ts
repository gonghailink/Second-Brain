// Glow brain center (发光大脑中心 2026-12-23, 掌舵人令:
// 不用地球,我们用发光的大脑): dead-center glowing brain —
// two-hemisphere silhouette, breathing halo, internal neural
// nodes + synapse links with light pulses, colorful cyan/gold/
// violet glow. No earth/globe anywhere. Pure config core;
// canvas client renders only. price=null, not deployed.
import { AI_BRAIN_ASSET, AI_BRAIN_POINTS, AI_BRAIN_MESH_VERTICES_B64, AI_BRAIN_MESH_INDICES_B64 } from "./cockpit-ai-brain-asset";
export type GlowDensity = "basic" | "luxury";
const NEURONS: Record<GlowDensity, number> = { basic: 42, luxury: 96 };
const PARTICLES: Record<GlowDensity, number> = { basic: 4200, luxury: 10500 };
const TINTS = ["#22d3ee", "#fbbf24", "#a78bfa", "#34d399", "#f0abfc"] as const;
function seedHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed: string) {
  let s = seedHash(seed) || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
}
export interface Neuron { id: number; x: number; y: number; r: number; tint: string; phase: number; hemi: "left" | "right" }
export interface Synapse { from: number; to: number; strength: number; pulse_speed: number }
// Particle brain coordinates (粒子大脑 2026-12-23): 7000 points
// (luxury) forming the brain shape itself — cerebrum twin
// hemispheres with cortex-fold displacement + center fissure,
// cerebellum, brainstem. x/y normalized 0..1, z depth -1..1.
export interface BrainParticle {
  x: number; y: number; z: number; r: number; tint: string;
  phase: number; region: "cerebrum" | "cerebellum" | "brainstem";
  // Gyri texture (脑回纹理可读): local curvature residual
  // -1..1, +1 = gyral crest, -1 = sulcal groove floor.
  fold: number;
}
// Fold per sampled vertex: own radius minus mean radius of
// its 12 nearest surface neighbours. Uniform depth-only
// shading flattened crests and grooves to one brightness,
// so the cortex read as a smooth blob. Measured on the
// asset: p10=-0.0146, p90=+0.0129, scale 0.016 spreads
// both tails without saturating the middle. Cached once.
let foldCache: number[] | null = null;
function vertexFolds(): number[] {
  if (foldCache) return foldCache;
  const total = AI_BRAIN_POINTS.length / 3;
  const px = new Float64Array(total), py = new Float64Array(total),
    pz = new Float64Array(total), rad = new Float64Array(total);
  for (let i = 0; i < total; i++) {
    px[i] = (AI_BRAIN_POINTS[i * 3] - 500) / 500;
    py[i] = (AI_BRAIN_POINTS[i * 3 + 1] - 500) / 500;
    pz[i] = AI_BRAIN_POINTS[i * 3 + 2] / 1000;
    rad[i] = Math.hypot(px[i], py[i], pz[i]);
  }
  const out = new Array<number>(total);
  const bestD = new Float64Array(12), bestJ = new Int32Array(12);
  for (let i = 0; i < total; i++) {
    bestD.fill(Infinity);
    for (let j = 0; j < total; j++) {
      if (j === i) continue;
      const dx = px[i] - px[j], dy = py[i] - py[j], dz = pz[i] - pz[j];
      const d = dx * dx + dy * dy + dz * dz;
      if (d < bestD[11]) {
        let k = 11;
        while (k > 0 && bestD[k - 1] > d) { bestD[k] = bestD[k - 1]; bestJ[k] = bestJ[k - 1]; k--; }
        bestD[k] = d; bestJ[k] = j;
      }
    }
    let mean = 0;
    for (let k = 0; k < 12; k++) mean += rad[bestJ[k]];
    mean /= 12;
    out[i] = Math.max(-1, Math.min(1, (rad[i] - mean) / 0.016));
  }
  foldCache = out;
  return out;
}
const r4 = (v: number) => Math.round(v * 10000) / 10000;
function brainParticles(count: number, rand: () => number): BrainParticle[] {
  // Real AI brain asset surface (去底座粒子): sampled CC0 GLB
  // vertices, cycled with sub-milli jitter; each point carries
  // its own twinkle phase so the brain auto-flashes (自动闪烁).
  const out: BrainParticle[] = [];
  const total = AI_BRAIN_POINTS.length / 3;
  for (let i = 0; i < count; i++) {
    // Densify (增密成形): 3500 sampled verts cycled to 7000
    // stacked duplicates on the same spots and read sparse.
    // Alternate raw verts with midpoints toward the next
    // sampled vert (surface interpolation) + wider jitter,
    // so 10500 points fill the cortex surface uniquely.
    const idx = i % total;
    const k = idx * 3;
    const nk = ((idx + 1) % total) * 3;
    const mix = i % 2 === 0 ? 0 : 0.5;
    const lerp = (a: number, b: number) => (a + (b - a) * mix) / 1000;
    let x = lerp(AI_BRAIN_POINTS[k], AI_BRAIN_POINTS[nk]) + (rand() - 0.5) * 0.01;
    if (Math.abs(x - 0.5) < 0.014) x = 0.5 + (x >= 0.5 ? 0.014 : -0.014);
    const y = lerp(AI_BRAIN_POINTS[k + 1], AI_BRAIN_POINTS[nk + 1]) + (rand() - 0.5) * 0.01;
    const z = lerp(AI_BRAIN_POINTS[k + 2], AI_BRAIN_POINTS[nk + 2]);
    const folds = vertexFolds();
    const fold = folds[idx] + (folds[(idx + 1) % total] - folds[idx]) * mix;
    const region: BrainParticle["region"] =
      y > 0.72 && Math.abs(x - 0.5) < 0.05 ? "brainstem"
      : y > 0.66 && z < -0.2 ? "cerebellum" : "cerebrum";
    out.push({
      x: r4(x), y: r4(y), z: r4(z),
      r: r4(0.8 + rand() * 1.4),
      tint: TINTS[Math.floor(rand() * TINTS.length)],
      phase: r4(rand() * Math.PI * 2),
      fold: r4(fold),
      region,
    });
  }
  return out;
}

// Own-face snapshot: only own enumerable data descriptors count;
// inherited/hidden fields read absent, accessors never invoked,
// ghost/hidden/symbol keys reject the whole input.
type OwnSnap = { ok: true; fields: Map<string, unknown> } | { ok: false };
function ownSnapshot(input: unknown, allowed: ReadonlySet<string>): OwnSnap {
  if (typeof input !== "object" || input === null || Array.isArray(input))
    return { ok: false };
  const fields = new Map<string, unknown>();
  for (const k of Reflect.ownKeys(input)) {
    if (typeof k !== "string" || !allowed.has(k)) return { ok: false };
    const d = Object.getOwnPropertyDescriptor(input, k);
    if (!d || !d.enumerable || !("value" in d)) return { ok: false };
    fields.set(k, d.value);
  }
  return { ok: true, fields };
}
function cleanSeed(v: unknown): string | null {
  if (v === undefined) return "nexus-glow-brain";
  if (typeof v !== "string" || v.length > 128) return null;
  for (let i = 0; i < v.length; i++) {
    const c = v.charCodeAt(i);
    if (c === 0xfffd || c < 0x20 || c === 0x7f) return null;
    if (c >= 0xd800 && c <= 0xdbff) {
      const n = v.charCodeAt(i + 1);
      if (!(n >= 0xdc00 && n <= 0xdfff)) return null;
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) return null;
  }
  return v || "nexus-glow-brain";
}

export function planCockpitGlowBrain(opts: {
  density?: GlowDensity; motion?: boolean; reducedMotion?: boolean; seed?: string;
} = {}) {
  const snap = ownSnapshot(opts,
    new Set(["density", "motion", "reducedMotion", "seed"]));
  if (!snap.ok)
    return { ok: false as const, reason: "invalid_glow_brain_input", price: null };
  const density = snap.fields.get("density") ?? "luxury";
  if (density !== "basic" && density !== "luxury")
    return { ok: false as const, reason: "unknown_density", price: null };
  const motion = snap.fields.get("motion");
  if (motion !== undefined && typeof motion !== "boolean")
    return { ok: false as const, reason: "motion_must_be_boolean", price: null };
  const reducedMotion = snap.fields.get("reducedMotion");
  if (reducedMotion !== undefined && typeof reducedMotion !== "boolean")
    return { ok: false as const, reason: "reduced_motion_must_be_boolean", price: null };
  const seed = cleanSeed(snap.fields.get("seed"));
  if (seed === null)
    return { ok: false as const, reason: "invalid_seed", price: null };
  const rand = rng(seed);
  const count = NEURONS[density];
  const neurons: Neuron[] = [];
  // Neurons inside a brain-shaped ellipse pair: two hemispheres
  // split by a center fissure at x=0.5, wider than tall.
  for (let i = 0; i < count; i++) {
    const hemi = i % 2 === 0 ? "left" : "right";
    const cx = hemi === "left" ? 0.40 : 0.60;
    const a = rand() * Math.PI * 2, rr = Math.sqrt(rand());
    neurons.push({
      id: i, hemi,
      x: cx + Math.cos(a) * rr * 0.16,
      y: 0.5 + Math.sin(a) * rr * 0.20,
      r: 1.6 + rand() * 2.6,
      tint: TINTS[i % TINTS.length],
      phase: rand() * Math.PI * 2,
    });
  }
  // Synapses: each neuron links to its 2 nearest neighbours
  // (cross-hemisphere links included = corpus callosum glow).
  const synapses: Synapse[] = [];
  const seen = new Set<string>();
  for (const n of neurons) {
    const near = neurons.filter((m) => m.id !== n.id)
      .map((m) => ({ m, d: (m.x - n.x) ** 2 + (m.y - n.y) ** 2 }))
      .sort((a, b) => a.d - b.d).slice(0, 2);
    for (const { m } of near) {
      const key = Math.min(n.id, m.id) + "-" + Math.max(n.id, m.id);
      if (seen.has(key)) continue;
      seen.add(key);
      synapses.push({ from: n.id, to: m.id, strength: 0.35 + rand() * 0.65, pulse_speed: 0.15 + rand() * 0.3 });
    }
  }
  const motionOn = motion !== false && !reducedMotion;
  return {
    ok: true as const, price: null, density,
    center: { x: 0.5, y: 0.5, kind: "glowing_brain" as const, earth: false as const },
    brain: {
      hemispheres: 2, fissure_x: 0.5,
      width: 0.52, height: 0.46,
      breathing: { period_ms: 4200, scale_amp: motionOn ? 0.035 : 0, glow_amp: motionOn ? 0.08 : 0 },
      halo: { layers: density === "luxury" ? 4 : 2, tints: [...TINTS] },
      folds: density === "luxury" ? 14 : 8,
      // Fresnel rim (贾维斯元素): grazing-angle edge glow —
      // silhouette brightest, face-on center transparent.
      // 2D approx factor = pow(normalized_radius, exponent).
      fresnel: (() => {
        const exponent = density === "luxury" ? 2.6 : 2.2;
        return {
          model: "fresnel_rim" as const,
          exponent,
          intensity: density === "luxury" ? 0.65 : 0.5,
          rim_width: density === "luxury" ? 0.16 : 0.12,
          layers: density === "luxury" ? 4 : 3,
          tints: ["#67e8f9", "#22d3ee", "#a78bfa", "#fbbf24"],
          curve: Array.from({ length: 9 }, (_, i) => {
            const r = i / 8;
            return { r, factor: Math.round(Math.pow(r, exponent) * 1000) / 1000 };
          }),
        };
      })(),
    },
    neurons, synapses,
    neuron_count: neurons.length, synapse_count: synapses.length,
    particles: brainParticles(PARTICLES[density], rand),
    particle_count: PARTICLES[density],
    particle_spec: {
      model: "particle_brain" as const,
      // Installed AI brain asset, base removed, auto-twinkle.
      asset: {
        ...AI_BRAIN_ASSET,
        auto_twinkle: {
          auto: true as const, mode: "breathing" as const,
          per_particle_phase: true as const,
          alpha_floor_ratio: 0.64, alpha_peak_ratio: 1,
          // Gentle rhythm (闪烁不刺眼): old particle swing
          // 0.10-1.0 at 0.57Hz (10x contrast) + synced glow
          // amp 0.18 + 0.9-alpha fast pulses read as dazzle.
          // Now ~5.6s particle cycle, 0.64-1.0 swing (1.6x),
          // slower neurons/pulses, glow amp halved above.
          rhythm: {
            gentle: true as const, dazzle: false as const,
            particle_cycle_ms: 5600, particle_freq_hz: 0.18,
            particle_center: 0.82, particle_amp: 0.18,
            neuron_cycle_ms: 7000, neuron_center: 0.85,
            neuron_amp: 0.15, pulse_alpha_cap: 0.55,
            pulse_speed_max: 0.45, max_freq_hz: 0.25,
            swing_ratio_cap: 1.6,
          },
          reduced_motion_static: true as const,
        },
      },
      // Dense + bright shape (增密增亮成形): interpolated
      // surface fill, alpha floors raised so the brain reads
      // as a formed glowing brain, not a faint arc.
      density: {
        interpolated_surface: true as const,
        unique_fill: true as const,
        luxury_particles: 10500, basic_particles: 4200,
        desktop_alpha_floor: 0.45, mobile_alpha_floor: 0.48,
        true_star_diameter: true as const,
      },
      regions: ["cerebrum", "cerebellum", "brainstem"] as const,
      // Side profile facing reference (侧面朝向照参考图):
      // asset x=left-right hemispheres, y=vertical,
      // z=front(+)/back(-, cerebellum). Front view plotted
      // x horizontal = two-hemisphere arcs, not a brain.
      // Reference cockpit-main-screen.jpg is a side profile:
      // frontal lobe left, cerebellum/brainstem lower-right.
      // Project -z horizontal, y vertical, x as depth; yaw
      // sway stays small so it never rotates back to front.
      orientation: {
        view: "side_profile" as const,
        reference: "cockpit_main_screen" as const,
        facing: "frontal_left" as const,
        horizontal_axis: "neg_z_front_back" as const,
        vertical_axis: "y" as const,
        depth_axis: "x_left_right" as const,
        front_view: false as const,
        yaw_base_rad: 1.5708, yaw_sway_rad: 0.12,
        horizontal_scale: 0.3, depth_scale: 0.78,
        cerebellum_side: "right" as const,
        // Real mesh silhouette (真网格轮廓): hand-drawn
        // ellipse outline deleted; the simplified anatomical
        // surface itself is the silhouette, auto-rotating a
        // full yaw turn from the reference side profile
        // (掌舵人补:形状像参考图优先,自动旋转).
        outline: "mesh_silhouette" as const,
        rotation: {
          auto: true as const, axis: "yaw" as const,
          full_turn: true as const, period_ms: 36000,
          start: "side_profile_frontal_left" as const,
          reduced_motion_static: true as const,
          hidden_pause: true as const,
        },
        mesh: {
          vertices_b64: AI_BRAIN_MESH_VERTICES_B64,
          indices_b64: AI_BRAIN_MESH_INDICES_B64,
          vertex_count: AI_BRAIN_ASSET.mesh_vertices,
          triangle_count: AI_BRAIN_ASSET.mesh_triangles,
          surface: "translucent_cyan" as const,
          gyri_edges: true as const,
        },
      },
      fissure_gap: 0.014, earth: false as const,
      // Particles ARE the subject (粒子替光球): halo/fresnel/
      // hemisphere fill are demoted under hard alpha caps so
      // they can never wash the 7000 points into a light ball.
      render: {
        subject: "particles" as const, light_ball: false as const,
        // Neural relation lines in frame: synapse web was
        // alpha 0.07-0.22 at 1px and vanished in screenshots,
        // and a failed config call left no lines at all.
        // Lines now carry a visible alpha floor + width,
        // draw additive on the first static frame, and the
        // client mounts a local fallback web on failure.
        neural_links: {
          visible_in_frame: true as const,
          min_synapse_count: 50,
          alpha_floor: 0.34, alpha_cap: 0.72,
          line_width_px: 1.4, mobile_line_width_px: 1.1,
          additive: true as const,
          first_frame_static: true as const,
          fallback_on_config_failure: true as const,
        },
        // Gyri texture readable (脑回纹理可读): crests draw
        // brighter/bigger with white core, grooves dimmer/
        // smaller with no core, so folds read as texture
        // instead of one uniform additive blob. Contrast
        // bounded so grooves never vanish nor crests wash.
        gyri: {
          texture: "curvature_shading" as const,
          source: "knn12_radius_residual" as const,
          crest_alpha_boost: 1.35, sulcus_alpha_dim: 0.55,
          crest_size_boost: 1.25, sulcus_size_dim: 0.75,
          alpha_contrast_ratio: 2.45,
          white_core_crest_only: true as const,
          white_core_fold_min: 0.35,
          sulcus_visible: true as const,
        },
        halo_alpha_cap: 0.08, fresnel_alpha_cap: 0.18,
        hemisphere_fill_alpha: 0.02,
        particle_size_scale: 2.6, particle_alpha_floor: 0.4,
        particle_alpha_cap: 0.8, exposure_cap: 0.8,
        // Brain shrinks to ~49% (掌舵人令调小) below center so
        // the top-center title + search pill stay revealed.
        frame_width_ratio: 0.49, frame_height_ratio: 0.49,
        frame_center_y: 0.52, title_clear: true as const,
        // Shrink to 49% + reveal bottom row: particle span
        // factor 1.9 stretched the 0.62 frame to 0.98H and
        // buried the bottom button row. Span 1.3 inside a
        // 0.49x0.49 frame centered 0.52 keeps the lowest
        // brainstem point at <=0.82H, bottom row revealed.
        // Vertical span recalibrated for the anatomical
        // asset (y span 0.875 vs old 0.626): 0.93 keeps the
        // on-screen brain height identical (大小已确认合适).
        vertical_span_factor: 0.93,
        frame_extent: {
          scale: 0.49, span_factor: 1.3,
          max_width_ratio: 0.49, max_height_ratio: 0.49,
          bottom_clear: true as const,
          bottom_edge_max_ratio: 0.82,
        },
        // Desktop mount: particle brain dead-center in frame
        // on wide screens, same mount gate as mobile so a
        // tampered/unmounted desktop spec is rejected whole.
        desktop: {
          min_width_px: 641, mounted: true as const,
          center_glow: true as const, frame_center_x: 0.5,
          // Narrow side profile (桌面大脑收窄侧面比例):
          // 0.6W frame capped by H*0.75 drew a 750x600 frame
          // on 1600x1000; particle span 585x488 (aspect 1.2)
          // read as a wide ellipse blob, profile unreadable.
          // Desktop brain shrinks to reference proportion
          // (掌舵人02:55令按谷歌AI参考图比例): reference
          // brain ~21.6% screen W x ~40.6% screen H vs ours
          // ~30%W/47%H span, scale ~0.83. Frame 0.40W/0.48H
          // (client caps bw at H*0.52): 520x480 frame on
          // 1600x1000, span ~400x390. Mobile untouched.
          frame_width_ratio: 0.40, frame_height_ratio: 0.48,
          frame_center_y: 0.52,
          profile_aspect: {
            narrowed: true as const, desktop_only: true as const,
            width_height_max: 1.1, frame_width_cap_h: 0.52,
          },
          // Star points, not a light ball (桌面粒子细化):
          // wide frame still drew 7000 additive squares at
          // size scale 2.6 under a bright shadow-blurred
          // outline/rim, reading as a solid glowing ball.
          // Desktop now mirrors mobile star discipline at
          // wide-frame scale: round capped stars, outline/
          // rim faint guides, zero fill, zero shadow smear.
          exposure: {
            exposure_cap: 0.62, halo_alpha_cap: 0.05,
            fresnel_alpha_cap: 0.12, hemisphere_fill_alpha: 0,
            particle_alpha_floor: 0.45, particle_alpha_cap: 0.62,
            particle_size_scale: 1.7, white_core_alpha: 0.5,
            synapse_alpha_scale: 1, neuron_alpha_scale: 0.85,
          },
          star_points: {
            shape: "circle" as const, square: false as const,
            light_ball: false as const,
            max_diameter_px: 3.2, core_max_diameter_px: 1.6,
            outline_alpha_cap: 0.26, rim_alpha_cap: 0.32,
            shadow_blur_px: 0,
          },
        },
        // Mobile mount: desktop ratios shrink the brain to a
        // small ball buried behind glass columns on portrait
        // phones. Mobile frame widens to near full width, height
        // keyed to width (not tall viewport), center lifted so
        // the glowing particle brain sits in frame above columns.
        mobile: {
          max_width_px: 640, mounted: true as const,
          center_glow: true as const,
          // Mobile exposure (手机过曝修): 7000 additive points
          // in a portrait frame wash white at desktop alphas,
          // and the old 0.82x0.95 frame spilled particles
          // behind glass columns/buttons. Shrink + lift the
          // frame clear of title/columns/buttons and cap
          // every additive layer harder on phones.
          // Contrast + unsqueeze (手机大脑对比增强不被栏目挤):
          // 0.6W frame made the side-profile span only ~90px
          // wide on 390px phones, faint behind glass columns.
          // 掌舵人令调小: 0.70W/0.57W (390x844: bottom ~440<656
          // columns, top ~218>190 title band) and raise only
          // particle/rim contrast; wash sources (halo/fresnel/
          // fill) stay capped, plus a dark scrim behind the
          // brain so points read against a bright background.
          frame_width_ratio: 0.7,
          frame_height_width_ratio: 0.57,
          frame_center_y: 0.39,
          contrast_scrim: {
            mobile_only: true as const, dark: true as const,
            alpha_cap: 0.35, radius_ratio: 0.62,
          },
          no_washout: true as const,
          clear_of_title: true as const,
          clear_of_columns: true as const,
          clear_of_buttons: true as const,
          exposure: {
            exposure_cap: 0.65, halo_alpha_cap: 0.04,
            fresnel_alpha_cap: 0.1, hemisphere_fill_alpha: 0,
            particle_alpha_floor: 0.48, particle_alpha_cap: 0.72,
            particle_size_scale: 1.7, white_core_alpha: 0.55,
            synapse_alpha_scale: 0.9, neuron_alpha_scale: 0.85,
          },
          // Star points, not a light ball (手机粒子细化):
          // portrait frame packs 7000 additive squares plus
          // bright hemisphere outline/fill into a solid ball.
          // Mobile renders small round stars only: diameter
          // hard-capped, outline/rim demoted to faint guide,
          // zero fill, zero shadow blur smearing points.
          star_points: {
            shape: "circle" as const, square: false as const,
            light_ball: false as const,
            max_diameter_px: 3.0, core_max_diameter_px: 1.5,
            outline_alpha_cap: 0.3, rim_alpha_cap: 0.38,
            shadow_blur_px: 0,
          },
        },
      },
    },
    motion: motionOn,
  };
}
