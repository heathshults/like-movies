import { NextRequest, NextResponse } from "next/server";
import { listMovies, listMoviesByGenrePage } from "../../services/cache.svc";

// GET /api/movies?genre=Sci-Fi&page=1&pageSize=15 -> paginated { items, hasMore }
// GET /api/movies?search=matrix -> unpaginated array (search spans all genres)
export async function GET(request: NextRequest) {
  const genre = request.nextUrl.searchParams.get("genre") ?? undefined;
  const search = request.nextUrl.searchParams.get("search") ?? undefined;

  if (genre && !search) {
    const page = Number(request.nextUrl.searchParams.get("page")) || 1;
    const pageSize = Number(request.nextUrl.searchParams.get("pageSize")) || 15;
    const result = await listMoviesByGenrePage(genre, page, pageSize);
    return NextResponse.json(result);
  }

  const movies = await listMovies({ genre, search });
  return NextResponse.json(movies);
}
