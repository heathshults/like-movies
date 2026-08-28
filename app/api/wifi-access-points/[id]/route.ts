import { NextRequest, NextResponse } from "next/server";
import { getMediaServerForAccessPoint } from "../../../services/cache.svc";

// GET /api/wifi-access-points/[id]?deploymentId=fleet_bus_8821  (id is the apId)
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const deploymentId = request.nextUrl.searchParams.get("deploymentId");

  if (!deploymentId) {
    return NextResponse.json(
      { error: "Missing required 'deploymentId' query param" },
      { status: 400 },
    );
  }

  const accessPoint = await getMediaServerForAccessPoint(id, deploymentId);
  if (!accessPoint) {
    return NextResponse.json(
      { error: "Wi-Fi access point not found" },
      { status: 404 },
    );
  }
  return NextResponse.json(accessPoint);
}
