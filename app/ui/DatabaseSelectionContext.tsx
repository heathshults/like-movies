"use client";

import * as React from "react";

type DataStore = "mongo" | "cosmos";

interface DatabaseSelectionContextValue {
  dataStore: DataStore;
  setDataStore: (dataStore: DataStore) => void;
}

const DatabaseSelectionContext = React.createContext<
  DatabaseSelectionContextValue | undefined
>(undefined);

export function DatabaseSelectionProvider({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const [dataStore, setDataStore] = React.useState<DataStore>("mongo");

  return (
    <DatabaseSelectionContext.Provider value={{ dataStore, setDataStore }}>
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
