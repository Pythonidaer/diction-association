import { describe, expect, it } from "vitest";
import {
  associationSpellingFilter,
  buildWordWhere,
  expandSearchQuery,
  hasSyllableConstraint,
  normalizePartOfSpeechCode,
  parseSearchParams,
  syllableAttributeFilter,
  wordIncludeFor,
  wordMatchesSpelling,
} from "./search";
import {
  alternateSyllableCounts,
  compareSyllableAttributes,
  hasAlternatePronunciations,
  selectPrimarySyllable,
} from "./syllables";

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

  it("parses exact syllable filter", () => {
    const parsed = parseSearchParams({ syllables: "3" });
    expect(parsed.syllables).toBe(3);
    expect(syllableAttributeFilter(parsed)).toEqual({
      attributeType: "SYLLABLE_COUNT",
      numericValue: 3,
    });
  });

  it("parses minimum and maximum filters", () => {
    const parsed = parseSearchParams({
      syllablesMin: "2",
      syllablesMax: "4",
    });
    expect(parsed.syllablesMin).toBe(2);
    expect(parsed.syllablesMax).toBe(4);
    expect(syllableAttributeFilter(parsed)).toEqual({
      attributeType: "SYLLABLE_COUNT",
      numericValue: { gte: 2, lte: 4 },
    });
  });

  it("gives exact syllables precedence over range", () => {
    const parsed = parseSearchParams({
      syllables: "3",
      syllablesMin: "2",
      syllablesMax: "4",
    });
    expect(syllableAttributeFilter(parsed)).toEqual({
      attributeType: "SYLLABLE_COUNT",
      numericValue: 3,
    });
  });

  it("invalidates contradictory ranges", () => {
    const parsed = parseSearchParams({
      syllablesMin: "5",
      syllablesMax: "2",
    });
    expect(parsed.syllables).toBe(-1);
    expect(hasSyllableConstraint(parsed)).toBe(true);
  });

  it("drops non-positive syllable params", () => {
    const parsed = parseSearchParams({
      syllables: "0",
      syllablesMin: "-1",
    });
    expect(parsed.syllables).toBeUndefined();
    expect(parsed.syllablesMin).toBeUndefined();
  });
});

describe("buildWordWhere composition", () => {
  it("combines syllable + part of speech", () => {
    const where = buildWordWhere({
      syllables: 3,
      partOfSpeech: "n",
    });
    expect(where.attributes).toEqual({
      some: { attributeType: "SYLLABLE_COUNT", numericValue: 3 },
    });
    expect(where.senses).toEqual({
      some: { partOfSpeech: { code: "n" } },
    });
  });

  it("combines syllable + prefix", () => {
    const where = buildWordWhere({
      syllables: 4,
      startsWith: "anti",
    });
    expect(where.normalizedText).toEqual({ startsWith: "anti" });
    expect(where.attributes).toBeTruthy();
  });

  it("combines dictionary source with independent syllable fact", () => {
    const where = buildWordWhere({
      syllables: 2,
      partOfSpeech: "v",
      source: "another-open-dictionary",
    });
    expect(where.senses).toEqual({
      some: {
        partOfSpeech: { code: "v" },
        source: { slug: "another-open-dictionary" },
      },
    });
    expect(where.attributes).toEqual({
      some: { attributeType: "SYLLABLE_COUNT", numericValue: 2 },
    });
  });

  it("range filter uses gte/lte", () => {
    const where = buildWordWhere({
      syllablesMin: 2,
      syllablesMax: 4,
    });
    expect(where.attributes).toEqual({
      some: {
        attributeType: "SYLLABLE_COUNT",
        numericValue: { gte: 2, lte: 4 },
      },
    });
  });
});

describe("association spelling + display syllable semantics", () => {
  it("uses prefix spelling for a*", () => {
    const params = parseSearchParams({ q: "a*", syllables: "1" });
    expect(params.startsWith).toBe("a");
    expect(associationSpellingFilter(params, "a")).toEqual({
      startsWith: "a",
    });
    expect(wordMatchesSpelling("ask", params, "a")).toBe(true);
    expect(wordMatchesSpelling("cat", params, "a")).toBe(false);
  });
});

describe("expandSearchQuery / wildcards", () => {
  it("treats plain text as a non-wildcard query", () => {
    expect(expandSearchQuery("a")).toEqual({ q: "a", usedWildcard: false });
  });

  it("expands prefix wildcard like Browse letter links", () => {
    expect(expandSearchQuery("a*")).toEqual({
      startsWith: "a",
      usedWildcard: true,
    });
    const parsed = parseSearchParams({ q: "a*" });
    expect(parsed.q).toBe("a*");
    expect(parsed.startsWith).toBe("a");
    expect(buildWordWhere(parsed).normalizedText).toEqual({ startsWith: "a" });
  });

  it("expands suffix and contains wildcards", () => {
    expect(expandSearchQuery("*ing")).toEqual({
      endsWith: "ing",
      usedWildcard: true,
    });
    expect(expandSearchQuery("*phon*")).toEqual({
      contains: "phon",
      usedWildcard: true,
    });
  });
});

describe("normalizePartOfSpeechCode", () => {
  it("maps names and codes", () => {
    expect(normalizePartOfSpeechCode("n")).toBe("n");
    expect(normalizePartOfSpeechCode("Noun")).toBe("n");
    expect(normalizePartOfSpeechCode("verb")).toBe("v");
    expect(normalizePartOfSpeechCode("ADJ")).toBe("adj");
  });
});

describe("wordIncludeFor", () => {
  it("filters included senses by POS so snippets match the filter", () => {
    const include = wordIncludeFor({ partOfSpeech: "n" });
    expect(include.senses.where).toEqual({
      partOfSpeech: { code: "n" },
    });
    expect(include.senses.take).toBe(1);
  });

  it("loads any first sense when POS is unset", () => {
    const include = wordIncludeFor({});
    expect(include.senses.where).toBeUndefined();
  });
});

describe("primary syllable display", () => {
  const attrs = [
    {
      attributeType: "SYLLABLE_COUNT",
      numericValue: 3,
      sourceRecordId: "word(2)",
    },
    {
      attributeType: "SYLLABLE_COUNT",
      numericValue: 2,
      sourceRecordId: "word",
    },
    {
      attributeType: "SYLLABLE_COUNT",
      numericValue: 4,
      sourceRecordId: "word(3)",
    },
  ];

  it("prefers unnumbered primary record", () => {
    const primary = selectPrimarySyllable(attrs);
    expect(primary?.sourceRecordId).toBe("word");
    expect(primary?.numericValue).toBe(2);
  });

  it("falls back to lowest numbered variant", () => {
    const primary = selectPrimarySyllable([
      {
        attributeType: "SYLLABLE_COUNT",
        numericValue: 4,
        sourceRecordId: "word(3)",
      },
      {
        attributeType: "SYLLABLE_COUNT",
        numericValue: 3,
        sourceRecordId: "word(2)",
      },
    ]);
    expect(primary?.sourceRecordId).toBe("word(2)");
  });

  it("reports alternate counts when they differ", () => {
    const primary = selectPrimarySyllable(attrs);
    expect(alternateSyllableCounts(attrs, primary)).toEqual([3, 4]);
    expect(hasAlternatePronunciations(attrs)).toBe(true);
  });

  it("unavailable when no syllable attributes", () => {
    expect(selectPrimarySyllable([])).toBeNull();
    expect(hasAlternatePronunciations([])).toBe(false);
  });

  it("orders deterministically", () => {
    const sorted = [...attrs].sort(compareSyllableAttributes);
    expect(sorted.map((a) => a.sourceRecordId)).toEqual([
      "word",
      "word(2)",
      "word(3)",
    ]);
  });
});
