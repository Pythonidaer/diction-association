import { prisma, type Prisma } from "@diction/database";
import type { SearchMode } from "@diction/shared";
import { SEARCH_MODES } from "@diction/shared";

export interface SearchParams {
  q?: string;
  mode?: SearchMode;
  partOfSpeech?: string;
  syllables?: number;
  syllablesMin?: number;
  syllablesMax?: number;
  startsWith?: string;
  endsWith?: string;
  contains?: string;
  lemma?: string;
  source?: string;
  page?: number;
  pageSize?: number;
}

export interface SearchResultItem {
  word: string;
  normalizedText: string;
  matchType: string;
  matchedFrom?: string;
  associationWeight?: number | null;
  relationType?: string;
  partOfSpeech?: string | null;
  shortDefinition?: string | null;
  sourceLabel?: string | null;
  contentOrigin?: string | null;
  syllableCount?: number | null;
}

function parseMode(raw: string | undefined): SearchMode {
  if (raw && (SEARCH_MODES as readonly string[]).includes(raw)) {
    return raw as SearchMode;
  }
  return "WORD";
}

function parseOptionalInt(raw: string | undefined): number | undefined {
  if (raw == null || raw === "") return undefined;
  const n = Number(raw);
  return Number.isFinite(n) ? n : undefined;
}

/** Map common POS names/aliases to PartOfSpeech.code values used in the DB. */
const POS_CODE_ALIASES: Record<string, string> = {
  n: "n",
  noun: "n",
  v: "v",
  verb: "v",
  adj: "adj",
  adjective: "adj",
  adv: "adv",
  adverb: "adv",
  pron: "pron",
  pronoun: "pron",
  prep: "prep",
  preposition: "prep",
  conj: "conj",
  conjunction: "conj",
  interj: "interj",
  interjection: "interj",
  det: "det",
  determiner: "det",
  art: "art",
  article: "art",
  num: "num",
  numeral: "num",
};

export function normalizePartOfSpeechCode(
  raw: string | undefined,
): string | undefined {
  if (!raw?.trim()) return undefined;
  const key = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
  return POS_CODE_ALIASES[key] ?? key;
}

/**
 * Expand simple wildcards in the main search box.
 *
 * - `a*`  → starts with "a" (same idea as Browse → letter A)
 * - `*ing` → ends with "ing"
 * - `*phon*` → contains "phon"
 * - plain `a` → contains "a" (substring; not the same as Browse)
 *
 * Explicit startsWith / endsWith / contains query params still win when set.
 */
export function expandSearchQuery(raw: string | undefined): {
  /** Plain query for association/definition modes when no wildcard was used */
  q?: string;
  startsWith?: string;
  endsWith?: string;
  contains?: string;
  usedWildcard: boolean;
} {
  if (!raw?.trim()) {
    return { usedWildcard: false };
  }
  const t = raw.trim().toLowerCase();
  if (!t.includes("*")) {
    return { q: t, usedWildcard: false };
  }

  // prefix*
  if (/^[^*]+\*$/.test(t)) {
    const prefix = t.slice(0, -1);
    return prefix
      ? { startsWith: prefix, usedWildcard: true }
      : { usedWildcard: true };
  }
  // *suffix
  if (/^\*[^*]+$/.test(t)) {
    const suffix = t.slice(1);
    return suffix
      ? { endsWith: suffix, usedWildcard: true }
      : { usedWildcard: true };
  }
  // *contains*
  if (/^\*[^*]+\*$/.test(t)) {
    const mid = t.slice(1, -1);
    return mid
      ? { contains: mid, usedWildcard: true }
      : { usedWildcard: true };
  }

  // Unsupported mixed patterns → strip stars and treat as contains
  const stripped = t.replace(/\*/g, "");
  return stripped
    ? { contains: stripped, usedWildcard: true }
    : { usedWildcard: true };
}

export function parseSearchParams(
  input: Record<string, string | string[] | undefined>,
): SearchParams {
  const get = (key: string) => {
    const v = input[key];
    return Array.isArray(v) ? v[0] : v;
  };
  const page = Number(get("page") ?? "1");
  const pageSize = Number(get("pageSize") ?? "20");
  let syllables = parseOptionalInt(get("syllables"));
  let syllablesMin = parseOptionalInt(get("syllablesMin"));
  let syllablesMax = parseOptionalInt(get("syllablesMax"));

  // Drop non-positive syllable constraints
  if (syllables != null && syllables < 1) syllables = undefined;
  if (syllablesMin != null && syllablesMin < 1) syllablesMin = undefined;
  if (syllablesMax != null && syllablesMax < 1) syllablesMax = undefined;

  // Contradictory range → no matches (signaled by invalid sentinel handled in filter)
  if (
    syllablesMin != null &&
    syllablesMax != null &&
    syllablesMin > syllablesMax
  ) {
    syllablesMin = undefined;
    syllablesMax = undefined;
    // Force empty result via impossible exact match
    syllables = -1;
  }

  const rawQ = get("q")?.trim() || undefined;
  const expanded = expandSearchQuery(rawQ);
  const explicitStarts = get("startsWith")?.trim() || undefined;
  const explicitEnds = get("endsWith")?.trim() || undefined;
  const explicitContains = get("contains")?.trim() || undefined;

  return {
    // Keep the raw box value (including `a*`) for form round-trip.
    q: rawQ,
    mode: parseMode(get("mode")),
    partOfSpeech: normalizePartOfSpeechCode(get("partOfSpeech")),
    syllables,
    syllablesMin,
    syllablesMax,
    startsWith: explicitStarts || expanded.startsWith,
    endsWith: explicitEnds || expanded.endsWith,
    contains: explicitContains || expanded.contains,
    lemma: get("lemma")?.trim() || undefined,
    source: get("source")?.trim() || undefined,
    page: Number.isFinite(page) && page > 0 ? page : 1,
    pageSize:
      Number.isFinite(pageSize) && pageSize > 0 && pageSize <= 100
        ? pageSize
        : 20,
  };
}

/** Build syllable attribute filter. Exact takes precedence over min/max. */
export function syllableAttributeFilter(
  params: Pick<SearchParams, "syllables" | "syllablesMin" | "syllablesMax">,
): Prisma.WordAttributeWhereInput | undefined {
  if (params.syllables === -1) {
    return {
      attributeType: "SYLLABLE_COUNT",
      numericValue: -1,
    };
  }
  if (params.syllables != null && Number.isFinite(params.syllables)) {
    return {
      attributeType: "SYLLABLE_COUNT",
      numericValue: params.syllables,
    };
  }
  const numericValue: { gte?: number; lte?: number } = {};
  if (params.syllablesMin != null && Number.isFinite(params.syllablesMin)) {
    numericValue.gte = params.syllablesMin;
  }
  if (params.syllablesMax != null && Number.isFinite(params.syllablesMax)) {
    numericValue.lte = params.syllablesMax;
  }
  if (Object.keys(numericValue).length === 0) return undefined;
  return {
    attributeType: "SYLLABLE_COUNT",
    numericValue,
  };
}

export function hasSyllableConstraint(
  params: Pick<SearchParams, "syllables" | "syllablesMin" | "syllablesMax">,
): boolean {
  return syllableAttributeFilter(params) != null;
}

/** Spelling filter for association cue/response word text. */
export function associationSpellingFilter(
  params: Pick<SearchParams, "startsWith" | "endsWith" | "contains" | "q">,
  q?: string,
): Prisma.StringFilter {
  if (params.startsWith) return { startsWith: params.startsWith.toLowerCase() };
  if (params.endsWith) return { endsWith: params.endsWith.toLowerCase() };
  if (params.contains) return { contains: params.contains.toLowerCase() };
  if (q && !q.includes("*")) return { contains: q.toLowerCase() };
  // Fallback after wildcard strip
  if (q) return { contains: q.toLowerCase() };
  return { contains: "" };
}

export function wordMatchesSpelling(
  normalizedText: string,
  params: Pick<SearchParams, "startsWith" | "endsWith" | "contains" | "q">,
  q?: string,
): boolean {
  const text = normalizedText.toLowerCase();
  if (params.startsWith) return text.startsWith(params.startsWith.toLowerCase());
  if (params.endsWith) return text.endsWith(params.endsWith.toLowerCase());
  if (params.contains) return text.includes(params.contains.toLowerCase());
  if (q) return text.includes(q.toLowerCase());
  return false;
}

function spellingWhere(
  params: SearchParams,
  q?: string,
): Prisma.StringFilter | undefined {
  const filter: Prisma.StringFilter = {};
  if (params.startsWith) filter.startsWith = params.startsWith.toLowerCase();
  if (params.endsWith) filter.endsWith = params.endsWith.toLowerCase();
  if (params.contains) filter.contains = params.contains.toLowerCase();
  // Plain q = substring. Wildcard q (e.g. a*) is already expanded into
  // startsWith/endsWith/contains — do not also contains-match the raw "a*".
  if (q && !q.includes("*")) filter.contains = q.toLowerCase();
  return Object.keys(filter).length ? filter : undefined;
}

/**
 * Word-level where clause.
 *
 * Dictionary `source` and `partOfSpeech` filter via Sense rows. Syllable
 * attributes may come from a different Source (e.g. cmudict) and are ANDed
 * separately — a dictionary source filter does not require the syllable
 * attribute to share that source.
 */
export function buildWordWhere(params: SearchParams): Prisma.WordWhereInput {
  const q =
    params.mode === "WORD" || params.mode === "ALL" || !params.mode
      ? params.q?.toLowerCase()
      : undefined;
  const normalizedText = spellingWhere(params, q);
  const syllable = syllableAttributeFilter(params);

  const senseSome: Prisma.SenseWhereInput = {};
  if (params.partOfSpeech) {
    senseSome.partOfSpeech = { code: params.partOfSpeech };
  }
  if (params.source) {
    senseSome.source = { slug: params.source };
  }

  const where: Prisma.WordWhereInput = {};
  if (normalizedText) where.normalizedText = normalizedText;
  if (syllable) where.attributes = { some: syllable };
  if (Object.keys(senseSome).length) {
    where.senses = { some: senseSome };
  }
  return where;
}

function mapWordResult(
  w: {
    displayText: string;
    normalizedText: string;
    senses: Array<{
      definition: string;
      partOfSpeech: { name: string } | null;
      source: { name: string; contentOrigin: string };
    }>;
    attributes?: Array<{ attributeType: string; numericValue: number | null }>;
  },
  matchType: string,
): SearchResultItem {
  const syllable = w.attributes?.find(
    (a) => a.attributeType === "SYLLABLE_COUNT" && a.numericValue != null,
  );
  // Prefer the first included sense — callers should filter senses to the
  // active POS/source so the snippet matches the search filters.
  const sense = w.senses[0];
  return {
    word: w.displayText,
    normalizedText: w.normalizedText,
    matchType,
    partOfSpeech: sense?.partOfSpeech?.name ?? null,
    shortDefinition: sense?.definition ?? null,
    sourceLabel: sense?.source.name ?? null,
    contentOrigin: sense?.source.contentOrigin ?? null,
    syllableCount: syllable?.numericValue ?? null,
  };
}

/**
 * Include one sense for result snippets. When POS/source filters are active,
 * only load a matching sense so we don't show a verb gloss for a noun filter.
 */
export function wordIncludeFor(params: Pick<SearchParams, "partOfSpeech" | "source">) {
  const senseWhere: Prisma.SenseWhereInput = {};
  if (params.partOfSpeech) {
    senseWhere.partOfSpeech = { code: params.partOfSpeech };
  }
  if (params.source) {
    senseWhere.source = { slug: params.source };
  }
  return {
    senses: {
      ...(Object.keys(senseWhere).length ? { where: senseWhere } : {}),
      take: 1,
      include: { partOfSpeech: true, source: true },
      orderBy: { sourceOrder: "asc" as const },
    },
    attributes: {
      where: { attributeType: "SYLLABLE_COUNT" as const },
      take: 8,
    },
  };
}

export async function searchWords(params: SearchParams): Promise<{
  total: number;
  page: number;
  pageSize: number;
  results: SearchResultItem[];
}> {
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 20;
  const skip = (page - 1) * pageSize;
  const mode = params.mode ?? "WORD";
  // Association / definition modes use a literal needle; strip wildcards if present.
  const q = params.q?.includes("*")
    ? (params.startsWith ||
        params.endsWith ||
        params.contains ||
        params.q.replace(/\*/g, "") ||
        undefined
      )?.toLowerCase()
    : params.q?.toLowerCase();
  const syllable = syllableAttributeFilter(params);
  const wordInclude = wordIncludeFor(params);
  const spelling = {
    normalizedText: spellingWhere(
      { ...params, mode: "WORD" },
      undefined,
    ),
  };

  if (params.lemma || mode === "LEMMA") {
    const lemmaQ = (params.lemma ?? params.q ?? "").toLowerCase();
    if (!lemmaQ) {
      return { total: 0, page, pageSize, results: [] };
    }
    const wordWhere = buildWordWhere({ ...params, q: undefined, mode: "WORD" });
    if (spelling.normalizedText) {
      wordWhere.normalizedText = spelling.normalizedText;
    }
    const lemmaWhere: Prisma.WordAttributeWhereInput = {
      attributeType: "LEMMA",
      textValue: { equals: lemmaQ, mode: "insensitive" },
      word: wordWhere,
    };
    const [attrs, total] = await Promise.all([
      prisma.wordAttribute.findMany({
        where: lemmaWhere,
        include: {
          word: { include: wordInclude },
          source: true,
        },
        skip,
        take: pageSize,
      }),
      prisma.wordAttribute.count({ where: lemmaWhere }),
    ]);
    return {
      total,
      page,
      pageSize,
      results: attrs.map((a) => ({
        ...mapWordResult(a.word, "LEMMA"),
        matchedFrom: a.textValue ?? undefined,
        sourceLabel: a.source.name,
        contentOrigin: a.source.contentOrigin,
      })),
    };
  }

  if (mode === "ASSOCIATION" && (q || params.startsWith || params.endsWith || params.contains)) {
    // Spelling applies to the *query-matched* end (cue or response).
    // Syllable filters apply to the *displayed* end (the associate shown).
    // Otherwise a 1-syllable cue like "ask" would surface multi-syllable responses.
    const spelling = associationSpellingFilter(params, q);
    const displayedHasSyllables = syllable
      ? { attributes: { some: syllable } }
      : {};

    const where: Prisma.AssociationRelationWhereInput = {
      OR: [
        {
          // Cue matches query → show response (response must meet syllable filter)
          sourceWord: { normalizedText: spelling },
          ...(syllable
            ? { targetWord: { is: { ...displayedHasSyllables } } }
            : {}),
        },
        {
          // Response matches query → show cue (cue must meet syllable filter)
          targetWord: { normalizedText: spelling },
          ...(syllable ? { sourceWord: { ...displayedHasSyllables } } : {}),
        },
        ...(syllable || !q
          ? []
          : [{ unresolvedTargetText: { contains: q } }]),
      ],
      ...(params.source ? { source: { slug: params.source } } : {}),
    };
    const [associations, total] = await Promise.all([
      prisma.associationRelation.findMany({
        where,
        include: {
          sourceWord: {
            include: {
              attributes: {
                where: { attributeType: "SYLLABLE_COUNT" },
                take: 4,
              },
            },
          },
          targetWord: {
            include: {
              attributes: {
                where: { attributeType: "SYLLABLE_COUNT" },
                take: 4,
              },
            },
          },
          source: true,
        },
        orderBy: [{ weight: "desc" }, { rank: "asc" }],
        skip,
        take: pageSize,
      }),
      prisma.associationRelation.count({ where }),
    ]);
    return {
      total,
      page,
      pageSize,
      results: associations.map((a) => {
        const cueMatch = wordMatchesSpelling(a.sourceWord.normalizedText, params, q);
        const word = cueMatch
          ? (a.targetWord?.displayText ?? a.unresolvedTargetText ?? a.targetKey)
          : a.sourceWord.displayText;
        const normalizedText = cueMatch
          ? (a.targetWord?.normalizedText ?? a.targetKey)
          : a.sourceWord.normalizedText;
        const attrs = cueMatch
          ? a.targetWord?.attributes
          : a.sourceWord.attributes;
        const syllableCount =
          attrs?.find((x) => x.numericValue != null)?.numericValue ?? null;
        return {
          word,
          normalizedText,
          matchType: "ASSOCIATION",
          matchedFrom: cueMatch
            ? a.sourceWord.displayText
            : (a.targetWord?.displayText ??
              a.unresolvedTargetText ??
              a.targetKey),
          associationWeight: a.weight,
          relationType: a.relationType,
          sourceLabel: a.source.name,
          contentOrigin: a.source.contentOrigin,
          syllableCount,
        };
      }),
    };
  }

  if (mode === "DEFINITION" && q) {
    const wordWhere = buildWordWhere({ ...params, q: undefined, mode: "WORD" });
    // Apply spelling filters without definition q on word text
    if (spelling.normalizedText) {
      wordWhere.normalizedText = spelling.normalizedText;
    }
    const where: Prisma.SenseWhereInput = {
      definition: { contains: q, mode: "insensitive" },
      ...(params.partOfSpeech
        ? { partOfSpeech: { code: params.partOfSpeech } }
        : {}),
      ...(params.source ? { source: { slug: params.source } } : {}),
      word: wordWhere,
    };
    const [senses, total] = await Promise.all([
      prisma.sense.findMany({
        where,
        include: {
          word: { include: wordInclude },
          partOfSpeech: true,
          source: true,
        },
        skip,
        take: pageSize,
        orderBy: { word: { normalizedText: "asc" } },
      }),
      prisma.sense.count({ where }),
    ]);
    return {
      total,
      page,
      pageSize,
      results: senses.map((s) => ({
        word: s.word.displayText,
        normalizedText: s.word.normalizedText,
        matchType: "DEFINITION",
        partOfSpeech: s.partOfSpeech?.name ?? null,
        shortDefinition: s.definition,
        sourceLabel: s.source.name,
        contentOrigin: s.source.contentOrigin,
        syllableCount:
          s.word.attributes.find((a) => a.numericValue != null)?.numericValue ??
          null,
      })),
    };
  }

  if ((mode === "SYNONYM" || mode === "ANTONYM") && q) {
    const relationType = mode === "SYNONYM" ? "SYNONYM" : "ANTONYM";
    const wordConstraint: Prisma.WordWhereInput = syllable
      ? { attributes: { some: syllable } }
      : {};
    const where: Prisma.LexicalRelationWhereInput = {
      relationType,
      OR: [
        {
          sourceWord: {
            normalizedText: { contains: q },
            ...wordConstraint,
          },
        },
        {
          targetWord: {
            normalizedText: { contains: q },
            ...wordConstraint,
          },
        },
      ],
      ...(params.source ? { source: { slug: params.source } } : {}),
    };
    const [relations, total] = await Promise.all([
      prisma.lexicalRelation.findMany({
        where,
        include: {
          sourceWord: { include: wordInclude },
          targetWord: { include: wordInclude },
          source: true,
        },
        skip,
        take: pageSize,
      }),
      prisma.lexicalRelation.count({ where }),
    ]);
    return {
      total,
      page,
      pageSize,
      results: relations.map((r) => {
        const fromSource = r.sourceWord.normalizedText.includes(q);
        const word = fromSource ? r.targetWord : r.sourceWord;
        const matchedFrom = fromSource
          ? r.sourceWord.displayText
          : r.targetWord.displayText;
        return {
          ...mapWordResult(word, mode),
          matchedFrom,
          relationType,
          sourceLabel: r.source.name,
          contentOrigin: r.source.contentOrigin,
        };
      }),
    };
  }

  // WORD / ALL / spelling-only / syllable filters (distinct Word rows)
  const where = buildWordWhere(params);
  const matchType = hasSyllableConstraint(params)
    ? "SYLLABLES"
    : params.startsWith
      ? "PREFIX"
      : params.endsWith
        ? "SUFFIX"
        : params.contains
          ? "CONTAINS"
          : "WORD";

  const [words, total] = await Promise.all([
    prisma.word.findMany({
      where,
      include: wordInclude,
      orderBy: { normalizedText: "asc" },
      skip,
      take: pageSize,
    }),
    prisma.word.count({ where }),
  ]);

  let results: SearchResultItem[] = words.map((w) => mapWordResult(w, matchType));

  if (mode === "ALL" && q) {
    const assoc = await searchWords({
      ...params,
      mode: "ASSOCIATION",
      page: 1,
      pageSize: Math.min(10, pageSize),
    });
    results = [
      ...results,
      ...assoc.results.map((r) => ({ ...r, matchType: "ASSOCIATION" as const })),
    ];
  }

  return { total, page, pageSize, results };
}
