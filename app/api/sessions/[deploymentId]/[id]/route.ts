import { NextRequest, NextResponse } from "next/server";
import {
  createSession,
  getSession,
  touchSession,
  updatePlaybackPosition,
  updateSessionWifiStatus,
} from "../../../../services/sessionState.svc";
import { getDataContext } from "../../../../lib/data-context";

const SESSION_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

/** Idempotent: returns the existing session (200) or creates one (201). */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ deploymentId: string; id: string }> },
) {
  const { deploymentId, id } = await params;
  if (!SESSION_ID_PATTERN.test(id) || !SESSION_ID_PATTERN.test(deploymentId)) {
    return NextResponse.json({ error: "Invalid session id." }, { status: 400 });
  }
  try {
    const { session, created } = await createSession(
      id,
      deploymentId,
      getDataContext(request, undefined, "userSessions"),
    );
    return NextResponse.json(session, { status: created ? 201 : 200 });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Invalid data context.",
      },
      { status: 400 },
    );
  }
}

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
  if (body.touch === true) {
    return (await touchSession(deploymentId, id, context))
      ? NextResponse.json({ touched: true })
      : NextResponse.json({ error: "Session not found" }, { status: 404 });
  }
  return NextResponse.json(
    {
      error:
        "Provide { movieId, positionSeconds }, { wifiStatus } or { touch: true }",
    },
    { status: 400 },
  );
}
