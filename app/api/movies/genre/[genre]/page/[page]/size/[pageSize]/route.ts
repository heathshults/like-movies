import { NextRequest, NextResponse } from "next/server";
import { listMoviesByGenrePage } from "@/app/services/cache.svc";
import { getDataContext } from "@/app/lib/data-context";

export async function GET(
  request: NextRequest,
  {
    params,
  }: {
    params: Promise<{ genre: string; page: string; pageSize: string }>;
  },
) {
  const { genre, page: rawPage, pageSize: rawPageSize } = await params;
  const page = Number(rawPage);
  const pageSize = Number(rawPageSize);
  if (
    !Number.isInteger(page) ||
    page < 1 ||
    !Number.isInteger(pageSize) ||
    pageSize < 1 ||
    pageSize > 100
  ) {
    return NextResponse.json(
      { error: "Invalid page or page size." },
      { status: 400 },
    );
  }

  try {
    return NextResponse.json(
      await listMoviesByGenrePage(
        genre,
        page,
        pageSize,
        getDataContext(request),
        request.nextUrl.searchParams.get("posterOnly") === "true",
      ),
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
