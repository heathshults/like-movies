import { describe, expect, it, vi } from "vitest";

import { verifyPassword } from "../auth/password";
import { buildSeedAuthUsers } from "../seed-auth-users";

const NOW = "2026-10-12T00:00:00.000Z";
const now = () => NOW;

describe("buildSeedAuthUsers", () => {
  it("creates an admin and a standard account from the environment", async () => {
    const warn = vi.fn();
    const users = await buildSeedAuthUsers(
      {
        SEED_ADMIN_EMAIL: " Boss@Example.com ",
        SEED_ADMIN_PASSWORD: "admin-password",
        SEED_USER_PASSWORD: "user-password",
      },
      warn,
      now,
    );

    expect(users).toHaveLength(2);
    expect(users[0]).toMatchObject({
      id: "user_admin",
      email: "boss@example.com",
      role: "admin",
      createdAt: NOW,
    });
    expect(users[1]).toMatchObject({
      id: "user_standard",
      email: "user@example.com",
      role: "standard",
    });
    expect(await verifyPassword("admin-password", users[0].passwordHash!)).toBe(
      true,
    );
    expect(await verifyPassword("user-password", users[1].passwordHash!)).toBe(
      true,
    );
    expect(JSON.stringify(users)).not.toContain("admin-password");
    expect(warn).not.toHaveBeenCalled();
  });

  it("skips an account whose password is missing or too short, and says so", async () => {
    const warn = vi.fn();
    const users = await buildSeedAuthUsers(
      {
        SEED_ADMIN_PASSWORD: "short",
        SEED_USER_PASSWORD: "long-enough-password",
      },
      warn,
    );

    expect(users.map((user) => user.id)).toEqual(["user_standard"]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toMatch(
      /Skipping the admin account.*SEED_ADMIN_PASSWORD/,
    );
    expect(Number.isNaN(Date.parse(users[0].createdAt))).toBe(false);
  });

  it("creates nothing when no passwords are set", async () => {
    const warn = vi.fn();
    expect(await buildSeedAuthUsers({}, warn, now)).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(2);
  });
});
