import { NextRequest, NextResponse } from "next/server";
import { getMovie } from "../../../services/cache.svc";

// GET /api/movies/[id]?genre=Sci-Fi  (genre is the container's partition key)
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

  const movie = await getMovie(id, genre);
  if (!movie) {
    return NextResponse.json({ error: "Movie not found" }, { status: 404 });
  }
  return NextResponse.json(movie);
}
