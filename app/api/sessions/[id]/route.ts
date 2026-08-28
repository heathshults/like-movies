import { NextRequest, NextResponse } from "next/server";
import {
  getSession,
  updatePlaybackPosition,
  updateSessionWifiStatus,
} from "../../../services/sessionState.svc";

// GET /api/sessions/[id]?deploymentId=fleet_bus_8821  (id is the userId; deploymentId is the partition key)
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

  const session = await getSession(id, deploymentId);
  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }
  return NextResponse.json(session);
}

// PATCH /api/sessions/[id]
// Body: { deploymentId, movieId?, positionSeconds?, wifiStatus? }
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = await request.json();
  const { deploymentId, movieId, positionSeconds, wifiStatus } = body;

  if (!deploymentId) {
    return NextResponse.json(
      { error: "Missing required 'deploymentId' in request body" },
      { status: 400 },
    );
  }

  if (movieId && typeof positionSeconds === "number") {
    const session = await updatePlaybackPosition(
      deploymentId,
      id,
      movieId,
      positionSeconds,
    );
    return NextResponse.json(session);
  }

  if (wifiStatus) {
    const session = await updateSessionWifiStatus(deploymentId, id, wifiStatus);
    return NextResponse.json(session);
  }

  return NextResponse.json(
    { error: "Provide either { movieId, positionSeconds } or { wifiStatus }" },
    { status: 400 },
  );
}
