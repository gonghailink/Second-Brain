/**
 * Brain209: the Notion response reader capped bytes (8MiB) and decoded
 * fatally, but nesting depth was unbounded -- a broken/compromised upstream
 * could nest an unknown field thousands deep inside the byte budget and
 * hand JSON.parse a stack-depth bomb. Over-deep now rejects whole;
 * brackets inside strings do not count, astral text intact.
 */
import { describe, it, expect } from "vitest";
import { readNotionJsonCapped } from "../../src/integrations/notion";

const res = (body: string) => new Response(body, { status: 200 });
const nest = (n: number) => '{"x":'.repeat(n) + "1" + "}".repeat(n);

describe("notion response depth face", () => {
  it("clean shallow body with astral text and brackets in strings passes", async () => {
    const body = JSON.stringify({ name: 'party \u{1F389} [[{{" }' });
    await expect(readNotionJsonCapped(res(body)))
      .resolves.toEqual({ name: 'party \u{1F389} [[{{" }' });
    await expect(readNotionJsonCapped(res(nest(10)))).resolves.toBeTypeOf("object");
  });

  it("over-deep nesting rejects whole, at-cap nesting passes", async () => {
    await expect(readNotionJsonCapped(res(nest(65))))
      .rejects.toThrow("nested too deep");
    await expect(readNotionJsonCapped(res(nest(5000))))
      .rejects.toThrow("nested too deep");
    await expect(readNotionJsonCapped(res(nest(64)))).resolves.toBeTypeOf("object");
  });

  it("array nesting counts too, escaped quotes do not end strings", async () => {
    await expect(readNotionJsonCapped(res("[".repeat(65) + "]".repeat(65))))
      .rejects.toThrow("nested too deep");
    const body = JSON.stringify({ a: '\\"[[[[' });
    await expect(readNotionJsonCapped(res(body)))
      .resolves.toEqual({ a: '\\"[[[[' });
  });
});
