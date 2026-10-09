import { NextRequest, NextResponse } from "next/server";
import { createMovie, listMovies } from "../../services/cache.svc";
import type { MovieCatalogItem } from "../data/schema";
import { getDataContext } from "../../lib/data-context";

// GET /api/movies/limit/500 -> unpaginated array
export async function GET(request: NextRequest) {
  try {
    const context = getDataContext(request);
    const movies = await listMovies({ limit: 500 }, context);
    return NextResponse.json(movies);
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Invalid data context.",
      },
      { status: 400 },
    );
  }
}

// POST /api/movies
export async function POST(request: NextRequest) {
  const body = await request.json();
  let context;
  try {
    context = getDataContext(request, body);
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Invalid data context.",
      },
      { status: 400 },
    );
  }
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
    const createdMovie = await createMovie(movie, context);
    return NextResponse.json(createdMovie, { status: 201 });
  } catch (error) {
    console.error("Failed to create movie", error);
    return NextResponse.json(
      { error: "Failed to create movie" },
      { status: 500 },
    );
  }
}
