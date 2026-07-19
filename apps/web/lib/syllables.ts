/**
 * Deterministic selection of CMUdict-derived syllable attributes for display.
 *
 * Preference order:
 * 1. sourceRecordId without a trailing `(n)` variant suffix (primary entry)
 * 2. lowest numbered `(n)` variant
 * 3. lexicographic sourceRecordId as a final tie-break
 */

export interface SyllableAttributeLike {
  attributeType: string;
  numericValue: number | null;
  sourceRecordId: string | null;
  source?: { slug?: string | null; name?: string | null } | null;
}

const VARIANT_SUFFIX = /\((\d+)\)$/;

export function variantNumber(sourceRecordId: string | null | undefined): number | null {
  if (!sourceRecordId) return null;
  const match = sourceRecordId.match(VARIANT_SUFFIX);
  return match ? Number(match[1]) : null;
}

export function isPrimarySourceRecordId(
  sourceRecordId: string | null | undefined,
): boolean {
  return variantNumber(sourceRecordId) == null;
}

export function compareSyllableAttributes(
  a: SyllableAttributeLike,
  b: SyllableAttributeLike,
): number {
  const aPrimary = isPrimarySourceRecordId(a.sourceRecordId);
  const bPrimary = isPrimarySourceRecordId(b.sourceRecordId);
  if (aPrimary !== bPrimary) return aPrimary ? -1 : 1;

  const aNum = variantNumber(a.sourceRecordId);
  const bNum = variantNumber(b.sourceRecordId);
  if (aNum != null && bNum != null && aNum !== bNum) return aNum - bNum;
  if (aNum != null && bNum == null) return 1;
  if (aNum == null && bNum != null) return -1;

  return (a.sourceRecordId ?? "").localeCompare(b.sourceRecordId ?? "");
}

export function selectPrimarySyllable(
  attributes: SyllableAttributeLike[],
): SyllableAttributeLike | null {
  const syllables = attributes.filter(
    (a) =>
      a.attributeType === "SYLLABLE_COUNT" &&
      a.numericValue != null &&
      Number.isFinite(a.numericValue),
  );
  if (syllables.length === 0) return null;
  return [...syllables].sort(compareSyllableAttributes)[0] ?? null;
}

export function alternateSyllableCounts(
  attributes: SyllableAttributeLike[],
  primary: SyllableAttributeLike | null,
): number[] {
  if (!primary || primary.numericValue == null) return [];
  const counts = new Set<number>();
  for (const a of attributes) {
    if (
      a.attributeType === "SYLLABLE_COUNT" &&
      a.numericValue != null &&
      Number.isFinite(a.numericValue) &&
      a.numericValue !== primary.numericValue
    ) {
      counts.add(a.numericValue);
    }
  }
  return [...counts].sort((x, y) => x - y);
}

export function hasAlternatePronunciations(
  attributes: SyllableAttributeLike[],
): boolean {
  const syllables = attributes.filter((a) => a.attributeType === "SYLLABLE_COUNT");
  return syllables.length > 1;
}
