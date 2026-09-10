import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

const TMDB_IMAGE_BASE_URL = "https://image.tmdb.org/t/p/w500";
const POSTER_CACHE_DIR = path.join(
  process.cwd(),
  "public",
  "img",
  "posters",
  "tmdb",
);

function normalizePosterPath(rawPath: string | undefined): string | undefined {
  if (!rawPath || rawPath.includes("\\") || rawPath.includes(".."))
    return undefined;
  const normalizedPath = path.posix
    .normalize(`/${rawPath}`)
    .replace(/^\/+/, "");
  if (!normalizedPath || normalizedPath.startsWith("../")) return undefined;
  return normalizedPath;
}

function contentTypeFor(filePath: string) {
  const extension = path.extname(filePath).toLowerCase();
  if (extension === ".png") return "image/png";
  if (extension === ".webp") return "image/webp";
  return "image/jpeg";
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ path?: string[] }> },
) {
  const { path: pathSegments } = await params;
  const posterPath = normalizePosterPath(pathSegments?.join("/"));
  if (!posterPath) {
    return NextResponse.json({ error: "Invalid poster path" }, { status: 400 });
  }

  const localFilePath = path.join(POSTER_CACHE_DIR, posterPath);
  if (!localFilePath.startsWith(`${POSTER_CACHE_DIR}${path.sep}`)) {
    return NextResponse.json({ error: "Invalid poster path" }, { status: 400 });
  }

  try {
    const file = await readFile(localFilePath);
    return new NextResponse(file, {
      headers: {
        "content-type": contentTypeFor(localFilePath),
        "cache-control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    const response = await fetch(`${TMDB_IMAGE_BASE_URL}/${posterPath}`);
    if (!response.ok) {
      return NextResponse.json(
        { error: `Poster not found: ${response.status}` },
        { status: response.status },
      );
    }
    const contentType =
      response.headers.get("content-type") ?? contentTypeFor(localFilePath);
    if (!contentType.startsWith("image/")) {
      return NextResponse.json(
        { error: "Poster response was not an image" },
        { status: 502 },
      );
    }
    const file = Buffer.from(await response.arrayBuffer());
    await mkdir(path.dirname(localFilePath), { recursive: true });
    await writeFile(localFilePath, file);
    return new NextResponse(file, {
      headers: {
        "content-type": contentType,
        "cache-control": "public, max-age=31536000, immutable",
      },
    });
  }
}
