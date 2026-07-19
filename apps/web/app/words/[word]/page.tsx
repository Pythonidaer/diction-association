import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { getWordDetail } from "@/lib/words";

export const dynamic = "force-dynamic";

export default async function WordPage({
  params,
}: {
  params: Promise<{ word: string }>;
}) {
  const { word: raw } = await params;
  const detail = await getWordDetail(raw);
  if (!detail) notFound();

  const posLabels = Array.from(
    new Set(
      detail.senses
        .map((s) => s.partOfSpeech)
        .filter((p): p is string => Boolean(p)),
    ),
  );

  return (
    <>
      <SiteHeader />
      <main className="site-main stack">
        <div>
          <p className="muted">
            <Link href="/">Search</Link>
          </p>
          <h1 className="word-title">{detail.word.displayText}</h1>
          {detail.attributes.pronunciation ? (
            <p className="muted">/{detail.attributes.pronunciation}/</p>
          ) : null}
        </div>

        <div className="warning" role="note">
          Prototype dictionary senses from <strong>another-open-dictionary</strong>{" "}
          are AI-generated (DeepSeek-V3). Association data below comes from a
          separate human-elicited source and must not be treated as dictionary
          definitions.
        </div>

        <section className="section panel" aria-labelledby="pos-heading">
          <h2 id="pos-heading">Parts of speech</h2>
          {posLabels.length ? (
            <p>{posLabels.join(", ")}</p>
          ) : (
            <p className="muted">No part-of-speech labels available.</p>
          )}
        </section>

        <section className="section panel" aria-labelledby="defs-heading">
          <h2 id="defs-heading">Definitions</h2>
          {detail.senses.length === 0 ? (
            <p className="muted">No dictionary senses imported for this word.</p>
          ) : (
            <ol>
              {detail.senses.map((s) => (
                <li key={s.id}>
                  <p>
                    {s.partOfSpeech ? <em>{s.partOfSpeech}. </em> : null}
                    {s.definition}
                  </p>
                  {s.example ? <p className="muted">Example: {s.example}</p> : null}
                  <p className="result-meta">
                    Source: {s.source.name} · {s.source.contentOrigin}
                    {s.source.licenseName ? ` · ${s.source.licenseName}` : ""}
                    {s.sourceRecordId ? ` · record ${s.sourceRecordId}` : ""}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="section panel" aria-labelledby="syn-heading">
          <h2 id="syn-heading">Synonyms</h2>
          {detail.synonyms.length ? (
            <ul className="chips">
              {detail.synonyms.map((s) => (
                <li key={s.word}>
                  <Link href={`/words/${encodeURIComponent(s.word.toLowerCase())}`}>
                    {s.word}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">No synonyms in the imported dictionary source.</p>
          )}
        </section>

        <section className="section panel" aria-labelledby="ant-heading">
          <h2 id="ant-heading">Antonyms</h2>
          {detail.antonyms.length ? (
            <ul className="chips">
              {detail.antonyms.map((s) => (
                <li key={s.word}>
                  <Link href={`/words/${encodeURIComponent(s.word.toLowerCase())}`}>
                    {s.word}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">
              Unavailable — the prototype dictionary source does not provide
              antonyms.
            </p>
          )}
        </section>

        <section className="section panel" aria-labelledby="attrs-heading">
          <h2 id="attrs-heading">Attributes</h2>
          <dl className="provenance">
            <dt>Lemma</dt>
            <dd>
              {detail.attributes.lemmas.length
                ? detail.attributes.lemmas.join(", ")
                : "Unavailable in prototype dictionary"}
            </dd>
            <dt>Pronunciation-derived syllables</dt>
            <dd>
              {detail.attributes.syllableCount != null ? (
                <>
                  {detail.attributes.syllableCount}
                  {detail.attributes.syllableSource ? (
                    <span className="muted">
                      {" "}
                      (from {detail.attributes.syllableSource.name}
                      {detail.attributes.syllableSource.sourceRecordId
                        ? `; record ${detail.attributes.syllableSource.sourceRecordId}`
                        : ""}
                      )
                    </span>
                  ) : null}
                  {detail.attributes.hasAlternatePronunciations ? (
                    <p className="muted">
                      Alternate pronunciations available
                      {detail.attributes.alternateSyllableCounts.length
                        ? ` (other counts: ${detail.attributes.alternateSyllableCounts.join(", ")})`
                        : ""}
                      .
                    </p>
                  ) : null}
                </>
              ) : (
                "Unavailable — no matching CMUdict pronunciation imported for this word"
              )}
            </dd>
            <dt>Etymology</dt>
            <dd>{detail.attributes.etymology ?? "Unavailable"}</dd>
          </dl>
        </section>

        <section className="section panel" aria-labelledby="assoc-heading">
          <h2 id="assoc-heading">Associated words</h2>
          <p className="muted">
            Status:{" "}
            {detail.associationStatus === "AVAILABLE"
              ? "Association data available"
              : detail.associationStatus === "NONE_IN_SOURCE"
                ? "No association record in the imported source for this cue"
                : "Association source not imported"}
          </p>
          {detail.associations.length ? (
            <ul className="result-list">
              {detail.associations.map((a, i) => (
                <li key={`${a.word}-${i}`}>
                  <div className="actions">
                    {a.unresolved ? (
                      <strong>{a.word}</strong>
                    ) : (
                      <Link
                        href={`/words/${encodeURIComponent(a.word.toLowerCase())}`}
                      >
                        <strong>{a.word}</strong>
                      </Link>
                    )}
                    <span className="badge assoc">{a.relationType}</span>
                  </div>
                  <div className="result-meta">
                    Direction {a.direction}
                    {a.weight != null ? ` · weight ${a.weight}` : ""}
                    {a.responseCount != null ? ` · count ${a.responseCount}` : ""}
                    {a.rank != null ? ` · rank ${a.rank}` : ""}
                    {" · "}
                    {a.source.name} ({a.source.contentOrigin}
                    {a.source.licenseName ? `, ${a.source.licenseName}` : ""})
                    {a.unresolved ? " · unresolved target text" : ""}
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
        </section>

        <section className="section panel provenance" aria-labelledby="prov-heading">
          <h2 id="prov-heading">Provenance</h2>
          {detail.provenance.map((p, i) => (
            <dl key={`${p.kind}-${i}`}>
              <dt>Kind</dt>
              <dd>{p.kind}</dd>
              <dt>Source</dt>
              <dd>{p.sourceName}</dd>
              <dt>Origin</dt>
              <dd>{p.contentOrigin}</dd>
              <dt>License</dt>
              <dd>{p.licenseName ?? "See source registry"}</dd>
              <dt>Import batch</dt>
              <dd>{p.importBatchId ?? "—"}</dd>
              <dt>Source record</dt>
              <dd>{p.sourceRecordId ?? "—"}</dd>
            </dl>
          ))}
        </section>
      </main>
    </>
  );
}
