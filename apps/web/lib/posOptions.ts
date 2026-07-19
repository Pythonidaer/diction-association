/** Codes that appear on imported senses (aux/mod/part exist in the
 *  normalizer but have zero rows in another-open-dictionary). */
export const POS_OPTIONS = [
  { value: "", label: "Any part of speech" },
  { value: "n", label: "noun (n)" },
  { value: "v", label: "verb (v)" },
  { value: "adj", label: "adjective (adj)" },
  { value: "adv", label: "adverb (adv)" },
  { value: "pron", label: "pronoun (pron)" },
  { value: "prep", label: "preposition (prep)" },
  { value: "conj", label: "conjunction (conj)" },
  { value: "interj", label: "interjection (interj)" },
  { value: "det", label: "determiner (det)" },
  { value: "art", label: "article (art)" },
  { value: "num", label: "numeral (num)" },
  { value: "other", label: "other" },
] as const;
