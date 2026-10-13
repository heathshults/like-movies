import {
  createSession as createSessionInDb,
  getSession as getSessionFromDb,
  touchSession as touchSessionInDb,
  updatePlaybackTimestamp,
  updateWifiStatus,
} from "../lib/dual-db-helper";
import type { DataContext } from "../lib/data-context";
import type { UserSessionItem } from "../api/data/schema";

/**
 * Session state service: Wi-Fi captive-portal status + resumable playback position,
 * backed by Cosmos DB session consistency so writes are visible on the very next read.
 */
export async function getSession(
  userId: string,
  deploymentId: string,
  context: DataContext,
): Promise<UserSessionItem | undefined> {
  return getSessionFromDb(userId, deploymentId, context);
}

export async function createSession(
  userId: string,
  deploymentId: string,
  context: DataContext,
): Promise<{ session: UserSessionItem; created: boolean }> {
  return createSessionInDb(deploymentId, userId, context);
}

export async function touchSession(
  deploymentId: string,
  userId: string,
  context: DataContext,
): Promise<boolean> {
  return touchSessionInDb(deploymentId, userId, context);
}

export async function updatePlaybackPosition(
  deploymentId: string,
  userId: string,
  movieId: string,
  positionSeconds: number,
  context: DataContext,
): Promise<UserSessionItem | undefined> {
  return updatePlaybackTimestamp(
    deploymentId,
    userId,
    movieId,
    positionSeconds,
    context,
  );
}

export async function updateSessionWifiStatus(
  deploymentId: string,
  userId: string,
  wifiStatus: UserSessionItem["wifiStatus"],
  context: DataContext,
): Promise<UserSessionItem | undefined> {
  return updateWifiStatus(deploymentId, userId, wifiStatus, context);
}
