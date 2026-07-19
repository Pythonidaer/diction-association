import { describe, expect, it } from "vitest";
import {
  isLettersOnlyOrthography,
  suggestSyllableCount,
} from "./suggestSyllables";

describe("suggestSyllableCount", () => {
  it("estimates common single words", () => {
    expect(suggestSyllableCount("cat")).toBe(1);
    expect(suggestSyllableCount("lemon")).toBe(2);
    expect(suggestSyllableCount("beautiful")).toBe(3);
  });

  it("sums multi-word phrases", () => {
    // Orthographic estimate — may disagree with spoken syllables (review page purpose).
    expect(suggestSyllableCount("super bowl")).toBe(3);
  });

  it("returns null for empty input", () => {
    expect(suggestSyllableCount("")).toBeNull();
    expect(suggestSyllableCount("   ")).toBeNull();
  });
});

describe("isLettersOnlyOrthography", () => {
  it("allows plain and hyphenated letter words", () => {
    expect(isLettersOnlyOrthography("abaya")).toBe(true);
    expect(isLettersOnlyOrthography("absent-minded")).toBe(true);
    expect(isLettersOnlyOrthography("science fiction")).toBe(true);
    expect(isLettersOnlyOrthography("alzheimer's")).toBe(true);
  });

  it("rejects numbers and special characters", () => {
    expect(isLettersOnlyOrthography("1930s")).toBe(false);
    expect(isLettersOnlyOrthography(".com")).toBe(false);
    expect(isLettersOnlyOrthography("16 ounces")).toBe(false);
    expect(isLettersOnlyOrthography("20/20")).toBe(false);
  });
});
