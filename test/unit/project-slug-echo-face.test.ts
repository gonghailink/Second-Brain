/**
 * Brain200: project slug grammar errors echoed the rejected slug verbatim
 * and unbounded (tag, registry id, percent-decoded URL segment). Short
 * clean slugs still echo; dirty/oversized/non-string read as a fixed
 * placeholder with zero U+FFFD.
 */
import { describe, expect, it } from "vitest";
import { echoProjectSlug, projectSlugError, projectTagError } from "../../src/tags/system";

describe("brain200 project slug echo face", () => {
  it("short clean slugs still echo, valid slugs pass", () => {
    expect(echoProjectSlug("Bad Slug!")).toBe("Bad Slug!");
    expect(echoProjectSlug("")).toBe("");
    expect(echoProjectSlug("star-\u{1F600}")).toBe("star-\u{1F600}");
    expect(projectSlugError("good-slug_1")).toBeNull();
    expect(projectSlugError("Bad Slug!")).toBe(
      'invalid project tag "Bad Slug!": must match [a-z0-9][a-z0-9_-]{0,63}',
    );
    expect(projectTagError(["project:"])).toBe(
      'invalid project tag "": must match [a-z0-9][a-z0-9_-]{0,63}',
    );
  });

  it("oversized slugs read as placeholder, not reflected whole", () => {
    const huge = "A".repeat(100_000);
    expect(echoProjectSlug(huge)).toBe("<invalid>");
    const err = projectSlugError(huge)!;
    expect(err).toBe('invalid project tag "<invalid>": must match [a-z0-9][a-z0-9_-]{0,63}');
    expect(err.length).toBeLessThan(100);
    expect(projectTagError([`project:${huge}`])).toBe(err);
  });

  it("dirty and non-string slugs never echo, zero U+FFFD", () => {
    for (const dirty of ["\uD800x", "x\uDC00", "a\uFFFD b", "a\u0000b", "a\nb", 'a"b', "a\\b"]) {
      expect(echoProjectSlug(dirty)).toBe("<invalid>");
      expect(projectSlugError(dirty)).not.toContain("\uFFFD");
    }
    for (const nonString of [undefined, null, 42, {}, ["x"]]) {
      expect(echoProjectSlug(nonString)).toBe("<invalid>");
    }
  });
});
