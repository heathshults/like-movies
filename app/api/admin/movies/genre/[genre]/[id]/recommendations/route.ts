import { NextRequest, NextResponse } from "next/server";
import { getRecommendationsForMovie } from "@/app/services/recommendation.svc";
import { getDataContext } from "@/app/lib/data-context";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ genre: string; id: string }> },
) {
  const { genre, id } = await params;
  try {
    return NextResponse.json(
      await getRecommendationsForMovie(id, genre, getDataContext(request)),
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
