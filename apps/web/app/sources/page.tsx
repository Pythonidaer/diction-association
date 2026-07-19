import Link from "next/link";
import { prisma } from "@diction/database";
import { SiteHeader } from "@/components/SiteHeader";

export const dynamic = "force-dynamic";

export default async function SourcesPage() {
  const sources = await prisma.source.findMany({
    include: {
      importBatches: { orderBy: { startedAt: "desc" }, take: 1 },
      _count: {
        select: {
          senses: true,
          associationRelations: true,
          lexicalRelations: true,
        },
      },
    },
    orderBy: { name: "asc" },
  });

  return (
    <>
      <SiteHeader current="sources" />
      <main className="site-main stack">
        <div className="page-intro">
          <h1>Sources</h1>
          <p className="lede">
            Every lexical and associative record is tied to a registered source,
            license, and import batch.
          </p>
        </div>

        {sources.length === 0 ? (
          <div className="panel">
            <p>No sources imported yet. Run the offline pipeline first.</p>
          </div>
        ) : (
          sources.map((s) => (
            <article key={s.id} className="panel stack">
              <h2>
                <Link href={`/sources/${s.slug}`}>{s.name}</Link>
              </h2>
              <p>
                <span className="badge lex">{s.sourceType}</span>{" "}
                <span
                  className={`badge ${
                    s.contentOrigin === "AI_GENERATED" ? "ai" : "assoc"
                  }`}
                >
                  {s.contentOrigin}
                </span>
              </p>
              <p>{s.notes}</p>
              <dl className="provenance">
                <dt>License</dt>
                <dd>
                  {s.licenseUrl ? (
                    <a href={s.licenseUrl}>{s.licenseName}</a>
                  ) : (
                    (s.licenseName ?? "Unknown")
                  )}
                </dd>
                <dt>Homepage</dt>
                <dd>
                  {s.homepageUrl ? (
                    <a href={s.homepageUrl}>{s.homepageUrl}</a>
                  ) : (
                    "—"
                  )}
                </dd>
                <dt>Repository</dt>
                <dd>
                  {s.repositoryUrl ? (
                    <a href={s.repositoryUrl}>{s.repositoryUrl}</a>
                  ) : (
                    "—"
                  )}
                </dd>
                <dt>Editorial status</dt>
                <dd>{s.editorialStatus}</dd>
                <dt>Latest import</dt>
                <dd>
                  {s.importBatches[0]
                    ? `${s.importBatches[0].status} · accepted ${s.importBatches[0].recordCountAccepted} · ${s.importBatches[0].completedAt?.toISOString() ?? "in progress"}`
                    : "Never imported"}
                </dd>
                <dt>Counts</dt>
                <dd>
                  senses {s._count.senses} · associations{" "}
                  {s._count.associationRelations} · lexical relations{" "}
                  {s._count.lexicalRelations}
                </dd>
              </dl>
              {s.attributionText ? (
                <p className="muted">{s.attributionText}</p>
              ) : null}
            </article>
          ))
        )}
      </main>
    </>
  );
}
