"use client";

import * as React from "react";
import type { UserSessionItem } from "../api/data/schema";
import { useDatabaseSelection } from "./DatabaseSelectionContext";

export interface SessionContextValue {
  session: UserSessionItem | null;
  loading: boolean;
  userId: string;
  deploymentId: string;
  updatePlayback: (movieId: string, positionSeconds: number) => Promise<void>;
  updateWifi: (status: UserSessionItem["wifiStatus"]) => Promise<void>;
  refreshSession: () => Promise<void>;
}

const DEFAULT_USER_ID = "user_001";
const DEFAULT_DEPLOYMENT_ID = "fleet_bus_8821";

const SessionContext = React.createContext<SessionContextValue | undefined>(
  undefined,
);

export function SessionProvider({
  children,
  userId = DEFAULT_USER_ID,
  deploymentId = DEFAULT_DEPLOYMENT_ID,
}: {
  children: React.ReactNode;
  userId?: string;
  deploymentId?: string;
}) {
  const { dataStore } = useDatabaseSelection();
  const [session, setSession] = React.useState<UserSessionItem | null>(null);
  const [loading, setLoading] = React.useState(true);
  const syncTimeoutRef = React.useRef<NodeJS.Timeout | null>(null);

  const headers = React.useMemo(
    () => ({
      "X-Data-Store": dataStore,
      "X-Data-Database": "EntertainmentSystemDB",
      "X-Data-Collection": "userSessions",
      "Content-Type": "application/json",
    }),
    [dataStore],
  );

  const refreshSession = React.useCallback(async () => {
    try {
      const res = await fetch(
        `/api/sessions/${encodeURIComponent(deploymentId)}/${encodeURIComponent(userId)}`,
        { headers },
      );
      if (res.ok) {
        const data: UserSessionItem = await res.json();
        setSession(data);
      } else if (res.status === 404) {
        // Initialize default in-memory session if not found
        setSession({
          id: userId,
          deploymentId,
          macAddress: "AA:BB:CC:DD:EE:01",
          wifiStatus: "authenticated",
          dataUsedBytes: 0,
          allocatedTimeSeconds: 7200,
          ttl: 7200,
        });
      }
    } catch (err) {
      console.warn("Failed to fetch user session:", err);
    } finally {
      setLoading(false);
    }
  }, [deploymentId, headers, userId]);

  React.useEffect(() => {
    let ignore = false;
    async function load() {
      try {
        const res = await fetch(
          `/api/sessions/${encodeURIComponent(deploymentId)}/${encodeURIComponent(userId)}`,
          { headers },
        );
        if (!ignore && res.ok) {
          const data: UserSessionItem = await res.json();
          setSession(data);
        } else if (!ignore && res.status === 404) {
          setSession({
            id: userId,
            deploymentId,
            macAddress: "AA:BB:CC:DD:EE:01",
            wifiStatus: "authenticated",
            dataUsedBytes: 0,
            allocatedTimeSeconds: 7200,
            ttl: 7200,
          });
        }
      } catch (err) {
        if (!ignore) {
          console.warn("Failed to fetch user session:", err);
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }
    load();
    return () => {
      ignore = true;
    };
  }, [deploymentId, headers, userId]);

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

      // Debounced network persistence
      if (syncTimeoutRef.current) {
        clearTimeout(syncTimeoutRef.current);
      }

      syncTimeoutRef.current = setTimeout(async () => {
        try {
          await fetch(
            `/api/sessions/${encodeURIComponent(deploymentId)}/${encodeURIComponent(userId)}`,
            {
              method: "PATCH",
              headers,
              body: JSON.stringify({
                movieId,
                positionSeconds: Math.floor(positionSeconds),
              }),
            },
          );
        } catch (err) {
          console.error("Failed to persist playback state:", err);
        }
      }, 500);
    },
    [deploymentId, headers, userId],
  );

  const updateWifi = React.useCallback(
    async (wifiStatus: UserSessionItem["wifiStatus"]) => {
      // Optimistic update
      setSession((prev) => (prev ? { ...prev, wifiStatus } : null));

      try {
        await fetch(
          `/api/sessions/${encodeURIComponent(deploymentId)}/${encodeURIComponent(userId)}`,
          {
            method: "PATCH",
            headers,
            body: JSON.stringify({ wifiStatus }),
          },
        );
      } catch (err) {
        console.error("Failed to persist Wi-Fi state:", err);
      }
    },
    [deploymentId, headers, userId],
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
