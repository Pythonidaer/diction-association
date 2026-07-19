import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { SearchForm } from "@/components/SearchForm";
import { Pagination } from "@/components/Pagination";
import { parseSearchParams, searchWords } from "@/lib/search";

export const dynamic = "force-dynamic";

function activeFilters(
  params: ReturnType<typeof parseSearchParams>,
): string[] {
  const items: string[] = [];
  if (params.q) items.push(`q=${params.q}`);
  if (params.mode && params.mode !== "WORD") items.push(`mode=${params.mode}`);
  if (params.partOfSpeech) items.push(`POS=${params.partOfSpeech}`);
  if (params.source) items.push(`source=${params.source}`);
  if (params.syllables != null && params.syllables > 0) {
    items.push(`syllables=${params.syllables}`);
  }
  if (params.syllablesMin != null) items.push(`min=${params.syllablesMin}`);
  if (params.syllablesMax != null) items.push(`max=${params.syllablesMax}`);
  if (params.startsWith) items.push(`startsWith=${params.startsWith}`);
  if (params.endsWith) items.push(`endsWith=${params.endsWith}`);
  if (params.contains) items.push(`contains=${params.contains}`);
  if (params.lemma) items.push(`lemma=${params.lemma}`);
  return items;
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const params = parseSearchParams(raw);
  const data = await searchWords(params);
  const filters = activeFilters(params);

  const defaults = {
    q: params.q ?? "",
    mode: params.mode ?? "WORD",
    partOfSpeech: params.partOfSpeech ?? "",
    source: params.source ?? "",
    syllables:
      params.syllables != null && params.syllables > 0
        ? String(params.syllables)
        : "",
    syllablesMin:
      params.syllablesMin != null ? String(params.syllablesMin) : "",
    syllablesMax:
      params.syllablesMax != null ? String(params.syllablesMax) : "",
    startsWith: params.startsWith ?? "",
    endsWith: params.endsWith ?? "",
    contains: params.contains ?? "",
    lemma: params.lemma ?? "",
  };

  return (
    <>
      <SiteHeader current="search" />
      <main className="site-main stack">
        <h1>Search results</h1>
        <SearchForm defaults={defaults} />

        {filters.length ? (
          <p className="muted">
            Active filters: {filters.join(" · ")}{" "}
            <Link href="/search">Clear</Link>
          </p>
        ) : null}

        <p>
          <strong>{data.total}</strong> result{data.total === 1 ? "" : "s"}
        </p>

        {data.results.length === 0 ? (
          <div className="panel">
            <p>No results matched these filters.</p>
            <p className="muted">
              Missing fields in the source remain unavailable — this app does
              not invent synonyms, antonyms, lemmas, syllables, or associations.
            </p>
          </div>
        ) : (
          <ul className="result-list">
            {data.results.map((r, i) => (
              <li key={`${r.normalizedText}-${r.matchType}-${i}`}>
                <div className="actions">
                  <Link href={`/words/${encodeURIComponent(r.normalizedText)}`}>
                    <strong>{r.word}</strong>
                  </Link>
                  <span
                    className={`badge ${
                      r.matchType === "ASSOCIATION" ? "assoc" : "lex"
                    }`}
                  >
                    {r.matchType}
                  </span>
                  {r.syllableCount != null ? (
                    <span className="badge lex">{r.syllableCount} syl</span>
                  ) : null}
                  {r.contentOrigin === "AI_GENERATED" ? (
                    <span className="badge ai">AI-generated source</span>
                  ) : null}
                </div>
                <div className="result-meta">
                  {r.partOfSpeech ? <span>{r.partOfSpeech}. </span> : null}
                  {r.shortDefinition ? <span>{r.shortDefinition}</span> : null}
                </div>
                <div className="result-meta">
                  Match reason: {r.matchType}
                  {r.matchedFrom ? ` (from “${r.matchedFrom}”)` : ""}
                  {r.associationWeight != null
                    ? ` · weight ${r.associationWeight}`
                    : ""}
                  {r.sourceLabel ? ` · source: ${r.sourceLabel}` : ""}
                </div>
              </li>
            ))}
          </ul>
        )}

        <Pagination
          page={data.page}
          pageSize={data.pageSize}
          total={data.total}
          basePath="/search"
          query={{
            q: params.q,
            mode: params.mode,
            partOfSpeech: params.partOfSpeech,
            source: params.source,
            syllables:
              params.syllables != null && params.syllables > 0
                ? String(params.syllables)
                : undefined,
            syllablesMin:
              params.syllablesMin != null
                ? String(params.syllablesMin)
                : undefined,
            syllablesMax:
              params.syllablesMax != null
                ? String(params.syllablesMax)
                : undefined,
            startsWith: params.startsWith,
            endsWith: params.endsWith,
            contains: params.contains,
            lemma: params.lemma,
          }}
        />
      </main>
    </>
  );
}
