import { NextRequest, NextResponse } from "next/server";
import { getWordDetail } from "@/lib/words";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ word: string }> },
) {
  const { word } = await context.params;
  const detail = await getWordDetail(word);
  if (!detail) {
    return NextResponse.json({ error: "Word not found" }, { status: 404 });
  }
  return NextResponse.json(detail);
}
