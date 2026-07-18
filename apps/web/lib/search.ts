import { prisma } from "@diction/database";
import type { SearchMode } from "@diction/shared";
import { SEARCH_MODES } from "@diction/shared";

export interface SearchParams {
  q?: string;
  mode?: SearchMode;
  partOfSpeech?: string;
  syllables?: number;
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
}

function parseMode(raw: string | undefined): SearchMode {
  if (raw && (SEARCH_MODES as readonly string[]).includes(raw)) {
    return raw as SearchMode;
  }
  return "WORD";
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
  const syllablesRaw = get("syllables");
  return {
    q: get("q")?.trim() || undefined,
    mode: parseMode(get("mode")),
    partOfSpeech: get("partOfSpeech")?.trim() || undefined,
    syllables: syllablesRaw ? Number(syllablesRaw) : undefined,
    startsWith: get("startsWith")?.trim() || undefined,
    endsWith: get("endsWith")?.trim() || undefined,
    contains: get("contains")?.trim() || undefined,
    lemma: get("lemma")?.trim() || undefined,
    source: get("source")?.trim() || undefined,
    page: Number.isFinite(page) && page > 0 ? page : 1,
    pageSize:
      Number.isFinite(pageSize) && pageSize > 0 && pageSize <= 100
        ? pageSize
        : 20,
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
  const q = params.q?.toLowerCase();

  const spellingFilters: {
    normalizedText?: { startsWith?: string; endsWith?: string; contains?: string };
  } = {};
  if (params.startsWith) {
    spellingFilters.normalizedText = {
      ...(spellingFilters.normalizedText ?? {}),
      startsWith: params.startsWith.toLowerCase(),
    };
  }
  if (params.endsWith) {
    spellingFilters.normalizedText = {
      ...(spellingFilters.normalizedText ?? {}),
      endsWith: params.endsWith.toLowerCase(),
    };
  }
  if (params.contains) {
    spellingFilters.normalizedText = {
      ...(spellingFilters.normalizedText ?? {}),
      contains: params.contains.toLowerCase(),
    };
  }

  // Syllable / lemma filters — only match when attributes exist
  if (params.syllables != null && Number.isFinite(params.syllables)) {
    const words = await prisma.word.findMany({
      where: {
        ...spellingFilters,
        attributes: {
          some: {
            attributeType: "SYLLABLE_COUNT",
            numericValue: params.syllables,
          },
        },
      },
      include: {
        senses: {
          take: 1,
          include: { partOfSpeech: true, source: true },
          orderBy: { sourceOrder: "asc" },
        },
      },
      skip,
      take: pageSize,
      orderBy: { normalizedText: "asc" },
    });
    const total = await prisma.word.count({
      where: {
        ...spellingFilters,
        attributes: {
          some: {
            attributeType: "SYLLABLE_COUNT",
            numericValue: params.syllables,
          },
        },
      },
    });
    return {
      total,
      page,
      pageSize,
      results: words.map((w) => ({
        word: w.displayText,
        normalizedText: w.normalizedText,
        matchType: "SYLLABLES",
        partOfSpeech: w.senses[0]?.partOfSpeech?.name ?? null,
        shortDefinition: w.senses[0]?.definition ?? null,
        sourceLabel: w.senses[0]?.source.name ?? null,
        contentOrigin: w.senses[0]?.source.contentOrigin ?? null,
      })),
    };
  }

  if (params.lemma || mode === "LEMMA") {
    const lemmaQ = (params.lemma ?? params.q ?? "").toLowerCase();
    if (!lemmaQ) {
      return { total: 0, page, pageSize, results: [] };
    }
    const attrs = await prisma.wordAttribute.findMany({
      where: {
        attributeType: "LEMMA",
        textValue: { equals: lemmaQ, mode: "insensitive" },
        word: spellingFilters,
      },
      include: {
        word: {
          include: {
            senses: {
              take: 1,
              include: { partOfSpeech: true, source: true },
              orderBy: { sourceOrder: "asc" },
            },
          },
        },
        source: true,
      },
      skip,
      take: pageSize,
    });
    const total = await prisma.wordAttribute.count({
      where: {
        attributeType: "LEMMA",
        textValue: { equals: lemmaQ, mode: "insensitive" },
        word: spellingFilters,
      },
    });
    return {
      total,
      page,
      pageSize,
      results: attrs.map((a) => ({
        word: a.word.displayText,
        normalizedText: a.word.normalizedText,
        matchType: "LEMMA",
        matchedFrom: a.textValue ?? undefined,
        partOfSpeech: a.word.senses[0]?.partOfSpeech?.name ?? null,
        shortDefinition: a.word.senses[0]?.definition ?? null,
        sourceLabel: a.source.name,
        contentOrigin: a.source.contentOrigin,
      })),
    };
  }

  if (mode === "ASSOCIATION" && q) {
    const associations = await prisma.associationRelation.findMany({
      where: {
        OR: [
          { sourceWord: { normalizedText: { contains: q } } },
          { targetWord: { normalizedText: { contains: q } } },
          { unresolvedTargetText: { contains: q } },
        ],
        ...(params.source
          ? { source: { slug: params.source } }
          : {}),
      },
      include: {
        sourceWord: true,
        targetWord: true,
        source: true,
      },
      orderBy: [{ weight: "desc" }, { rank: "asc" }],
      skip,
      take: pageSize,
    });
    const total = await prisma.associationRelation.count({
      where: {
        OR: [
          { sourceWord: { normalizedText: { contains: q } } },
          { targetWord: { normalizedText: { contains: q } } },
          { unresolvedTargetText: { contains: q } },
        ],
        ...(params.source ? { source: { slug: params.source } } : {}),
      },
    });
    return {
      total,
      page,
      pageSize,
      results: associations.map((a) => {
        const cueMatch = a.sourceWord.normalizedText.includes(q);
        return {
          word: cueMatch
            ? (a.targetWord?.displayText ?? a.unresolvedTargetText ?? a.targetKey)
            : a.sourceWord.displayText,
          normalizedText: cueMatch
            ? (a.targetWord?.normalizedText ?? a.targetKey)
            : a.sourceWord.normalizedText,
          matchType: "ASSOCIATION",
          matchedFrom: cueMatch
            ? a.sourceWord.displayText
            : (a.targetWord?.displayText ?? a.unresolvedTargetText ?? a.targetKey),
          associationWeight: a.weight,
          relationType: a.relationType,
          sourceLabel: a.source.name,
          contentOrigin: a.source.contentOrigin,
        };
      }),
    };
  }

  if (mode === "DEFINITION" && q) {
    const senses = await prisma.sense.findMany({
      where: {
        definition: { contains: q, mode: "insensitive" },
        ...(params.partOfSpeech
          ? { partOfSpeech: { code: params.partOfSpeech } }
          : {}),
        ...(params.source ? { source: { slug: params.source } } : {}),
        word: spellingFilters,
      },
      include: {
        word: true,
        partOfSpeech: true,
        source: true,
      },
      skip,
      take: pageSize,
      orderBy: { word: { normalizedText: "asc" } },
    });
    const total = await prisma.sense.count({
      where: {
        definition: { contains: q, mode: "insensitive" },
        ...(params.partOfSpeech
          ? { partOfSpeech: { code: params.partOfSpeech } }
          : {}),
        ...(params.source ? { source: { slug: params.source } } : {}),
        word: spellingFilters,
      },
    });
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
      })),
    };
  }

  if ((mode === "SYNONYM" || mode === "ANTONYM") && q) {
    const relationType = mode === "SYNONYM" ? "SYNONYM" : "ANTONYM";
    const relations = await prisma.lexicalRelation.findMany({
      where: {
        relationType,
        OR: [
          { sourceWord: { normalizedText: { contains: q } } },
          { targetWord: { normalizedText: { contains: q } } },
        ],
        ...(params.source ? { source: { slug: params.source } } : {}),
      },
      include: {
        sourceWord: {
          include: {
            senses: {
              take: 1,
              include: { partOfSpeech: true, source: true },
            },
          },
        },
        targetWord: {
          include: {
            senses: {
              take: 1,
              include: { partOfSpeech: true, source: true },
            },
          },
        },
        source: true,
      },
      skip,
      take: pageSize,
    });
    const total = await prisma.lexicalRelation.count({
      where: {
        relationType,
        OR: [
          { sourceWord: { normalizedText: { contains: q } } },
          { targetWord: { normalizedText: { contains: q } } },
        ],
        ...(params.source ? { source: { slug: params.source } } : {}),
      },
    });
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
          word: word.displayText,
          normalizedText: word.normalizedText,
          matchType: mode,
          matchedFrom,
          relationType,
          partOfSpeech: word.senses[0]?.partOfSpeech?.name ?? null,
          shortDefinition: word.senses[0]?.definition ?? null,
          sourceLabel: r.source.name,
          contentOrigin: r.source.contentOrigin,
        };
      }),
    };
  }

  // WORD / ALL / spelling-only
  const normalizedFilter = {
    ...(spellingFilters.normalizedText ?? {}),
    ...(q ? { contains: q } : {}),
  };
  const where = {
    ...(Object.keys(normalizedFilter).length
      ? { normalizedText: normalizedFilter }
      : {}),
    ...(params.partOfSpeech || params.source
      ? {
          senses: {
            some: {
              ...(params.partOfSpeech
                ? { partOfSpeech: { code: params.partOfSpeech } }
                : {}),
              ...(params.source ? { source: { slug: params.source } } : {}),
            },
          },
        }
      : {}),
  };

  const [words, total] = await Promise.all([
    prisma.word.findMany({
      where,
      include: {
        senses: {
          take: 1,
          include: { partOfSpeech: true, source: true },
          orderBy: { sourceOrder: "asc" },
        },
      },
      orderBy: { normalizedText: "asc" },
      skip,
      take: pageSize,
    }),
    prisma.word.count({ where }),
  ]);

  let results: SearchResultItem[] = words.map((w) => ({
    word: w.displayText,
    normalizedText: w.normalizedText,
    matchType: params.startsWith
      ? "PREFIX"
      : params.endsWith
        ? "SUFFIX"
        : params.contains
          ? "CONTAINS"
          : "WORD",
    partOfSpeech: w.senses[0]?.partOfSpeech?.name ?? null,
    shortDefinition: w.senses[0]?.definition ?? null,
    sourceLabel: w.senses[0]?.source.name ?? null,
    contentOrigin: w.senses[0]?.source.contentOrigin ?? null,
  }));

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
