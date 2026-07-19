import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { Pagination } from "@/components/Pagination";
import { browseWords } from "@/lib/browse";

export const dynamic = "force-dynamic";

const LETTERS = "abcdefghijklmnopqrstuvwxyz".split("");

export default async function BrowsePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const get = (k: string) => {
    const v = raw[k];
    return Array.isArray(v) ? v[0] : v;
  };
  const letter = get("letter");
  const partOfSpeech = get("partOfSpeech");
  const source = get("source");
  const hasAssociations = get("hasAssociations");
  const syllablesRaw = get("syllables");
  const syllablesMinRaw = get("syllablesMin");
  const syllablesMaxRaw = get("syllablesMax");
  const page = Number(get("page") ?? "1");

  const data = await browseWords({
    letter,
    partOfSpeech,
    source,
    hasAssociations:
      hasAssociations === "yes" || hasAssociations === "no"
        ? hasAssociations
        : undefined,
    syllables: syllablesRaw ? Number(syllablesRaw) : undefined,
    syllablesMin: syllablesMinRaw ? Number(syllablesMinRaw) : undefined,
    syllablesMax: syllablesMaxRaw ? Number(syllablesMaxRaw) : undefined,
    page,
  });

  return (
    <>
      <SiteHeader current="browse" />
      <main className="site-main stack">
        <h1>Browse</h1>
        <p className="lede">
          Browse imported words by letter (prefix match — same as searching{" "}
          <code>a*</code> on the homepage), part of speech, source, or whether
          association data is present. Plain homepage search without{" "}
          <code>*</code> matches a substring instead.
        </p>

        <nav className="letter-nav" aria-label="Browse by letter">
          {LETTERS.map((l) => (
            <Link
              key={l}
              href={`/browse?letter=${l}`}
              aria-current={letter === l ? "page" : undefined}
            >
              {l.toUpperCase()}
            </Link>
          ))}
        </nav>

        <form className="panel form-grid two" method="get" action="/browse">
          <label>
            Letter
            <input name="letter" defaultValue={letter ?? ""} maxLength={1} />
          </label>
          <label>
            Part of speech code
            <input name="partOfSpeech" defaultValue={partOfSpeech ?? ""} />
          </label>
          <label>
            Source slug
            <input name="source" defaultValue={source ?? ""} placeholder="another-open-dictionary" />
          </label>
          <label>
            Associations
            <select name="hasAssociations" defaultValue={hasAssociations ?? ""}>
              <option value="">Any</option>
              <option value="yes">With associations</option>
              <option value="no">Without associations</option>
            </select>
          </label>
          <label>
            Exact syllables
            <input
              name="syllables"
              type="number"
              min={1}
              defaultValue={syllablesRaw ?? ""}
            />
          </label>
          <label>
            Min syllables
            <input
              name="syllablesMin"
              type="number"
              min={1}
              defaultValue={syllablesMinRaw ?? ""}
            />
          </label>
          <label>
            Max syllables
            <input
              name="syllablesMax"
              type="number"
              min={1}
              defaultValue={syllablesMaxRaw ?? ""}
            />
          </label>
          <div className="actions">
            <button type="submit">Apply</button>
            <a className="button secondary" href="/browse">
              Clear
            </a>
          </div>
        </form>

        <p>
          <strong>{data.total}</strong> word{data.total === 1 ? "" : "s"}
        </p>

        <ul className="result-list">
          {data.results.map((r) => (
            <li key={r.normalizedText}>
              <Link href={`/words/${encodeURIComponent(r.normalizedText)}`}>
                <strong>{r.word}</strong>
              </Link>
              <div className="result-meta">
                {r.partOfSpeech ? `${r.partOfSpeech}. ` : ""}
                {r.shortDefinition ?? "No definition imported"}
                {" · "}
                associations: {r.associationCount}
                {r.syllableCount != null
                  ? ` · ${r.syllableCount} syl`
                  : ""}
              </div>
            </li>
          ))}
        </ul>

        <Pagination
          page={data.page}
          pageSize={data.pageSize}
          total={data.total}
          basePath="/browse"
          query={{
            letter,
            partOfSpeech,
            source,
            hasAssociations,
            syllables: syllablesRaw,
            syllablesMin: syllablesMinRaw,
            syllablesMax: syllablesMaxRaw,
          }}
        />
      </main>
    </>
  );
}
