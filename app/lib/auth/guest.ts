import type { DataContext } from "../data-context";
import { DEFAULT_DEPLOYMENT_ID } from "../../config/deployment";
import { GUEST_COOKIE, isGuestId } from "../../ui/guestSession";
import {
  createSession,
  getSession,
  updatePlaybackTimestamp,
  updateWifiStatus,
} from "../dual-db-helper";

const sessionsContext = (): DataContext => ({
  store: "cosmos",
  database: process.env.COSMOS_DATABASE ?? "EntertainmentSystemDB",
  collection: "userSessions",
});

/**
 * When a guest signs in, their guest session's playback position and Wi-Fi state
 * move to the user's session, so they pick up where they were. The newer
 * playback position wins. Best effort: signing in never fails because of this.
 */
export async function carryGuestState(
  request: { cookies: { get(name: string): { value: string } | undefined } },
  userId: string,
  deploymentId: string = DEFAULT_DEPLOYMENT_ID,
): Promise<void> {
  const guestId = request.cookies.get(GUEST_COOKIE)?.value;
  if (!guestId || !isGuestId(guestId)) return;

  try {
    const context = sessionsContext();
    const guest = await getSession(guestId, deploymentId, context);
    if (!guest) return;

    const { session: current } = await createSession(
      deploymentId,
      userId,
      context,
    );
    const playback = guest.currentPlayback;
    if (
      playback &&
      (!current.currentPlayback ||
        playback.updatedAt > current.currentPlayback.updatedAt)
    ) {
      await updatePlaybackTimestamp(
        deploymentId,
        userId,
        playback.movieId,
        playback.lastPositionSeconds,
        context,
      );
    }
    if (guest.wifiStatus !== current.wifiStatus) {
      await updateWifiStatus(deploymentId, userId, guest.wifiStatus, context);
    }
  } catch (error) {
    console.error("Could not carry the guest session over", error);
  }
}
