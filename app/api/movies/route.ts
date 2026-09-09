import { NextRequest, NextResponse } from "next/server";
import {
  createMovie,
  listMovies,
  listMoviesByGenrePage,
} from "../../services/cache.svc";
import type { MovieCatalogItem } from "../data/schema";

// GET /api/movies?genre=Sci-Fi&page=1&pageSize=15 -> paginated { items, hasMore }
// GET /api/movies?search=matrix -> unpaginated array (search spans all genres)
export async function GET(request: NextRequest) {
  const genre = request.nextUrl.searchParams.get("genre") ?? undefined;
  const search = request.nextUrl.searchParams.get("search") ?? undefined;
  const requestedLimit = Number(request.nextUrl.searchParams.get("limit"));
  const limit = Number.isFinite(requestedLimit)
    ? Math.min(Math.max(Math.floor(requestedLimit), 1), 500)
    : undefined;

  if (genre && !search) {
    const page = Number(request.nextUrl.searchParams.get("page")) || 1;
    const pageSize = Number(request.nextUrl.searchParams.get("pageSize")) || 15;
    const result = await listMoviesByGenrePage(genre, page, pageSize);
    return NextResponse.json(result);
  }

  const movies = await listMovies({ genre, search, limit });
  return NextResponse.json(movies);
}

// POST /api/movies
export async function POST(request: NextRequest) {
  const body = await request.json();
  const requiredFields = ["id", "title", "genre", "releaseDate"] as const;
  const missingField = requiredFields.find(
    (field) => typeof body[field] !== "string" || !body[field].trim(),
  );

  if (missingField || typeof body.durationMinutes !== "number") {
    return NextResponse.json(
      { error: `Missing or invalid '${missingField ?? "durationMinutes"}'` },
      { status: 400 },
    );
  }

  const movie: MovieCatalogItem = {
    id: body.id,
    title: body.title,
    genre: body.genre,
    releaseDate: body.releaseDate,
    durationMinutes: body.durationMinutes,
    description: typeof body.description === "string" ? body.description : "",
    tags: Array.isArray(body.tags)
      ? body.tags.filter(
          (tag: unknown): tag is string => typeof tag === "string",
        )
      : [],
    videoUrl: typeof body.videoUrl === "string" ? body.videoUrl : "",
    posterUrl: typeof body.posterUrl === "string" ? body.posterUrl : "",
    recommendations: [],
    _ts: 0,
  };

  try {
    const createdMovie = await createMovie(movie);
    return NextResponse.json(createdMovie, { status: 201 });
  } catch (error) {
    console.error("Failed to create movie", error);
    return NextResponse.json(
      { error: "Failed to create movie" },
      { status: 500 },
    );
  }
}
