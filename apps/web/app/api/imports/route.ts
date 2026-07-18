import { NextResponse } from "next/server";
import { prisma } from "@diction/database";

export async function GET() {
  const imports = await prisma.importBatch.findMany({
    include: { source: true },
    orderBy: { startedAt: "desc" },
    take: 50,
  });
  return NextResponse.json({ imports });
}
