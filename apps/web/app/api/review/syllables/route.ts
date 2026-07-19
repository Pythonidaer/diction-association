import { NextRequest, NextResponse } from "next/server";
import { isDevToolsEnabled } from "@/lib/devOnly";
import {
  clearDecision,
  loadDecisions,
  saveDecision,
  type ReviewStatus,
} from "@/lib/syllableReviewStore";

export const dynamic = "force-dynamic";

function denyUnlessDev() {
  if (!isDevToolsEnabled()) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return null;
}

export async function GET() {
  const denied = denyUnlessDev();
  if (denied) return denied;
  const store = loadDecisions();
  return NextResponse.json({
    path: "data/review/syllable-decisions.json",
    ...store,
  });
}

export async function POST(request: NextRequest) {
  const denied = denyUnlessDev();
  if (denied) return denied;
  const body = (await request.json()) as {
    normalizedText?: string;
    displayText?: string;
    bucket?: "dictionary" | "association_only";
    status?: ReviewStatus;
    syllables?: number | null;
    notes?: string;
    suggestedSyllables?: number | null;
    clear?: boolean;
  };

  const normalizedText = body.normalizedText?.trim().toLowerCase();
  if (!normalizedText) {
    return NextResponse.json(
      { error: "normalizedText is required" },
      { status: 400 },
    );
  }

  if (body.clear) {
    const store = clearDecision(normalizedText);
    return NextResponse.json({ ok: true, store });
  }

  if (body.status !== "approved" && body.status !== "rejected") {
    return NextResponse.json(
      { error: "status must be approved or rejected" },
      { status: 400 },
    );
  }

  const syllables =
    body.syllables == null || Number.isNaN(Number(body.syllables))
      ? null
      : Number(body.syllables);

  if (syllables != null && (!Number.isFinite(syllables) || syllables < 1)) {
    return NextResponse.json(
      { error: "syllables must be a positive number or empty" },
      { status: 400 },
    );
  }

  if (body.status === "approved" && (syllables == null || syllables < 1)) {
    return NextResponse.json(
      { error: "approved decisions require a syllable count ≥ 1" },
      { status: 400 },
    );
  }

  const store = saveDecision({
    normalizedText,
    displayText: body.displayText?.trim() || normalizedText,
    bucket: body.bucket === "association_only" ? "association_only" : "dictionary",
    status: body.status,
    syllables: body.status === "approved" ? syllables : syllables,
    notes: (body.notes ?? "").trim(),
    suggestedSyllables:
      body.suggestedSyllables == null ? null : Number(body.suggestedSyllables),
    updatedAt: new Date().toISOString(),
  });

  return NextResponse.json({
    ok: true,
    decision: store.decisions[normalizedText],
    path: "data/review/syllable-decisions.json",
  });
}
