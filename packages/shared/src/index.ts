export const SEARCH_MODES = [
  "WORD",
  "DEFINITION",
  "SYNONYM",
  "ANTONYM",
  "LEMMA",
  "ASSOCIATION",
  "ALL",
] as const;

export type SearchMode = (typeof SEARCH_MODES)[number];

export const SOURCE_TYPES = [
  "DICTIONARY",
  "ASSOCIATION",
  "PRONUNCIATION",
  "FREQUENCY",
  "ETYMOLOGY",
  "KNOWLEDGE_GRAPH",
  "OTHER",
] as const;

export type SourceType = (typeof SOURCE_TYPES)[number];

export const CONTENT_ORIGINS = [
  "HUMAN_CURATED",
  "HUMAN_ELICITED",
  "AI_GENERATED",
  "STATISTICALLY_DERIVED",
  "MIXED",
  "UNKNOWN",
] as const;

export type ContentOrigin = (typeof CONTENT_ORIGINS)[number];

export const LEXICAL_RELATION_TYPES = [
  "SYNONYM",
  "ANTONYM",
  "INFLECTION",
  "DERIVED_FORM",
  "BROADER",
  "NARROWER",
] as const;

export type LexicalRelationType = (typeof LEXICAL_RELATION_TYPES)[number];

export const ASSOCIATION_RELATION_TYPES = [
  "FREE_ASSOCIATION",
  "CUE_RESPONSE",
  "RESPONSE_CUE",
  "TOPICAL",
  "CO_OCCURRENCE",
  "ENTITY_LINK",
  "SEMANTIC_SIMILARITY",
] as const;

export type AssociationRelationType =
  (typeof ASSOCIATION_RELATION_TYPES)[number];

export const ASSOCIATION_DIRECTIONS = [
  "CUE_TO_RESPONSE",
  "RESPONSE_TO_CUE",
  "UNDIRECTED",
] as const;

export type AssociationDirection = (typeof ASSOCIATION_DIRECTIONS)[number];

export const SOURCE_SLUGS = {
  ANOTHER_OPEN_DICTIONARY: "another-open-dictionary",
  SWOW_EN18: "swow-en18",
  CMUDICT: "cmudict",
  HUMAN_SYLLABLE_REVIEW: "human-syllable-review",
} as const;

export interface MatchReason {
  matchType: SearchMode | "PREFIX" | "SUFFIX" | "CONTAINS" | "POS" | "SYLLABLES";
  matchedFrom?: string;
  associationWeight?: number | null;
  relationType?: string;
}
