"use client";

import Account from "./Account";
import { useSession } from "../../SessionContext";

export default function AccountPage() {
  const { userId } = useSession();
  const guest = !userId || userId.startsWith("guest_");

  return (
    <Account
      data={{
        name: guest ? "Guest" : userId,
        email: "",
        favoriteGenres: [],
        isGuest: guest,
      }}
    />
  );
}
