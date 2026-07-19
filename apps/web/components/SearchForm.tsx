import { SEARCH_MODES } from "@diction/shared";
import { POS_OPTIONS } from "@/lib/posOptions";

/** Modes shown in the UI (lemma search hidden until a lemma source exists). */
const UI_SEARCH_MODES = SEARCH_MODES.filter((m) => m !== "LEMMA");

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
  };
}) {
  const rangeInvalid =
    defaults?.syllablesMin &&
    defaults?.syllablesMax &&
    Number(defaults.syllablesMin) > Number(defaults.syllablesMax);

  const modeDefault =
    defaults?.mode === "LEMMA" ? "WORD" : (defaults?.mode ?? "WORD");

  return (
    <form className="panel stack" action="/search" method="get">
      <div className="form-grid two">
        <div className="labeled-field">
          <div className="field-label-row">
            <label htmlFor="search-q">Search</label>
            <span className="help-tip">
              <button
                type="button"
                className="help-tip__trigger"
                aria-label="Search spelling help"
                aria-describedby="search-q-help"
              >
                ?
              </button>
              <span id="search-q-help" role="tooltip" className="help-tip__panel">
                Plain text matches a substring. Use <code>a*</code> for starts
                with (like Browse), <code>*ing</code> for ends with,{" "}
                <code>*phon*</code> for contains. In Association mode, syllable
                filters apply to the word shown, not only the cue you typed.
              </span>
            </span>
          </div>
          <input
            id="search-q"
            name="q"
            type="search"
            defaultValue={defaults?.q ?? ""}
            placeholder="party · a* · *ing · *phon*"
            autoComplete="off"
          />
        </div>
        <label>
          Mode
          <select name="mode" defaultValue={modeDefault}>
            {UI_SEARCH_MODES.map((mode) => (
              <option key={mode} value={mode}>
                {mode}
              </option>
            ))}
          </select>
        </label>
        <label>
          Part of speech
          <select name="partOfSpeech" defaultValue={defaults?.partOfSpeech ?? ""}>
            {POS_OPTIONS.map((opt) => (
              <option key={opt.value || "any"} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Syllables
          <div className="syllable-inputs">
            <input
              name="syllables"
              type="number"
              min={1}
              defaultValue={defaults?.syllables ?? ""}
              placeholder="exact"
              aria-label="Exact syllable count"
            />
            <span className="muted">or</span>
            <input
              name="syllablesMin"
              type="number"
              min={1}
              defaultValue={defaults?.syllablesMin ?? ""}
              placeholder="min"
              aria-label="Minimum syllables"
            />
            <span className="muted">–</span>
            <input
              name="syllablesMax"
              type="number"
              min={1}
              defaultValue={defaults?.syllablesMax ?? ""}
              placeholder="max"
              aria-label="Maximum syllables"
            />
          </div>
        </label>
      </div>
      {rangeInvalid ? (
        <p className="warning" role="alert">
          Min syllables cannot be greater than max. Exact count wins if both are
          set.
        </p>
      ) : null}
      <div className="actions">
        <button type="submit">Search</button>
        <a className="button secondary" href="/search">
          Clear filters
        </a>
      </div>
    </form>
  );
}
