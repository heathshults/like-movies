import { NextRequest, NextResponse } from "next/server";
import { getRecommendationsForUser } from "../../../../services/recommendation.svc";
import { getDataContext } from "../../../../lib/data-context";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const context = getDataContext(request, undefined, "users");
    const recommendations = await getRecommendationsForUser(id, context);
    return NextResponse.json(recommendations);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to fetch user recommendations.",
      },
      { status: 400 },
    );
  }
}
