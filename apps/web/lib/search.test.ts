import { describe, expect, it } from "vitest";
import { parseSearchParams } from "./search";

describe("parseSearchParams", () => {
  it("defaults mode and pagination", () => {
    const parsed = parseSearchParams({});
    expect(parsed.mode).toBe("WORD");
    expect(parsed.page).toBe(1);
    expect(parsed.pageSize).toBe(20);
  });

  it("accepts known modes and clamps page size", () => {
    const parsed = parseSearchParams({
      mode: "ASSOCIATION",
      q: "party",
      page: "2",
      pageSize: "999",
    });
    expect(parsed.mode).toBe("ASSOCIATION");
    expect(parsed.q).toBe("party");
    expect(parsed.page).toBe(2);
    expect(parsed.pageSize).toBe(20);
  });

  it("rejects unknown modes", () => {
    const parsed = parseSearchParams({ mode: "MAGIC" });
    expect(parsed.mode).toBe("WORD");
  });
});
