# `sessionState.svc.ts` Documentation

Session state service: tracks each passenger's Wi-Fi captive-portal status and resumable video playback position, backed by Cosmos DB's session consistency level so a write is guaranteed visible on the very next read.

## Functions

### `getSession(userId, deploymentId, context)`

Fetches a user's session document for a given deployment (aircraft/fleet). Delegates to `getSession` in [`dual-db-helper.ts`](../lib/dual-db-helper.ts).

### `updatePlaybackPosition(deploymentId, userId, movieId, positionSeconds, context)`

Persists the passenger's current video playback position (movie + timestamp) onto their session document. Delegates to `updatePlaybackTimestamp`.

### `updateSessionWifiStatus(deploymentId, userId, wifiStatus, context)`

Updates the captive-portal Wi-Fi status (`authenticated`, `throttled`, etc.) on a session document. Delegates to `updateWifiStatus`.

## Choosing a database

Every function takes a `DataContext` argument built by the caller (typically via `getDataContext(request, body, "userSessions")` in the `/api/sessions/...` route — see [sessions-api.md](./sessions-api.md)). This service has no default and always uses the context it's given.
