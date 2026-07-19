import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

export type ReviewStatus = "approved" | "rejected";

export interface SyllableReviewDecision {
  normalizedText: string;
  displayText: string;
  bucket: "dictionary" | "association_only";
  status: ReviewStatus;
  /** Human-assigned or confirmed syllable count (required on approve). */
  syllables: number | null;
  notes: string;
  suggestedSyllables: number | null;
  updatedAt: string;
}

export interface SyllableReviewStore {
  version: 1;
  updatedAt: string;
  decisions: Record<string, SyllableReviewDecision>;
}

function reviewDir(): string {
  const cwd = process.cwd();
  // `next dev` usually runs with cwd = apps/web; some scripts use repo root.
  if (existsSync(path.join(cwd, "apps", "web"))) {
    return path.join(cwd, "data", "review");
  }
  return path.join(cwd, "..", "..", "data", "review");
}

export function decisionsPath(): string {
  return path.join(reviewDir(), "syllable-decisions.json");
}

export function loadDecisions(): SyllableReviewStore {
  const file = decisionsPath();
  if (!existsSync(file)) {
    return { version: 1, updatedAt: new Date().toISOString(), decisions: {} };
  }
  try {
    const parsed = JSON.parse(readFileSync(file, "utf8")) as SyllableReviewStore;
    if (!parsed.decisions || typeof parsed.decisions !== "object") {
      return { version: 1, updatedAt: new Date().toISOString(), decisions: {} };
    }
    return {
      version: 1,
      updatedAt: parsed.updatedAt ?? new Date().toISOString(),
      decisions: parsed.decisions,
    };
  } catch {
    return { version: 1, updatedAt: new Date().toISOString(), decisions: {} };
  }
}

export function saveDecision(
  decision: SyllableReviewDecision,
): SyllableReviewStore {
  const dir = reviewDir();
  mkdirSync(dir, { recursive: true });
  const store = loadDecisions();
  store.decisions[decision.normalizedText] = decision;
  store.updatedAt = new Date().toISOString();
  writeFileSync(decisionsPath(), JSON.stringify(store, null, 2), "utf8");
  // Append-only audit trail for easy diffing / agent handoff
  const line = JSON.stringify({ ...decision, savedAt: store.updatedAt });
  writeFileSync(
    path.join(dir, "syllable-decisions.jsonl"),
    `${line}\n`,
    { encoding: "utf8", flag: "a" },
  );
  return store;
}

export function clearDecision(normalizedText: string): SyllableReviewStore {
  const dir = reviewDir();
  mkdirSync(dir, { recursive: true });
  const store = loadDecisions();
  delete store.decisions[normalizedText];
  store.updatedAt = new Date().toISOString();
  writeFileSync(decisionsPath(), JSON.stringify(store, null, 2), "utf8");
  const line = JSON.stringify({
    normalizedText,
    status: "cleared",
    savedAt: store.updatedAt,
  });
  writeFileSync(
    path.join(dir, "syllable-decisions.jsonl"),
    `${line}\n`,
    { encoding: "utf8", flag: "a" },
  );
  return store;
}

export function decisionStats(store: SyllableReviewStore) {
  let approved = 0;
  let rejected = 0;
  for (const d of Object.values(store.decisions)) {
    if (d.status === "approved") approved += 1;
    else if (d.status === "rejected") rejected += 1;
  }
  return { approved, rejected, decided: approved + rejected };
}
