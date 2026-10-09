import { NextRequest, NextResponse } from "next/server";
import {
  getSession,
  updatePlaybackPosition,
  updateSessionWifiStatus,
} from "../../../../services/sessionState.svc";
import { getDataContext } from "../../../../lib/data-context";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ deploymentId: string; id: string }> },
) {
  const { deploymentId, id } = await params;
  try {
    const session = await getSession(
      id,
      deploymentId,
      getDataContext(request, undefined, "userSessions"),
    );
    return session
      ? NextResponse.json(session)
      : NextResponse.json({ error: "Session not found" }, { status: 404 });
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
  { params }: { params: Promise<{ deploymentId: string; id: string }> },
) {
  const { deploymentId, id } = await params;
  const body = await request.json();
  let context;
  try {
    context = getDataContext(request, body, "userSessions");
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Invalid data context.",
      },
      { status: 400 },
    );
  }

  if (body.movieId && typeof body.positionSeconds === "number") {
    return NextResponse.json(
      await updatePlaybackPosition(
        deploymentId,
        id,
        body.movieId,
        body.positionSeconds,
        context,
      ),
    );
  }
  if (body.wifiStatus) {
    return NextResponse.json(
      await updateSessionWifiStatus(deploymentId, id, body.wifiStatus, context),
    );
  }
  return NextResponse.json(
    { error: "Provide either { movieId, positionSeconds } or { wifiStatus }" },
    { status: 400 },
  );
}
