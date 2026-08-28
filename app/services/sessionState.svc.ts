import {
  getSession as getSessionFromDb,
  updatePlaybackTimestamp,
  updateWifiStatus,
} from "../lib/db-helper";
import type { UserSessionItem } from "../api/data/schema";

/**
 * Session state service: Wi-Fi captive-portal status + resumable playback position,
 * backed by Cosmos DB session consistency so writes are visible on the very next read.
 */
export async function getSession(
  userId: string,
  deploymentId: string,
): Promise<UserSessionItem | undefined> {
  return getSessionFromDb(userId, deploymentId);
}

export async function updatePlaybackPosition(
  deploymentId: string,
  userId: string,
  movieId: string,
  positionSeconds: number,
): Promise<UserSessionItem | undefined> {
  return updatePlaybackTimestamp(
    deploymentId,
    userId,
    movieId,
    positionSeconds,
  );
}

export async function updateSessionWifiStatus(
  deploymentId: string,
  userId: string,
  wifiStatus: UserSessionItem["wifiStatus"],
): Promise<UserSessionItem | undefined> {
  return updateWifiStatus(deploymentId, userId, wifiStatus);
}
