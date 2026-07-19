import { prisma } from "@diction/database";
import {
  alternateSyllableCounts,
  hasAlternatePronunciations,
  selectPrimarySyllable,
} from "./syllables";

export async function getWordDetail(raw: string) {
  const normalized = decodeURIComponent(raw).trim().toLowerCase();
  const word = await prisma.word.findUnique({
    where: { normalizedText: normalized },
    include: {
      senses: {
        include: {
          partOfSpeech: true,
          source: true,
          importBatch: true,
        },
        orderBy: [{ originalPartOfSpeech: "asc" }, { sourceOrder: "asc" }],
      },
      attributes: {
        include: { source: true, importBatch: true },
      },
      lexicalRelationsFrom: {
        include: {
          targetWord: true,
          source: true,
        },
      },
      lexicalRelationsTo: {
        include: {
          sourceWord: true,
          source: true,
        },
      },
      associationRelationsFrom: {
        include: {
          targetWord: true,
          source: true,
        },
        orderBy: [{ weight: "desc" }, { rank: "asc" }],
        take: 100,
      },
      associationRelationsTo: {
        include: {
          sourceWord: true,
          source: true,
        },
        orderBy: [{ weight: "desc" }, { rank: "asc" }],
        take: 50,
      },
    },
  });

  if (!word) {
    return null;
  }

  const pronunciation = word.attributes.find(
    (a) => a.attributeType === "PRONUNCIATION",
  );
  const etymology = word.attributes.find((a) => a.attributeType === "ETYMOLOGY");
  const syllableAttrs = word.attributes.filter(
    (a) => a.attributeType === "SYLLABLE_COUNT",
  );
  const primarySyllable = selectPrimarySyllable(syllableAttrs);
  const alternateCounts = alternateSyllableCounts(syllableAttrs, primarySyllable);
  const lemmas = word.attributes.filter((a) => a.attributeType === "LEMMA");

  const synonyms = word.lexicalRelationsFrom
    .filter((r) => r.relationType === "SYNONYM")
    .map((r) => ({
      word: r.targetWord.displayText,
      source: {
        name: r.source.name,
        contentOrigin: r.source.contentOrigin,
        licenseName: r.source.licenseName,
      },
    }));

  const antonyms = word.lexicalRelationsFrom
    .filter((r) => r.relationType === "ANTONYM")
    .map((r) => ({
      word: r.targetWord.displayText,
      source: {
        name: r.source.name,
        contentOrigin: r.source.contentOrigin,
        licenseName: r.source.licenseName,
      },
    }));

  const associations = word.associationRelationsFrom.map((a) => ({
    word: a.targetWord?.displayText ?? a.unresolvedTargetText ?? a.targetKey,
    unresolved: !a.targetWordId,
    relationType: a.relationType,
    direction: a.direction,
    weight: a.weight,
    responseCount: a.responseCount,
    rank: a.rank,
    source: {
      name: a.source.name,
      contentOrigin: a.source.contentOrigin,
      licenseName: a.source.licenseName,
      slug: a.source.slug,
    },
  }));

  const associationStatus =
    associations.length > 0
      ? "AVAILABLE"
      : (await prisma.associationRelation.count()) > 0
        ? "NONE_IN_SOURCE"
        : "SOURCE_NOT_IMPORTED";

  const syllableVariants = [...syllableAttrs]
    .sort((a, b) =>
      (a.sourceRecordId ?? "").localeCompare(b.sourceRecordId ?? ""),
    )
    .map((a) => ({
      sourceRecordId: a.sourceRecordId,
      numericValue: a.numericValue,
      sourceName: a.source.name,
      sourceSlug: a.source.slug,
      contentOrigin: a.source.contentOrigin,
      licenseName: a.source.licenseName,
      importBatchId: a.importBatchId,
    }));

  return {
    word: {
      id: word.id,
      displayText: word.displayText,
      normalizedText: word.normalizedText,
      isMultiword: word.isMultiword,
    },
    senses: word.senses.map((s) => ({
      id: s.id,
      partOfSpeech: s.partOfSpeech?.name ?? null,
      originalPartOfSpeech: s.originalPartOfSpeech,
      definition: s.definition,
      example: s.example,
      sourceRecordId: s.sourceRecordId,
      sourceSenseId: s.sourceSenseId,
      source: {
        name: s.source.name,
        slug: s.source.slug,
        contentOrigin: s.source.contentOrigin,
        licenseName: s.source.licenseName,
        attributionText: s.source.attributionText,
      },
      importBatchId: s.importBatchId,
    })),
    attributes: {
      pronunciation: pronunciation?.textValue ?? null,
      etymology: etymology?.textValue ?? null,
      syllableCount: primarySyllable?.numericValue ?? null,
      syllableSource: primarySyllable
        ? {
            name: primarySyllable.source?.name ?? "CMU Pronouncing Dictionary",
            slug: primarySyllable.source?.slug ?? "cmudict",
            sourceRecordId: primarySyllable.sourceRecordId,
          }
        : null,
      hasAlternatePronunciations: hasAlternatePronunciations(syllableAttrs),
      alternateSyllableCounts: alternateCounts,
      syllableVariants,
      lemmas: lemmas.map((l) => l.textValue).filter(Boolean),
    },
    synonyms,
    antonyms,
    associations,
    associationStatus,
    provenance: [
      ...word.senses.map((s) => ({
        kind: "sense" as const,
        sourceName: s.source.name,
        contentOrigin: s.source.contentOrigin,
        licenseName: s.source.licenseName,
        importBatchId: s.importBatchId,
        sourceRecordId: s.sourceRecordId,
      })),
      ...syllableVariants.map((a) => ({
        kind: "syllable" as const,
        sourceName: a.sourceName,
        contentOrigin: a.contentOrigin,
        licenseName: a.licenseName,
        importBatchId: a.importBatchId,
        sourceRecordId: a.sourceRecordId,
      })),
      ...associations.slice(0, 1).map((a) => ({
        kind: "association" as const,
        sourceName: a.source.name,
        contentOrigin: a.source.contentOrigin,
        licenseName: a.source.licenseName,
        importBatchId: null as string | null,
        sourceRecordId: null as string | null,
      })),
    ],
  };
}
