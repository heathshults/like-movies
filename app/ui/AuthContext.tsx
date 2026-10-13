"use client";

import * as React from "react";
import type { AuthUser } from "../lib/auth/session";
import { fetchCurrentUser } from "./authClient";

interface AuthContextValue {
  /** null for a guest; also null until `loading` is false. */
  user: AuthUser | null;
  loading: boolean;
}

const AuthContext = React.createContext<AuthContextValue | undefined>(
  undefined,
);

export function AuthProvider({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const [state, setState] = React.useState<AuthContextValue>({
    user: null,
    loading: true,
  });

  React.useEffect(() => {
    let ignore = false;
    fetchCurrentUser().then((user) => {
      if (!ignore) setState({ user, loading: false });
    });
    return () => {
      ignore = true;
    };
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = React.useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
}
