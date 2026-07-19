import { SEARCH_MODES } from "@diction/shared";

export function SearchForm({
  defaults,
}: {
  defaults?: {
    q?: string;
    mode?: string;
    partOfSpeech?: string;
    syllables?: string;
    syllablesMin?: string;
    syllablesMax?: string;
    startsWith?: string;
    endsWith?: string;
    contains?: string;
    lemma?: string;
    source?: string;
  };
}) {
  const rangeInvalid =
    defaults?.syllablesMin &&
    defaults?.syllablesMax &&
    Number(defaults.syllablesMin) > Number(defaults.syllablesMax);

  return (
    <form className="panel stack" action="/search" method="get">
      <div className="form-grid">
        <label>
          Search
          <input
            name="q"
            type="search"
            defaultValue={defaults?.q ?? ""}
            placeholder="party · a* (starts with a) · *ing · *phon*"
            autoComplete="off"
          />
        </label>
        <label>
          Search mode
          <select name="mode" defaultValue={defaults?.mode ?? "WORD"}>
            {SEARCH_MODES.map((mode) => (
              <option key={mode} value={mode}>
                {mode}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="form-grid two">
        <label>
          Part of speech code
          <input
            name="partOfSpeech"
            defaultValue={defaults?.partOfSpeech ?? ""}
            placeholder="n / noun, v / verb, adj…"
          />
        </label>
        <label>
          Dictionary source slug
          <input
            name="source"
            defaultValue={defaults?.source ?? ""}
            placeholder="another-open-dictionary"
          />
        </label>
        <label>
          Exact syllables
          <input
            name="syllables"
            type="number"
            min={1}
            defaultValue={defaults?.syllables ?? ""}
            placeholder="e.g. 3"
          />
        </label>
        <label>
          Min syllables
          <input
            name="syllablesMin"
            type="number"
            min={1}
            defaultValue={defaults?.syllablesMin ?? ""}
            placeholder="optional"
          />
        </label>
        <label>
          Max syllables
          <input
            name="syllablesMax"
            type="number"
            min={1}
            defaultValue={defaults?.syllablesMax ?? ""}
            placeholder="optional"
          />
        </label>
        <label>
          Starts with (spelling pattern)
          <input
            name="startsWith"
            defaultValue={defaults?.startsWith ?? ""}
            placeholder="anti"
          />
        </label>
        <label>
          Ends with (spelling pattern)
          <input
            name="endsWith"
            defaultValue={defaults?.endsWith ?? ""}
            placeholder="ology"
          />
        </label>
        <label>
          Contains (spelling pattern)
          <input
            name="contains"
            defaultValue={defaults?.contains ?? ""}
            placeholder="phono"
          />
        </label>
        <label>
          Lemma
          <input
            name="lemma"
            defaultValue={defaults?.lemma ?? ""}
            placeholder="Unavailable unless a source provides lemmas"
          />
        </label>
      </div>
      {rangeInvalid ? (
        <p className="warning" role="alert">
          Min syllables cannot be greater than max syllables. Clear or fix the
          range before searching.
        </p>
      ) : null}
      <p className="muted">
        Spelling: plain text matches a <strong>substring</strong> (so{" "}
        <code>a</code> finds any word containing “a”). Use a trailing{" "}
        <code>*</code> for Browse-style prefixes — <code>a*</code> means starts
        with “a”. Also <code>*ing</code> (ends with) and <code>*phon*</code>{" "}
        (contains). Syllable filters use imported CMUdict / human-review counts
        when present; unmatched words stay unavailable.
      </p>
      <div className="actions">
        <button type="submit">Search</button>
        <a className="button secondary" href="/search">
          Clear filters
        </a>
      </div>
    </form>
  );
}
