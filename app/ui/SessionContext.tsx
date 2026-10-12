"use client";

import * as React from "react";
import type { UserSessionItem } from "../api/data/schema";
import { DEFAULT_DEPLOYMENT_ID } from "../config/deployment";
import { useAuth } from "./AuthContext";
import { fetchWithAdminTimeout, getPublicSettings } from "./clientFetch";
import { getOrCreateGuestId } from "./guestSession";

export interface SessionContextValue {
  session: UserSessionItem | null;
  loading: boolean;
  userId: string;
  deploymentId: string;
  updatePlayback: (movieId: string, positionSeconds: number) => Promise<void>;
  updateWifi: (status: UserSessionItem["wifiStatus"]) => Promise<void>;
  refreshSession: () => Promise<void>;
}

// Sessions always live in Cosmos, whatever store the catalog toggle selects.
const headers = {
  "X-Data-Store": "cosmos",
  "X-Data-Database": "EntertainmentSystemDB",
  "X-Data-Collection": "userSessions",
  "Content-Type": "application/json",
};

// Touch after this fraction of the session TTL has passed since the last write.
const TOUCH_TTL_FRACTION = 4;
const ACTIVITY_EVENTS = ["pointerdown", "keydown", "scroll"] as const;

const SessionContext = React.createContext<SessionContextValue | undefined>(
  undefined,
);

/** Used only when the session cannot be loaded or created, so the UI still works. */
const fallbackSession = (
  userId: string,
  deploymentId: string,
): UserSessionItem => ({
  id: userId,
  deploymentId,
  macAddress: "AA:BB:CC:DD:EE:01",
  wifiStatus: "authenticated",
  dataUsedBytes: 0,
  allocatedTimeSeconds: 7200,
  ttl: 7200,
});

/**
 * The session belongs to the signed-in user; for a guest it belongs to an id kept
 * in the `guestSessionId` cookie, created on first load. Nothing starts until we
 * know which of the two the visitor is.
 */
export function SessionProvider({
  children,
  userId: userIdProp,
  deploymentId = DEFAULT_DEPLOYMENT_ID,
}: {
  children: React.ReactNode;
  userId?: string;
  deploymentId?: string;
}) {
  const { user, loading: authLoading } = useAuth();
  const signedInId = user?.id;
  const [guestId, setGuestId] = React.useState<string>();
  const userId = userIdProp ?? signedInId ?? guestId ?? "";
  const [session, setSession] = React.useState<UserSessionItem | null>(null);
  const [loading, setLoading] = React.useState(true);
  const syncTimeoutRef = React.useRef<NodeJS.Timeout | null>(null);

  React.useEffect(() => {
    if (userIdProp || authLoading || signedInId) return;
    let ignore = false;
    getPublicSettings().then(({ sessionTtlMinutes }) => {
      if (!ignore) setGuestId(getOrCreateGuestId(sessionTtlMinutes * 60));
    });
    return () => {
      ignore = true;
    };
  }, [userIdProp, authLoading, signedInId]);

  const sessionUrl = `/api/sessions/${encodeURIComponent(deploymentId)}/${encodeURIComponent(userId)}`;

  // Loads the session, creating it when it doesn't exist yet.
  const loadOrCreateSession = React.useCallback(async () => {
    const res = await fetchWithAdminTimeout(sessionUrl, { headers });
    if (res.ok) return (await res.json()) as UserSessionItem;
    if (res.status !== 404) return undefined;

    const created = await fetchWithAdminTimeout(sessionUrl, {
      method: "POST",
      headers,
    });
    return created.ok
      ? ((await created.json()) as UserSessionItem)
      : fallbackSession(userId, deploymentId);
  }, [deploymentId, sessionUrl, userId]);

  const refreshSession = React.useCallback(async () => {
    if (!userId) return;
    try {
      const data = await loadOrCreateSession();
      if (data) setSession(data);
    } catch (err) {
      console.warn("Failed to fetch user session:", err);
    } finally {
      setLoading(false);
    }
  }, [loadOrCreateSession, userId]);

  React.useEffect(() => {
    if (!userId) return;
    let ignore = false;
    loadOrCreateSession()
      .then((data) => {
        if (!ignore && data) setSession(data);
      })
      .catch((err) => {
        if (!ignore) console.warn("Failed to fetch user session:", err);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [loadOrCreateSession, userId]);

  // Cosmos expires a session a TTL after its last write, so an active visitor is
  // touched now and then; an idle tab is left to expire.
  React.useEffect(() => {
    if (!userId) return;
    let touchIntervalMs: number | undefined;
    let lastTouch = Date.now();
    getPublicSettings().then(({ sessionTtlMinutes }) => {
      touchIntervalMs = (sessionTtlMinutes * 60_000) / TOUCH_TTL_FRACTION;
    });

    const touch = async () => {
      try {
        const res = await fetchWithAdminTimeout(sessionUrl, {
          method: "PATCH",
          headers,
          body: JSON.stringify({ touch: true }),
        });
        // The session expired while the tab was open: establish a new one.
        if (res.status === 404) await refreshSession();
      } catch (err) {
        console.warn("Failed to keep session alive:", err);
      }
    };
    const onActivity = () => {
      if (touchIntervalMs === undefined) return;
      if (Date.now() - lastTouch < touchIntervalMs) return;
      lastTouch = Date.now();
      touch();
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") onActivity();
    };

    for (const name of ACTIVITY_EVENTS) {
      window.addEventListener(name, onActivity, {
        capture: true,
        passive: true,
      });
    }
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      for (const name of ACTIVITY_EVENTS) {
        window.removeEventListener(name, onActivity, { capture: true });
      }
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [refreshSession, sessionUrl, userId]);

  const updatePlayback = React.useCallback(
    async (movieId: string, positionSeconds: number) => {
      // Optimistic update
      const now = new Date().toISOString();
      setSession((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          currentPlayback: {
            movieId,
            lastPositionSeconds: positionSeconds,
            updatedAt: now,
          },
        };
      });
      if (!userId) return;

      // Debounced network persistence
      if (syncTimeoutRef.current) {
        clearTimeout(syncTimeoutRef.current);
      }

      syncTimeoutRef.current = setTimeout(async () => {
        try {
          await fetchWithAdminTimeout(sessionUrl, {
            method: "PATCH",
            headers,
            body: JSON.stringify({
              movieId,
              positionSeconds: Math.floor(positionSeconds),
            }),
          });
        } catch (err) {
          console.error("Failed to persist playback state:", err);
        }
      }, 500);
    },
    [sessionUrl, userId],
  );

  const updateWifi = React.useCallback(
    async (wifiStatus: UserSessionItem["wifiStatus"]) => {
      // Optimistic update
      setSession((prev) => (prev ? { ...prev, wifiStatus } : null));
      if (!userId) return;

      try {
        await fetchWithAdminTimeout(sessionUrl, {
          method: "PATCH",
          headers,
          body: JSON.stringify({ wifiStatus }),
        });
      } catch (err) {
        console.error("Failed to persist Wi-Fi state:", err);
      }
    },
    [sessionUrl, userId],
  );

  return (
    <SessionContext.Provider
      value={{
        session,
        loading,
        userId,
        deploymentId,
        updatePlayback,
        updateWifi,
        refreshSession,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const context = React.useContext(SessionContext);
  if (!context) {
    throw new Error("useSession must be used within a SessionProvider");
  }
  return context;
}
