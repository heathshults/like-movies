import { NextRequest, NextResponse } from "next/server";
import { listMovies } from "@/app/services/cache.svc";
import { getDataContext } from "@/app/lib/data-context";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ limit: string }> },
) {
  const { limit: rawLimit } = await params;
  const limit = Number(rawLimit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 500) {
    return NextResponse.json(
      { error: "Limit must be between 1 and 500." },
      { status: 400 },
    );
  }

  try {
    return NextResponse.json(
      await listMovies({ limit }, getDataContext(request)),
    );
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Invalid data context.",
      },
      { status: 400 },
    );
  }
}
