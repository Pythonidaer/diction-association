import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@diction/database";
import { SiteHeader } from "@/components/SiteHeader";

export const dynamic = "force-dynamic";

export default async function SourceDetailPage({
  params,
}: {
  params: Promise<{ source: string }>;
}) {
  const { source: slug } = await params;
  const source = await prisma.source.findUnique({
    where: { slug },
    include: {
      importBatches: { orderBy: { startedAt: "desc" }, take: 20 },
      _count: {
        select: {
          senses: true,
          associationRelations: true,
          lexicalRelations: true,
          wordAttributes: true,
        },
      },
    },
  });
  if (!source) notFound();

  return (
    <>
      <SiteHeader current="sources" />
      <main className="site-main stack">
        <p className="muted">
          <Link href="/sources">All sources</Link>
        </p>
        <h1>{source.name}</h1>
        <p>{source.notes}</p>
        <div className="panel provenance">
          <dl>
            <dt>Type</dt>
            <dd>{source.sourceType}</dd>
            <dt>Content origin</dt>
            <dd>{source.contentOrigin}</dd>
            <dt>License</dt>
            <dd>{source.licenseName ?? "Unknown"}</dd>
            <dt>Attribution</dt>
            <dd>{source.attributionText ?? "—"}</dd>
            <dt>Record counts</dt>
            <dd>
              senses {source._count.senses}; associations{" "}
              {source._count.associationRelations}; lexical{" "}
              {source._count.lexicalRelations}; attributes{" "}
              {source._count.wordAttributes}
            </dd>
          </dl>
        </div>

        <section className="section panel">
          <h2>Import batches</h2>
          {source.importBatches.length === 0 ? (
            <p className="muted">No import batches recorded.</p>
          ) : (
            <ul className="result-list">
              {source.importBatches.map((b) => (
                <li key={b.id}>
                  <strong>{b.status}</strong> · version {b.sourceVersion ?? "—"}
                  <div className="result-meta">
                    read {b.recordCountRead} · accepted {b.recordCountAccepted} ·
                    rejected {b.recordCountRejected} · created{" "}
                    {b.recordCountCreated} · skipped {b.recordCountSkipped}
                  </div>
                  <div className="result-meta">
                    checksum {b.sourceChecksum ?? "—"}
                    {b.errorReportPath ? ` · report ${b.errorReportPath}` : ""}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}
