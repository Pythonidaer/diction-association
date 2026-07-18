import { NextRequest, NextResponse } from "next/server";
import { browseWords } from "@/lib/browse";

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const syllablesRaw = sp.get("syllables");
  const page = Number(sp.get("page") ?? "1");
  const pageSize = Number(sp.get("pageSize") ?? "40");
  const has = sp.get("hasAssociations");
  const data = await browseWords({
    letter: sp.get("letter") ?? undefined,
    partOfSpeech: sp.get("partOfSpeech") ?? undefined,
    syllables: syllablesRaw ? Number(syllablesRaw) : undefined,
    source: sp.get("source") ?? undefined,
    hasAssociations:
      has === "yes" || has === "no" ? (has as "yes" | "no") : undefined,
    page,
    pageSize,
  });
  return NextResponse.json(data);
}
