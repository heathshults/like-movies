import { NextRequest, NextResponse } from "next/server";
import { getMediaServerForAccessPoint } from "../../../../services/cache.svc";
import { getDataContext } from "../../../../lib/data-context";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ deploymentId: string; id: string }> },
) {
  const { deploymentId, id } = await params;
  try {
    const accessPoint = await getMediaServerForAccessPoint(
      id,
      deploymentId,
      getDataContext(request, undefined, "wifiAccessPoints"),
    );
    return accessPoint
      ? NextResponse.json(accessPoint)
      : NextResponse.json(
          { error: "Wi-Fi access point not found" },
          { status: 404 },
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
