import { suggestSpokenSyllableCount } from "./suggestSyllables";

const ONES = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
];

const TENS = [
  "",
  "",
  "twenty",
  "thirty",
  "forty",
  "fifty",
  "sixty",
  "seventy",
  "eighty",
  "ninety",
];

const ORDINALS: Record<string, string> = {
  "1st": "first",
  "2nd": "second",
  "3rd": "third",
  "4th": "fourth",
  "5th": "fifth",
  "6th": "sixth",
  "7th": "seventh",
  "8th": "eighth",
  "9th": "ninth",
  "10th": "tenth",
  "11th": "eleventh",
  "12th": "twelfth",
  "13th": "thirteenth",
  "20th": "twentieth",
  "21st": "twenty first",
  "30th": "thirtieth",
};

function under1000(n: number): string {
  if (n < 20) return ONES[n] ?? String(n);
  if (n < 100) {
    const t = Math.floor(n / 10);
    const o = n % 10;
    return o ? `${TENS[t]}-${ONES[o]}` : TENS[t]!;
  }
  const h = Math.floor(n / 100);
  const rest = n % 100;
  return rest ? `${ONES[h]} hundred ${under1000(rest)}` : `${ONES[h]} hundred`;
}

/** Expand non-negative integers up to 999_999 for speech. */
export function numberToWords(n: number): string {
  if (!Number.isFinite(n) || n < 0) return String(n);
  if (n < 1000) return under1000(n);
  if (n < 1_000_000) {
    const thousands = Math.floor(n / 1000);
    const rest = n % 1000;
    return rest
      ? `${under1000(thousands)} thousand ${under1000(rest)}`
      : `${under1000(thousands)} thousand`;
  }
  return String(n);
}

/**
 * Digits spoken individually (e.g. 007 → "zero zero seven").
 * Used when a token is all digits with a leading zero, or length suggests a code.
 */
function digitSpellout(digits: string): string {
  return digits
    .split("")
    .map((d) => ONES[Number(d)] ?? d)
    .join(" ");
}

/** Prefer conventional spoken readings for a few well-known tokens. */
const SPOKEN_ALIASES: Record<string, string> = {
  "007": "double oh seven",
};

function expandToken(token: string): string {
  const raw = token.trim();
  if (!raw) return "";

  const alias = SPOKEN_ALIASES[raw.toLowerCase()] ?? SPOKEN_ALIASES[raw];
  if (alias) return alias;

  // Leading-dot TLDs / extensions: .com → dot com
  if (/^\.[a-z]+$/i.test(raw)) {
    return `dot ${raw.slice(1)}`;
  }

  // Ordinals: 12th → twelfth
  const lower = raw.toLowerCase();
  if (ORDINALS[lower]) return ORDINALS[lower]!;
  const ordMatch = lower.match(/^(\d+)(st|nd|rd|th)$/);
  if (ordMatch) {
    const n = Number(ordMatch[1]);
    if (Number.isFinite(n)) {
      // Fallback: "twelve th" style is wrong; use number words + "th"
      return `${numberToWords(n)} ${ordMatch[2]}`;
    }
  }

  // Decade: 1920s → nineteen twenties (approx) or nineteen twenty s
  const decade = raw.match(/^(\d{2,4})s$/i);
  if (decade) {
    const n = Number(decade[1]);
    if (n >= 1000 && n % 100 === 20) {
      const century = Math.floor(n / 100);
      return `${numberToWords(century)} twenties`;
    }
    if (Number.isFinite(n)) return `${numberToWords(n)} s`;
  }

  // Pure digits
  if (/^\d+$/.test(raw)) {
    // Leading zero / short codes → digit spellout (007)
    if (raw.startsWith("0") || raw.length === 1) {
      return digitSpellout(raw);
    }
    // Year-like 4-digit: 1920 → nineteen twenty
    if (raw.length === 4) {
      const n = Number(raw);
      const hi = Math.floor(n / 100);
      const lo = n % 100;
      if (lo < 10) return `${numberToWords(hi)} oh ${numberToWords(lo)}`;
      return `${numberToWords(hi)} ${numberToWords(lo)}`;
    }
    return numberToWords(Number(raw));
  }

  // Mixed like 20-20
  if (/^\d+-\d+$/.test(raw)) {
    return raw
      .split("-")
      .map((part) => expandToken(part))
      .join(" ");
  }

  return raw;
}

/**
 * Expand orthography into an English phrase closer to what TTS should say.
 * Deterministic review helper — not a pronunciation lexicon.
 */
export function toSpokenForm(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return "";
  return trimmed
    .split(/\s+/)
    .map(expandToken)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

export function spokenSyllableEstimate(text: string): {
  spokenForm: string;
  syllables: number | null;
} {
  const spokenForm = toSpokenForm(text);
  return {
    spokenForm,
    syllables: suggestSpokenSyllableCount(spokenForm),
  };
}
