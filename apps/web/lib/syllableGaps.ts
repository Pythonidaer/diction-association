import { prisma } from "@diction/database";
import {
  isLettersOnlyOrthography,
  suggestSyllableCount,
} from "./suggestSyllables";
import {
  loadDecisions,
  type SyllableReviewDecision,
} from "./syllableReviewStore";

export type GapBucket = "dictionary" | "association_only" | "all";
export type ReviewFilter = "pending" | "approved" | "rejected" | "all";
export type SuggestionFilter = "any" | "has_estimate" | "no_estimate";
export type CoverageFilter = "missing_cmudict" | "has_cmudict" | "all_words";
/** letters_only: a–z, spaces, apostrophes, hyphens — excludes digits and other punctuation */
export type OrthographyFilter = "any" | "letters_only";

export { isLettersOnlyOrthography };

export interface SyllableGapRow {
  normalizedText: string;
  displayText: string;
  isMultiword: boolean;
  bucket: "dictionary" | "association_only";
  suggestedSyllables: number | null;
  hasCmudictSyllables: boolean;
  decision: SyllableReviewDecision | null;
}

export interface SyllableGapParams {
  bucket?: GapBucket;
  q?: string;
  page?: number;
  pageSize?: number;
  review?: ReviewFilter;
  suggestion?: SuggestionFilter;
  coverage?: CoverageFilter;
  orthography?: OrthographyFilter;
}

export async function listSyllableGaps(params: SyllableGapParams = {}) {
  const page = params.page && params.page > 0 ? params.page : 1;
  const pageSize =
    params.pageSize && params.pageSize > 0 && params.pageSize <= 100
      ? params.pageSize
      : 50;
  const skip = (page - 1) * pageSize;
  const bucket = params.bucket ?? "all";
  const review = params.review ?? "pending";
  const suggestion = params.suggestion ?? "any";
  const coverage = params.coverage ?? "missing_cmudict";
  const orthography = params.orthography ?? "letters_only";
  const q = params.q?.trim().toLowerCase() || undefined;

  const store = loadDecisions();
  const approvedKeys = Object.values(store.decisions)
    .filter((d) => d.status === "approved")
    .map((d) => d.normalizedText);
  const rejectedKeys = Object.values(store.decisions)
    .filter((d) => d.status === "rejected")
    .map((d) => d.normalizedText);
  const decidedKeys = [...new Set([...approvedKeys, ...rejectedKeys])];

  const spelling = q
    ? {
        OR: [
          { normalizedText: { contains: q } },
          { displayText: { contains: q, mode: "insensitive" as const } },
        ],
      }
    : {};

  const coverageFilter =
    coverage === "missing_cmudict"
      ? { attributes: { none: { attributeType: "SYLLABLE_COUNT" as const } } }
      : coverage === "has_cmudict"
        ? { attributes: { some: { attributeType: "SYLLABLE_COUNT" as const } } }
        : {};

  const senseFilter =
    bucket === "dictionary"
      ? { senses: { some: {} } }
      : bucket === "association_only"
        ? { senses: { none: {} } }
        : {};

  let reviewFilter: { normalizedText?: { in: string[] } | { notIn: string[] } } =
    {};
  if (review === "approved") {
    if (approvedKeys.length === 0) {
      return emptyResult(
        page,
        pageSize,
        bucket,
        store,
        coverage,
        review,
        suggestion,
        orthography,
      );
    }
    reviewFilter = { normalizedText: { in: approvedKeys } };
  } else if (review === "rejected") {
    if (rejectedKeys.length === 0) {
      return emptyResult(
        page,
        pageSize,
        bucket,
        store,
        coverage,
        review,
        suggestion,
        orthography,
      );
    }
    reviewFilter = { normalizedText: { in: rejectedKeys } };
  } else if (review === "pending") {
    if (decidedKeys.length > 0) {
      reviewFilter = { normalizedText: { notIn: decidedKeys } };
    }
  }

  const where = {
    AND: [
      coverageFilter,
      senseFilter,
      reviewFilter,
      ...(Object.keys(spelling).length ? [spelling] : []),
    ].filter((clause) => Object.keys(clause).length > 0),
  };

  // Orthography / suggestion filters are applied in memory (gap set is small).
  if (suggestion !== "any" || orthography === "letters_only") {
    return listWithInMemoryFilters({
      where,
      suggestion,
      orthography,
      review,
      page,
      pageSize,
      skip,
      bucket,
      store,
      coverage,
    });
  }

  const [words, total, dictionaryTotal, associationTotal] = await Promise.all([
    prisma.word.findMany({
      where,
      include: {
        _count: { select: { senses: true } },
        attributes: {
          where: { attributeType: "SYLLABLE_COUNT" },
          take: 1,
        },
      },
      orderBy: { normalizedText: "asc" },
      skip,
      take: pageSize,
    }),
    prisma.word.count({ where }),
    countByBucket("dictionary", coverage),
    countByBucket("association_only", coverage),
  ]);

  return {
    total,
    page,
    pageSize,
    bucket,
    review,
    suggestion,
    coverage,
    orthography,
    dictionaryTotal,
    associationTotal,
    decisionStats: {
      approved: approvedKeys.length,
      rejected: rejectedKeys.length,
      decided: decidedKeys.length,
    },
    decisionsPath: "data/review/syllable-decisions.json",
    results: words.map((w) => mapRow(w, store)),
  };
}

async function countByBucket(
  bucket: "dictionary" | "association_only",
  coverage: CoverageFilter,
) {
  const coverageFilter =
    coverage === "missing_cmudict"
      ? { attributes: { none: { attributeType: "SYLLABLE_COUNT" as const } } }
      : coverage === "has_cmudict"
        ? { attributes: { some: { attributeType: "SYLLABLE_COUNT" as const } } }
        : {};
  return prisma.word.count({
    where: {
      AND: [
        coverageFilter,
        bucket === "dictionary"
          ? { senses: { some: {} } }
          : { senses: { none: {} } },
      ].filter((c) => Object.keys(c).length > 0),
    },
  });
}

async function listWithInMemoryFilters(args: {
  where: object;
  suggestion: SuggestionFilter;
  orthography: OrthographyFilter;
  review: ReviewFilter;
  page: number;
  pageSize: number;
  skip: number;
  bucket: GapBucket;
  store: ReturnType<typeof loadDecisions>;
  coverage: CoverageFilter;
}) {
  const words = await prisma.word.findMany({
    where: args.where,
    include: {
      _count: { select: { senses: true } },
      attributes: {
        where: { attributeType: "SYLLABLE_COUNT" },
        take: 1,
      },
    },
    orderBy: { normalizedText: "asc" },
  });

  const mapped = words.map((w) => mapRow(w, args.store));
  const filtered = mapped.filter((row) => {
    if (
      args.orthography === "letters_only" &&
      !isLettersOnlyOrthography(row.normalizedText)
    ) {
      return false;
    }
    if (args.suggestion === "has_estimate") {
      return row.suggestedSyllables != null;
    }
    if (args.suggestion === "no_estimate") {
      return row.suggestedSyllables == null;
    }
    return true;
  });

  const [dictionaryTotal, associationTotal] = await Promise.all([
    countByBucket("dictionary", args.coverage),
    countByBucket("association_only", args.coverage),
  ]);

  const approvedKeys = Object.values(args.store.decisions).filter(
    (d) => d.status === "approved",
  );
  const rejectedKeys = Object.values(args.store.decisions).filter(
    (d) => d.status === "rejected",
  );

  return {
    total: filtered.length,
    page: args.page,
    pageSize: args.pageSize,
    bucket: args.bucket,
    review: args.review,
    suggestion: args.suggestion,
    coverage: args.coverage,
    orthography: args.orthography,
    dictionaryTotal,
    associationTotal,
    decisionStats: {
      approved: approvedKeys.length,
      rejected: rejectedKeys.length,
      decided: approvedKeys.length + rejectedKeys.length,
    },
    decisionsPath: "data/review/syllable-decisions.json",
    results: filtered.slice(args.skip, args.skip + args.pageSize),
  };
}

function mapRow(
  w: {
    normalizedText: string;
    displayText: string;
    isMultiword: boolean;
    _count: { senses: number };
    attributes: unknown[];
  },
  store: ReturnType<typeof loadDecisions>,
): SyllableGapRow {
  const rowBucket =
    w._count.senses > 0
      ? ("dictionary" as const)
      : ("association_only" as const);
  return {
    normalizedText: w.normalizedText,
    displayText: w.displayText,
    isMultiword: w.isMultiword,
    bucket: rowBucket,
    suggestedSyllables: suggestSyllableCount(w.displayText),
    hasCmudictSyllables: w.attributes.length > 0,
    decision: store.decisions[w.normalizedText] ?? null,
  };
}

function emptyResult(
  page: number,
  pageSize: number,
  bucket: GapBucket,
  store: ReturnType<typeof loadDecisions>,
  coverage: CoverageFilter,
  review: ReviewFilter,
  suggestion: SuggestionFilter,
  orthography: OrthographyFilter,
) {
  const approved = Object.values(store.decisions).filter(
    (d) => d.status === "approved",
  ).length;
  const rejected = Object.values(store.decisions).filter(
    (d) => d.status === "rejected",
  ).length;
  return {
    total: 0,
    page,
    pageSize,
    bucket,
    review,
    suggestion,
    coverage,
    orthography,
    dictionaryTotal: 0,
    associationTotal: 0,
    decisionStats: {
      approved,
      rejected,
      decided: approved + rejected,
    },
    decisionsPath: "data/review/syllable-decisions.json",
    results: [] as SyllableGapRow[],
  };
}
