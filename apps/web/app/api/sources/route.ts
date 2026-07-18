import { NextResponse } from "next/server";
import { prisma } from "@diction/database";

export async function GET() {
  const sources = await prisma.source.findMany({
    include: {
      importBatches: {
        orderBy: { startedAt: "desc" },
        take: 1,
      },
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

  return NextResponse.json({
    sources: sources.map((s) => ({
      id: s.id,
      name: s.name,
      slug: s.slug,
      sourceType: s.sourceType,
      homepageUrl: s.homepageUrl,
      repositoryUrl: s.repositoryUrl,
      licenseName: s.licenseName,
      licenseUrl: s.licenseUrl,
      attributionText: s.attributionText,
      contentOrigin: s.contentOrigin,
      editorialStatus: s.editorialStatus,
      notes: s.notes,
      latestImport: s.importBatches[0]
        ? {
            id: s.importBatches[0].id,
            status: s.importBatches[0].status,
            startedAt: s.importBatches[0].startedAt,
            completedAt: s.importBatches[0].completedAt,
            recordCountAccepted: s.importBatches[0].recordCountAccepted,
            sourceVersion: s.importBatches[0].sourceVersion,
          }
        : null,
      counts: s._count,
    })),
  });
}
