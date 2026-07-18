import { prisma } from "@diction/database";

export interface BrowseParams {
  letter?: string;
  partOfSpeech?: string;
  syllables?: number;
  source?: string;
  hasAssociations?: "yes" | "no";
  page?: number;
  pageSize?: number;
}

export async function browseWords(params: BrowseParams) {
  const page = params.page && params.page > 0 ? params.page : 1;
  const pageSize =
    params.pageSize && params.pageSize > 0 && params.pageSize <= 100
      ? params.pageSize
      : 40;
  const skip = (page - 1) * pageSize;

  const where: Record<string, unknown> = {};

  if (params.letter) {
    where.normalizedText = {
      startsWith: params.letter.toLowerCase(),
    };
  }
  if (params.partOfSpeech) {
    where.senses = {
      some: { partOfSpeech: { code: params.partOfSpeech } },
    };
  }
  if (params.source) {
    where.senses = {
      ...(typeof where.senses === "object" ? where.senses : {}),
      some: {
        ...((where.senses as { some?: object } | undefined)?.some ?? {}),
        source: { slug: params.source },
      },
    };
  }
  if (params.syllables != null && Number.isFinite(params.syllables)) {
    where.attributes = {
      some: {
        attributeType: "SYLLABLE_COUNT",
        numericValue: params.syllables,
      },
    };
  }
  if (params.hasAssociations === "yes") {
    where.associationRelationsFrom = { some: {} };
  } else if (params.hasAssociations === "no") {
    where.associationRelationsFrom = { none: {} };
  }

  const [words, total] = await Promise.all([
    prisma.word.findMany({
      where,
      include: {
        senses: {
          take: 1,
          include: { partOfSpeech: true, source: true },
          orderBy: { sourceOrder: "asc" },
        },
        _count: { select: { associationRelationsFrom: true } },
      },
      orderBy: { normalizedText: "asc" },
      skip,
      take: pageSize,
    }),
    prisma.word.count({ where }),
  ]);

  return {
    total,
    page,
    pageSize,
    results: words.map((w) => ({
      word: w.displayText,
      normalizedText: w.normalizedText,
      partOfSpeech: w.senses[0]?.partOfSpeech?.name ?? null,
      shortDefinition: w.senses[0]?.definition ?? null,
      sourceLabel: w.senses[0]?.source.name ?? null,
      associationCount: w._count.associationRelationsFrom,
    })),
  };
}
