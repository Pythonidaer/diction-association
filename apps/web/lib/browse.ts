import { prisma } from "@diction/database";
import { syllableAttributeFilter } from "./search";

export interface BrowseParams {
  letter?: string;
  partOfSpeech?: string;
  syllables?: number;
  syllablesMin?: number;
  syllablesMax?: number;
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
  const syllable = syllableAttributeFilter(params);
  if (syllable) {
    where.attributes = { some: syllable };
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
        attributes: {
          where: { attributeType: "SYLLABLE_COUNT" },
          take: 4,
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
      syllableCount:
        w.attributes.find((a) => a.numericValue != null)?.numericValue ?? null,
    })),
  };
}
