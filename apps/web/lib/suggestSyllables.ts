/**
 * Unverified orthographic syllable estimate for human review only.
 *
 * This is NOT imported provenance data. It must never be written as a
 * SYLLABLE_COUNT WordAttribute without a real Source + ImportBatch.
 *
 * Method: English vowel-group heuristic with common silent-e / -ed / -es
 * adjustments. Multi-word strings are summed per whitespace-separated token.
 * Accuracy is imperfect — use the audio control to verify.
 */

const VOWEL_GROUP = /[aeiouy]+/g;

function estimateToken(raw: string): number {
  let word = raw.toLowerCase().replace(/[^a-z']/g, "");
  if (!word) return 0;

  // Strip possessive / contractions markers for counting
  word = word.replace(/'/g, "");
  if (!word) return 0;
  if (word.length <= 2) return 1;

  // Common endings that often don't add a syllable
  word = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "");
  word = word.replace(/^y/, "");

  const groups = word.match(VOWEL_GROUP);
  const count = groups ? groups.length : 0;
  return Math.max(1, count);
}

export function suggestSyllableCount(text: string): number | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const tokens = trimmed.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return null;
  const total = tokens.reduce((sum, token) => sum + estimateToken(token), 0);
  return total > 0 ? total : null;
}

/**
 * Count vowel groups on already-expanded spoken words (e.g. "sixteen ounces").
 * Skips silent-e / -ed / -es stripping, which is tuned for orthography and
 * undercounts many spoken forms.
 */
export function suggestSpokenSyllableCount(text: string): number | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  let total = 0;
  for (const raw of trimmed.split(/\s+/).filter(Boolean)) {
    let word = raw.toLowerCase().replace(/[^a-z]/g, "");
    if (!word) continue;
    if (word.length <= 2) {
      total += 1;
      continue;
    }
    // Keep final -e when it is part of a pronounced syllable nucleus pattern
    // like "ounce" (ou-e) by only dropping a lone trailing e after a consonant
    // when there is already another vowel group.
    const groups = word.match(VOWEL_GROUP);
    let count = groups ? groups.length : 0;
    if (count === 0) count = 1;
    total += count;
  }
  return total > 0 ? total : null;
}

export const SUGGESTION_METHOD =
  "orthographic vowel-group estimate (unverified — not a pronunciation source)";

/** Letters, spaces, apostrophes, hyphens only (no digits / .com / 1930s / etc.). */
export function isLettersOnlyOrthography(text: string): boolean {
  return /^[a-z]+(?:[ '\-][a-z]+)*$/i.test(text.trim());
}
