"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { SpeakWordButton } from "@/components/SpeakWordButton";
import type { SyllableGapRow } from "@/lib/syllableGaps";
import { spokenSyllableEstimate } from "@/lib/spokenForm";

export function SyllableReviewTable({ rows }: { rows: SyllableGapRow[] }) {
  return (
    <div className="table-wrap panel">
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">Word</th>
            <th scope="col">Bucket</th>
            <th scope="col">CMUdict</th>
            <th scope="col">Orthographic</th>
            <th scope="col">Spoken form / count</th>
            <th scope="col">Assign</th>
            <th scope="col">Notes</th>
            <th scope="col">Listen</th>
            <th scope="col">Decision</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={9} className="muted">
                No rows match these filters.
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <SyllableReviewRow
                key={`${row.bucket}-${row.normalizedText}`}
                row={row}
              />
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

function SyllableReviewRow({ row }: { row: SyllableGapRow }) {
  const router = useRouter();
  const spoken = useMemo(
    () => spokenSyllableEstimate(row.displayText),
    [row.displayText],
  );

  const initialSyllables =
    row.decision?.syllables ??
    spoken.syllables ??
    row.suggestedSyllables ??
    "";
  const [syllables, setSyllables] = useState<string>(
    initialSyllables === "" || initialSyllables == null
      ? ""
      : String(initialSyllables),
  );
  const [notes, setNotes] = useState(row.decision?.notes ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState(row.decision?.status ?? null);

  const statusLabel = useMemo(() => {
    if (status === "approved") return "Approved";
    if (status === "rejected") return "Rejected";
    return "Pending";
  }, [status]);

  function useSpokenCount() {
    if (spoken.syllables == null) return;
    setSyllables(String(spoken.syllables));
    if (!notes.trim()) {
      setNotes(`spoken as “${spoken.spokenForm}”`);
    }
  }

  async function submit(next: "approved" | "rejected" | "clear") {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/review/syllables", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          next === "clear"
            ? { normalizedText: row.normalizedText, clear: true }
            : {
                normalizedText: row.normalizedText,
                displayText: row.displayText,
                bucket: row.bucket,
                status: next,
                syllables: syllables === "" ? null : Number(syllables),
                notes,
                suggestedSyllables: row.suggestedSyllables,
              },
        ),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Save failed");
        return;
      }
      if (next === "clear") setStatus(null);
      else setStatus(next);
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <tr>
      <td>
        <Link href={`/words/${encodeURIComponent(row.normalizedText)}`}>
          {row.displayText}
        </Link>
        {row.isMultiword ? <span className="muted"> · multi-word</span> : null}
        <div className="muted" style={{ fontSize: "0.8rem" }}>
          {statusLabel}
        </div>
        {error ? (
          <div className="warning" style={{ marginTop: "0.35rem" }}>
            {error}
          </div>
        ) : null}
      </td>
      <td>
        <span
          className={`badge ${row.bucket === "dictionary" ? "lex" : "assoc"}`}
        >
          {row.bucket === "dictionary" ? "dictionary" : "association"}
        </span>
      </td>
      <td>{row.hasCmudictSyllables ? "yes" : "no"}</td>
      <td>{row.suggestedSyllables != null ? row.suggestedSyllables : "—"}</td>
      <td>
        <div style={{ fontSize: "0.85rem" }}>
          <div>
            <strong>{spoken.syllables ?? "—"}</strong>
            <span className="muted"> syl</span>
          </div>
          <div className="muted">“{spoken.spokenForm}”</div>
          {spoken.syllables != null ? (
            <button
              type="button"
              className="secondary"
              style={{ marginTop: "0.35rem", padding: "0.25rem 0.5rem" }}
              onClick={useSpokenCount}
            >
              Use spoken count
            </button>
          ) : null}
        </div>
      </td>
      <td>
        <input
          type="number"
          min={1}
          step={1}
          value={syllables}
          onChange={(e) => setSyllables(e.target.value)}
          aria-label={`Assigned syllables for ${row.displayText}`}
          style={{ width: "4.5rem" }}
        />
      </td>
      <td>
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="e.g. read as dot-com"
          aria-label={`Notes for ${row.displayText}`}
        />
      </td>
      <td>
        <SpeakWordButton
          text={row.displayText}
          speakText={spoken.spokenForm}
          onSpoken={() => {
            // Keep Assign in sync with what you just heard when empty
            if (syllables === "" && spoken.syllables != null) {
              useSpokenCount();
            }
          }}
        />
      </td>
      <td>
        <div className="actions">
          <button
            type="button"
            disabled={busy}
            onClick={() => submit("approved")}
          >
            Approve
          </button>
          <button
            type="button"
            className="secondary"
            disabled={busy}
            onClick={() => submit("rejected")}
          >
            Reject
          </button>
          {status ? (
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => submit("clear")}
            >
              Clear
            </button>
          ) : null}
        </div>
      </td>
    </tr>
  );
}
