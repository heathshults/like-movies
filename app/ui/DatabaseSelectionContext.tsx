"use client";

import * as React from "react";
import { fetchWithAdminTimeout } from "./clientFetch";

export type DataStore = "mongo" | "cosmos";

export type StoreHealth = Record<DataStore, boolean>;

interface DatabaseSelectionContextValue {
  dataStore: DataStore;
  setDataStore: (dataStore: DataStore) => void;
  storeHealth: StoreHealth | undefined;
  servingStore: DataStore | undefined;
}

const HEALTH_POLL_MS = 15_000;

/** Mirrors the server fallback: the selected store if it's up, otherwise the other one if that's up. */
export function resolveServingStore(
  selected: DataStore,
  health: StoreHealth | undefined,
): DataStore | undefined {
  if (!health || health[selected]) return selected;
  const other: DataStore = selected === "mongo" ? "cosmos" : "mongo";
  return health[other] ? other : undefined;
}

const DatabaseSelectionContext = React.createContext<
  DatabaseSelectionContextValue | undefined
>(undefined);

export function DatabaseSelectionProvider({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const [dataStore, setDataStore] = React.useState<DataStore>("mongo");
  const [storeHealth, setStoreHealth] = React.useState<StoreHealth>();

  React.useEffect(() => {
    let active = true;
    const poll = async () => {
      try {
        const response = await fetchWithAdminTimeout(
          "/api/health/data-stores",
          {
            cache: "no-store",
          },
        );
        const body = await response.json();
        if (active) {
          setStoreHealth({
            mongo: !!body.mongo?.up,
            cosmos: !!body.cosmos?.up,
          });
        }
      } catch {
        if (active) setStoreHealth({ mongo: false, cosmos: false });
      }
    };
    poll().catch(() => undefined);
    const timer = setInterval(poll, HEALTH_POLL_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const servingStore = resolveServingStore(dataStore, storeHealth);
  const value = React.useMemo(
    () => ({ dataStore, setDataStore, storeHealth, servingStore }),
    [dataStore, storeHealth, servingStore],
  );

  return (
    <DatabaseSelectionContext.Provider value={value}>
      {children}
    </DatabaseSelectionContext.Provider>
  );
}

export function useDatabaseSelection() {
  const context = React.useContext(DatabaseSelectionContext);
  if (!context) {
    throw new Error(
      "useDatabaseSelection must be used inside DatabaseSelectionProvider",
    );
  }
  return context;
}
