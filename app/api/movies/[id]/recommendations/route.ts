import { NextRequest, NextResponse } from "next/server";
import { getRecommendationsForMovie } from "../../../../services/recommendation.svc";

// GET /api/movies/[id]/recommendations?genre=Sci-Fi
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const genre = request.nextUrl.searchParams.get("genre");

  if (!genre) {
    return NextResponse.json(
      { error: "Missing required 'genre' query param" },
      { status: 400 },
    );
  }

  const recommendations = await getRecommendationsForMovie(id, genre);
  return NextResponse.json(recommendations);
}
