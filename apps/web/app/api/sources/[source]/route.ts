import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@diction/database";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ source: string }> },
) {
  const { source: slug } = await context.params;
  const source = await prisma.source.findUnique({
    where: { slug },
    include: {
      importBatches: { orderBy: { startedAt: "desc" }, take: 10 },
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
  if (!source) {
    return NextResponse.json({ error: "Source not found" }, { status: 404 });
  }
  return NextResponse.json({ source });
}
