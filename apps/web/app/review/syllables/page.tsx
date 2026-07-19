import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { Pagination } from "@/components/Pagination";
import { SyllableReviewTable } from "@/components/SyllableReviewTable";
import { isDevToolsEnabled } from "@/lib/devOnly";
import {
  listSyllableGaps,
  type CoverageFilter,
  type GapBucket,
  type OrthographyFilter,
  type ReviewFilter,
  type SuggestionFilter,
} from "@/lib/syllableGaps";
import { SUGGESTION_METHOD } from "@/lib/suggestSyllables";

export const dynamic = "force-dynamic";

export default async function SyllableReviewPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!isDevToolsEnabled()) notFound();

  const raw = await searchParams;
  const get = (k: string) => {
    const v = raw[k];
    return Array.isArray(v) ? v[0] : v;
  };

  const bucketRaw = get("bucket") ?? "all";
  const bucket: GapBucket =
    bucketRaw === "dictionary" || bucketRaw === "association_only"
      ? bucketRaw
      : "all";

  const reviewRaw = get("review") ?? "pending";
  const review: ReviewFilter =
    reviewRaw === "approved" ||
    reviewRaw === "rejected" ||
    reviewRaw === "all"
      ? reviewRaw
      : "pending";

  const suggestionRaw = get("suggestion") ?? "any";
  const suggestion: SuggestionFilter =
    suggestionRaw === "has_estimate" || suggestionRaw === "no_estimate"
      ? suggestionRaw
      : "any";

  const coverageRaw = get("coverage") ?? "missing_cmudict";
  const coverage: CoverageFilter =
    coverageRaw === "has_cmudict" || coverageRaw === "all_words"
      ? coverageRaw
      : "missing_cmudict";

  const orthographyRaw = get("orthography") ?? "letters_only";
  const orthography: OrthographyFilter =
    orthographyRaw === "any" ? "any" : "letters_only";

  const q = get("q") ?? "";
  const page = Number(get("page") ?? "1");

  const data = await listSyllableGaps({
    bucket,
    q: q || undefined,
    page,
    pageSize: 50,
    review,
    suggestion,
    coverage,
    orthography,
  });

  return (
    <>
      <SiteHeader current="syllable-review" />
      <main className="site-main wide stack">
        <div className="page-intro">
          <h1>Syllable coverage review</h1>
          <p className="lede">
            Approve or reject gaps, set a manual syllable count, and add notes.
            Decisions are saved locally for later import — not written into
            CMUdict provenance.
          </p>
        </div>

        <div className="warning" role="note">
          <strong>Local review file only.</strong> Approvals are saved to{" "}
          <code>{data.decisionsPath}</code> (and appended to{" "}
          <code>data/review/syllable-decisions.jsonl</code>). Orthographic
          suggestions use an {SUGGESTION_METHOD}. <strong>Play</strong> speaks
          an expanded form (e.g. <code>16 ounces</code> → “sixteen ounces”) and
          the Spoken column estimates syllables on that phrase — the browser
          cannot count syllables from the audio waveform itself. Use{" "}
          <strong>Use spoken count</strong> to fill Assign. Nothing is written
          to database <code>SYLLABLE_COUNT</code> until you import approved
          decisions. Local <code>npm run dev</code> only.
        </div>

        <p className="muted">
          Decisions so far: {data.decisionStats.approved} approved ·{" "}
          {data.decisionStats.rejected} rejected · {data.decisionStats.decided}{" "}
          total
        </p>

        <form className="panel form-grid two" method="get" action="/review/syllables">
          <label>
            Coverage
            <select name="coverage" defaultValue={coverage}>
              <option value="missing_cmudict">
                Missing CMUdict syllables (gaps)
              </option>
              <option value="has_cmudict">Already have CMUdict syllables</option>
              <option value="all_words">All words</option>
            </select>
          </label>
          <label>
            Review status
            <select name="review" defaultValue={review}>
              <option value="pending">Pending (not decided)</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="all">All</option>
            </select>
          </label>
          <label>
            Bucket
            <select name="bucket" defaultValue={bucket}>
              <option value="all">
                All ({data.dictionaryTotal + data.associationTotal} in coverage)
              </option>
              <option value="dictionary">
                Dictionary ({data.dictionaryTotal})
              </option>
              <option value="association_only">
                Association-only ({data.associationTotal})
              </option>
            </select>
          </label>
          <label>
            Suggestion estimate
            <select name="suggestion" defaultValue={suggestion}>
              <option value="any">Any</option>
              <option value="has_estimate">Has orthographic estimate</option>
              <option value="no_estimate">No estimate</option>
            </select>
          </label>
          <label>
            Orthography
            <select name="orthography" defaultValue={orthography}>
              <option value="letters_only">
                Letters only (hide numbers / special chars)
              </option>
              <option value="any">Include numbers &amp; special chars</option>
            </select>
          </label>
          <label>
            Filter text
            <input
              name="q"
              type="search"
              defaultValue={q}
              placeholder="contains…"
              autoComplete="off"
            />
          </label>
          <div className="actions">
            <button type="submit">Apply</button>
            <a className="button secondary" href="/review/syllables">
              Clear filters
            </a>
          </div>
        </form>

        <p>
          <strong>{data.total}</strong> row{data.total === 1 ? "" : "s"} in this
          view
        </p>

        <SyllableReviewTable rows={data.results} />

        <Pagination
          page={data.page}
          pageSize={data.pageSize}
          total={data.total}
          basePath="/review/syllables"
          query={{
            bucket: bucket === "all" ? undefined : bucket,
            review: review === "pending" ? undefined : review,
            suggestion: suggestion === "any" ? undefined : suggestion,
            coverage: coverage === "missing_cmudict" ? undefined : coverage,
            orthography: orthography === "letters_only" ? undefined : orthography,
            q: q || undefined,
          }}
        />
      </main>
    </>
  );
}
