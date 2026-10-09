import { NextRequest, NextResponse } from "next/server";
import { getMovie, updateMovie } from "@/app/services/cache.svc";
import { getDataContext } from "@/app/lib/data-context";
import type { MovieCatalogItem } from "@/app/api/data/schema";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ genre: string; id: string }> },
) {
  const { genre, id } = await params;
  try {
    const movie = await getMovie(id, genre, getDataContext(request));
    return movie
      ? NextResponse.json(movie)
      : NextResponse.json({ error: "Movie not found" }, { status: 404 });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Invalid data context.",
      },
      { status: 400 },
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ genre: string; id: string }> },
) {
  const { genre, id } = await params;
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

  const existingMovie = await getMovie(id, genre, context);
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
    return NextResponse.json(await updateMovie(movie, context));
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Unable to update movie.",
      },
      { status: 500 },
    );
  }
}
