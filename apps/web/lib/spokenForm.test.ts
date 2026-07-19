import { describe, expect, it } from "vitest";
import { numberToWords, spokenSyllableEstimate, toSpokenForm } from "./spokenForm";

describe("toSpokenForm", () => {
  it("expands TLD-like tokens", () => {
    expect(toSpokenForm(".com")).toBe("dot com");
  });

  it("expands quantities", () => {
    expect(toSpokenForm("16 ounces")).toBe("sixteen ounces");
    expect(toSpokenForm("10 years")).toBe("ten years");
  });

  it("uses conventional aliases for well-known codes", () => {
    expect(toSpokenForm("007")).toBe("double oh seven");
    expect(spokenSyllableEstimate("007").syllables).toBe(5);
  });
});

describe("spokenSyllableEstimate", () => {
  it("counts syllables on the spoken expansion", () => {
    expect(spokenSyllableEstimate("16 ounces")).toEqual({
      spokenForm: "sixteen ounces",
      syllables: 4,
    });
    expect(spokenSyllableEstimate(".com").syllables).toBe(2);
  });
});

describe("numberToWords", () => {
  it("handles teens and tens", () => {
    expect(numberToWords(16)).toBe("sixteen");
    expect(numberToWords(20)).toBe("twenty");
    expect(numberToWords(100)).toBe("one hundred");
  });
});
