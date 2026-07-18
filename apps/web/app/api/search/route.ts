import { NextRequest, NextResponse } from "next/server";
import { parseSearchParams, searchWords } from "@/lib/search";

export async function GET(request: NextRequest) {
  const params = parseSearchParams(
    Object.fromEntries(request.nextUrl.searchParams.entries()),
  );
  const data = await searchWords(params);
  return NextResponse.json(data);
}
