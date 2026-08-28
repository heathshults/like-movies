import { NextRequest, NextResponse } from "next/server";
import { listMovies } from "../../services/cache.svc";

// GET /api/movies?genre=Sci-Fi&search=matrix
export async function GET(request: NextRequest) {
  const genre = request.nextUrl.searchParams.get("genre") ?? undefined;
  const search = request.nextUrl.searchParams.get("search") ?? undefined;

  const movies = await listMovies({ genre, search });
  return NextResponse.json(movies);
}
