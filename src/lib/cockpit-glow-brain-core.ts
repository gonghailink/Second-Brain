// Glow brain center (发光大脑中心 2026-12-23, 掌舵人令:
// 不用地球,我们用发光的大脑): dead-center glowing brain —
// two-hemisphere silhouette, breathing halo, internal neural
// nodes + synapse links with light pulses, colorful cyan/gold/
// violet glow. No earth/globe anywhere. Pure config core;
// canvas client renders only. price=null, not deployed.
export type GlowDensity = "basic" | "luxury";
const NEURONS: Record<GlowDensity, number> = { basic: 42, luxury: 96 };
const PARTICLES: Record<GlowDensity, number> = { basic: 2800, luxury: 7000 };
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
}
const r4 = (v: number) => Math.round(v * 10000) / 10000;
function brainParticles(count: number, rand: () => number): BrainParticle[] {
  const out: BrainParticle[] = [];
  for (let i = 0; i < count; i++) {
    const pick = rand();
    let x = 0.5, y = 0.5, z = 0;
    let region: BrainParticle["region"] = "cerebrum";
    if (pick < 0.88) {
      const side = i % 2 === 0 ? -1 : 1;
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      // 70% cortex shell, 30% inner volume
      const shell = rand() < 0.7 ? 0.82 + rand() * 0.18 : Math.sqrt(rand()) * 0.82;
      // cortex folds: ridged displacement by direction
      const fold = 1 + 0.045 * Math.sin(theta * 7 + phi * 5) * Math.sin(phi * 9);
      const rr = shell * fold;
      x = 0.5 + side * 0.105 + Math.sin(phi) * Math.cos(theta) * rr * 0.185;
      y = 0.47 + Math.cos(phi) * rr * 0.21;
      z = Math.sin(phi) * Math.sin(theta) * rr;
      // center fissure: no particle crosses the midline gap
      if (Math.abs(x - 0.5) < 0.014) x = 0.5 + side * 0.014;
    } else if (pick < 0.96) {
      region = "cerebellum";
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      const rr = 0.75 + rand() * 0.25;
      x = 0.5 + Math.sin(phi) * Math.cos(theta) * rr * 0.13;
      y = 0.71 + Math.cos(phi) * rr * 0.055 + 0.008 * Math.sin(theta * 12);
      z = Math.sin(phi) * Math.sin(theta) * rr * 0.7 - 0.25;
    } else {
      region = "brainstem";
      const t = rand();
      x = 0.5 + (rand() - 0.5) * 0.035;
      y = 0.66 + t * 0.2;
      z = (rand() - 0.5) * 0.3 - 0.1;
    }
    out.push({
      x: r4(x), y: r4(y), z: r4(z),
      r: r4(0.6 + rand() * 1.3),
      tint: TINTS[Math.floor(rand() * TINTS.length)],
      phase: r4(rand() * Math.PI * 2),
      region,
    });
  }
  return out;
}
export function planCockpitGlowBrain(opts: {
  density?: GlowDensity; motion?: boolean; reducedMotion?: boolean; seed?: string;
} = {}) {
  const density = opts.density ?? "luxury";
  if (density !== "basic" && density !== "luxury")
    return { ok: false as const, reason: "unknown_density", price: null };
  if (opts.motion !== undefined && typeof opts.motion !== "boolean")
    return { ok: false as const, reason: "motion_must_be_boolean", price: null };
  if (opts.reducedMotion !== undefined && typeof opts.reducedMotion !== "boolean")
    return { ok: false as const, reason: "reduced_motion_must_be_boolean", price: null };
  const rand = rng(opts.seed || "nexus-glow-brain");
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
      synapses.push({ from: n.id, to: m.id, strength: 0.35 + rand() * 0.65, pulse_speed: 0.4 + rand() * 0.9 });
    }
  }
  const motionOn = opts.motion !== false && !opts.reducedMotion;
  return {
    ok: true as const, price: null, density,
    center: { x: 0.5, y: 0.5, kind: "glowing_brain" as const, earth: false as const },
    brain: {
      hemispheres: 2, fissure_x: 0.5,
      width: 0.52, height: 0.46,
      breathing: { period_ms: 4200, scale_amp: motionOn ? 0.035 : 0, glow_amp: motionOn ? 0.18 : 0 },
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
      regions: ["cerebrum", "cerebellum", "brainstem"] as const,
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
        halo_alpha_cap: 0.08, fresnel_alpha_cap: 0.18,
        hemisphere_fill_alpha: 0.02,
        particle_size_scale: 2.6, particle_alpha_floor: 0.4,
        particle_alpha_cap: 0.8, exposure_cap: 0.8,
        // Brain shrinks to 55-65% and drops below center so
        // the top-center title + search pill stay revealed.
        frame_width_ratio: 0.6, frame_height_ratio: 0.6,
        frame_center_y: 0.52, title_clear: true as const,
        // Shrink to 60% + reveal bottom row: particle span
        // factor 1.9 stretched the 0.62 frame to 0.98H and
        // buried the bottom button row. Span 1.3 inside a
        // 0.6x0.6 frame centered 0.52 keeps the lowest
        // brainstem point at <=0.82H, bottom row revealed.
        frame_extent: {
          scale: 0.6, span_factor: 1.3,
          max_width_ratio: 0.6, max_height_ratio: 0.6,
          bottom_clear: true as const,
          bottom_edge_max_ratio: 0.82,
        },
        // Desktop mount: particle brain dead-center in frame
        // on wide screens, same mount gate as mobile so a
        // tampered/unmounted desktop spec is rejected whole.
        desktop: {
          min_width_px: 641, mounted: true as const,
          center_glow: true as const, frame_center_x: 0.5,
          frame_width_ratio: 0.6, frame_height_ratio: 0.6,
          frame_center_y: 0.52,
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
            particle_alpha_floor: 0.26, particle_alpha_cap: 0.58,
            particle_size_scale: 1.5, white_core_alpha: 0.45,
            synapse_alpha_scale: 1, neuron_alpha_scale: 0.85,
          },
          star_points: {
            shape: "circle" as const, square: false as const,
            light_ball: false as const,
            max_diameter_px: 3, core_max_diameter_px: 1.4,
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
          frame_width_ratio: 0.6,
          frame_height_width_ratio: 0.6,
          frame_center_y: 0.38,
          no_washout: true as const,
          clear_of_title: true as const,
          clear_of_columns: true as const,
          clear_of_buttons: true as const,
          exposure: {
            exposure_cap: 0.5, halo_alpha_cap: 0.04,
            fresnel_alpha_cap: 0.1, hemisphere_fill_alpha: 0,
            particle_alpha_floor: 0.18, particle_alpha_cap: 0.42,
            particle_size_scale: 1.15, white_core_alpha: 0.3,
            synapse_alpha_scale: 0.7, neuron_alpha_scale: 0.65,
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
            max_diameter_px: 2.2, core_max_diameter_px: 1,
            outline_alpha_cap: 0.18, rim_alpha_cap: 0.22,
            shadow_blur_px: 0,
          },
        },
      },
    },
    motion: motionOn,
  };
}
