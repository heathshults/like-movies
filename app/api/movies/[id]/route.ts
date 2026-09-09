import { NextRequest, NextResponse } from "next/server";
import { getMovie, updateMovie } from "../../../services/cache.svc";
import type { MovieCatalogItem } from "../../data/schema";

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

// PATCH /api/movies/[id]
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = await request.json();
  const genre = body.genre;

  if (typeof genre !== "string" || !genre.trim()) {
    return NextResponse.json(
      { error: "Missing required 'genre' in request body" },
      { status: 400 },
    );
  }

  const existingMovie = await getMovie(id, genre);
  if (!existingMovie) {
    return NextResponse.json({ error: "Movie not found" }, { status: 404 });
  }

  const movie: MovieCatalogItem = {
    ...existingMovie,
    title: typeof body.title === "string" ? body.title : existingMovie.title,
    releaseDate:
      typeof body.releaseDate === "string"
        ? body.releaseDate
        : existingMovie.releaseDate,
    durationMinutes:
      typeof body.durationMinutes === "number"
        ? body.durationMinutes
        : existingMovie.durationMinutes,
    description:
      typeof body.description === "string"
        ? body.description
        : existingMovie.description,
    tags: Array.isArray(body.tags)
      ? body.tags.filter(
          (tag: unknown): tag is string => typeof tag === "string",
        )
      : existingMovie.tags,
    videoUrl:
      typeof body.videoUrl === "string"
        ? body.videoUrl
        : existingMovie.videoUrl,
    posterUrl:
      typeof body.posterUrl === "string"
        ? body.posterUrl
        : existingMovie.posterUrl,
  };

  try {
    const updatedMovie = await updateMovie(movie);
    return NextResponse.json(updatedMovie);
  } catch (error) {
    console.error("Failed to update movie", error);
    return NextResponse.json(
      { error: "Failed to update movie" },
      { status: 500 },
    );
  }
}
