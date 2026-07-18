import { SEARCH_MODES } from "@diction/shared";

export function SearchForm({
  defaults,
}: {
  defaults?: {
    q?: string;
    mode?: string;
    partOfSpeech?: string;
    syllables?: string;
    startsWith?: string;
    endsWith?: string;
    contains?: string;
    lemma?: string;
  };
}) {
  return (
    <form className="panel stack" action="/search" method="get">
      <div className="form-grid">
        <label>
          Search
          <input
            name="q"
            type="search"
            defaultValue={defaults?.q ?? ""}
            placeholder="Enter a word or phrase"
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
            placeholder="n, v, adj…"
          />
        </label>
        <label>
          Syllable count
          <input
            name="syllables"
            type="number"
            min={1}
            defaultValue={defaults?.syllables ?? ""}
            placeholder="Unavailable in prototype dictionary"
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
      <p className="muted">
        Dictionary search uses imported lexical data. Association search uses a
        separate human-elicited dataset (SWOW-EN18). Spelling filters are string
        patterns, not morphological analysis.
      </p>
      <div className="actions">
        <button type="submit">Search</button>
        <a className="button secondary" href="/">
          Clear filters
        </a>
      </div>
    </form>
  );
}
