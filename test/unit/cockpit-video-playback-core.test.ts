import { describe, expect, it } from "vitest";
import {
  VIDEO_ASPECT_RATIOS,
  VIDEO_MAX_QUALITIES,
  VIDEO_PLAYBACK_MODES,
  VIDEO_PROVIDERS,
  currentVideoPlaybackClaim,
  planCockpitVideoPlayback,
  validateVideoPlaybackClaim,
  videoEmbedUrl,
  videoPlaybackSummary,
} from "../../src/lib/cockpit-video-playback-core";

const base = () => ({ ...currentVideoPlaybackClaim() });

describe("cockpit-video-playback-core", () => {
  it("当前声明合法, 入口未选视频不冒充正在播", () => {
    const c = base();
    expect(validateVideoPlaybackClaim(c).ok).toBe(true);
    expect(c.creation_enabled).toBe(false);
    expect(videoPlaybackSummary(c)).toBe("youtube:入口未选视频");
    expect(videoEmbedUrl(c)).toBe("");
  });

  it("五 provider 三模式四比例五画质逐一合法, 大小写敏感", () => {
    for (const provider of VIDEO_PROVIDERS) {
      const c = { ...base(), provider };
      expect(validateVideoPlaybackClaim(c).ok, provider).toBe(true);
    }
    for (const playback_mode of VIDEO_PLAYBACK_MODES) {
      const c = playback_mode === "disabled"
        ? { ...base(), playback_mode, enabled: false }
        : { ...base(), playback_mode };
      expect(validateVideoPlaybackClaim(c).ok, playback_mode).toBe(true);
    }
    for (const aspect_ratio of VIDEO_ASPECT_RATIOS) {
      expect(validateVideoPlaybackClaim({ ...base(), aspect_ratio }).ok).toBe(true);
    }
    for (const max_quality of VIDEO_MAX_QUALITIES) {
      expect(validateVideoPlaybackClaim({ ...base(), max_quality }).ok).toBe(true);
    }
    expect(validateVideoPlaybackClaim({ ...base(), provider: "YouTube" }).ok).toBe(false);
    expect(validateVideoPlaybackClaim({ ...base(), provider: "bilibili" }).ok).toBe(false);
  });

  it("volume 边界与越界非整数非有限拒", () => {
    expect(validateVideoPlaybackClaim({ ...base(), volume: 0 }).ok).toBe(true);
    expect(validateVideoPlaybackClaim({ ...base(), volume: 100 }).ok).toBe(true);
    for (const volume of [-1, 101, 50.5, NaN, Infinity]) {
      expect(validateVideoPlaybackClaim({ ...base(), volume }).ok).toBe(false);
    }
  });

  it("冒充数与非 boolean 拒", () => {
    expect(validateVideoPlaybackClaim({ ...base(), volume: "80" as never }).ok).toBe(false);
    expect(validateVideoPlaybackClaim({ ...base(), volume: true as never }).ok).toBe(false);
    expect(validateVideoPlaybackClaim({ ...base(), enabled: 1 as never }).ok).toBe(false);
    expect(validateVideoPlaybackClaim({ ...base(), muted: "false" as never }).ok).toBe(false);
  });

  it("playing/none/disabled 对版", () => {
    const playing = { ...base(), video_id: "abc123_-X", playing: true };
    expect(validateVideoPlaybackClaim(playing).ok).toBe(true);
    expect(videoPlaybackSummary(playing)).toBe("youtube:playing abc123_-X");
    expect(validateVideoPlaybackClaim({ ...base(), playing: true }).ok).toBe(false);
    expect(validateVideoPlaybackClaim(
      { ...playing, enabled: false }).ok).toBe(false);
    expect(validateVideoPlaybackClaim(
      { ...base(), provider: "none", video_id: "abc" }).ok).toBe(false);
    expect(validateVideoPlaybackClaim(
      { ...base(), playback_mode: "disabled" }).ok).toBe(false);
    expect(validateVideoPlaybackClaim(
      { ...base(), video_id: "bad id!" }).ok).toBe(false);
  });

  it("autoplay 恒静音, 静音 volume 恒 0", () => {
    expect(validateVideoPlaybackClaim({ ...base(), autoplay: true }).ok).toBe(false);
    expect(validateVideoPlaybackClaim(
      { ...base(), autoplay: true, muted: true, volume: 0 }).ok).toBe(true);
    expect(validateVideoPlaybackClaim(
      { ...base(), muted: true, volume: 80 }).ok).toBe(false);
  });

  it("creation/facade/accepted/purchasable/price 冒充拒", () => {
    expect(validateVideoPlaybackClaim({ ...base(), creation_enabled: true }).ok).toBe(false);
    expect(validateVideoPlaybackClaim({ ...base(), facade_ready: true }).ok).toBe(false);
    expect(validateVideoPlaybackClaim({ ...base(), accepted: true }).ok).toBe(false);
    expect(validateVideoPlaybackClaim({ ...base(), purchasable: true }).ok).toBe(false);
    expect(validateVideoPlaybackClaim({ ...base(), price: 0 as never }).ok).toBe(false);
  });

  it("缺失多余同形字零宽全角键拒", () => {
    const missing = base() as Record<string, unknown>;
    delete missing.volume;
    expect(validateVideoPlaybackClaim(missing).ok).toBe(false);
    expect(validateVideoPlaybackClaim({ ...base(), extra: 1 } as never).ok).toBe(false);
    // 西里尔 т (U+0442) 伪装 accepted 的 t
    expect(validateVideoPlaybackClaim(
      { ...base(), ["accep\u0442ed"]: false } as never).ok).toBe(false);
    // 西里尔 ԁ (U+0501) 伪装 enabled 的 d
    expect(validateVideoPlaybackClaim(
      { ...base(), ["enable\u0501"]: true } as never).ok).toBe(false);
    expect(validateVideoPlaybackClaim(
      { ...base(), ["vol\u200bume"]: 80 } as never).ok).toBe(false);
    expect(validateVideoPlaybackClaim(
      { ...base(), ["ｖolume"]: 80 } as never).ok).toBe(false);
  });

  it("非对象 fail-closed 与 disabled 空摘要", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      expect(validateVideoPlaybackClaim(bad).ok).toBe(false);
      expect(videoPlaybackSummary(bad)).toBe("");
      expect(videoEmbedUrl(bad)).toBe("");
    }
    const off = { ...base(), enabled: false, playback_mode: "disabled" };
    expect(validateVideoPlaybackClaim(off).ok).toBe(true);
    expect(videoPlaybackSummary(off)).toBe("");
  });

  it("embed 地址只给已校验 youtube/vimeo", () => {
    expect(videoEmbedUrl({ ...base(), video_id: "abc123" }))
      .toBe("https://www.youtube-nocookie.com/embed/abc123");
    expect(videoEmbedUrl({ ...base(), provider: "vimeo", video_id: "12345" }))
      .toBe("https://player.vimeo.com/video/12345");
    expect(videoEmbedUrl({ ...base(), provider: "twitch", video_id: "abc" })).toBe("");
    expect(videoEmbedUrl(
      { ...base(), playback_mode: "external-link", video_id: "abc" })).toBe("");
  });

  it("plan 严格与 reducedMotion", () => {
    const ok = planCockpitVideoPlayback({ provider: "vimeo", videoId: "12345" });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.embed_url).toBe("https://player.vimeo.com/video/12345");
      expect(ok.claim.creation_enabled).toBe(false);
      expect(ok.price).toBeNull();
    }
    expect(planCockpitVideoPlayback({ reducedMotion: true }).ok).toBe(true);
    expect(planCockpitVideoPlayback({ provider: "nope" }).ok).toBe(false);
    expect(planCockpitVideoPlayback({ videoId: "bad id" }).ok).toBe(false);
    expect(planCockpitVideoPlayback(
      { provider: "none", videoId: "abc" }).ok).toBe(false);
    expect(planCockpitVideoPlayback(
      { ["provid\u0435r"]: "vimeo" } as never).ok).toBe(false);
    expect(planCockpitVideoPlayback(null as never).ok).toBe(false);
  });
});
