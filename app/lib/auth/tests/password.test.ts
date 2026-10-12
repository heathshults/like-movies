import { describe, expect, it } from "vitest";

import {
  hashPassword,
  verifyPassword,
  verifyPasswordOrDummy,
} from "../password";

describe("password hashing", () => {
  it("round-trips and uses a fresh salt every time", async () => {
    const [first, second] = await Promise.all([
      hashPassword("correct horse"),
      hashPassword("correct horse"),
    ]);

    expect(first).toMatch(/^scrypt\$32768\$8\$1\$/);
    expect(first).not.toBe(second);
    expect(await verifyPassword("correct horse", first)).toBe(true);
    expect(await verifyPassword("correct horse", second)).toBe(true);
    expect(await verifyPassword("wrong horse", first)).toBe(false);
  });

  it("normalizes equivalent Unicode forms", async () => {
    const hash = await hashPassword("caf\u00e9-passw0rd");
    expect(await verifyPassword("cafe\u0301-passw0rd", hash)).toBe(true);
  });

  it.each([
    ["not a hash", "plain"],
    ["wrong scheme", "bcrypt$32768$8$1$c2FsdA==$a2V5"],
    ["too few parts", "scrypt$32768$8$1$c2FsdA=="],
    ["non-numeric cost", "scrypt$x$8$1$c2FsdA==$a2V5"],
    ["cost not a power of two", "scrypt$30000$8$1$c2FsdA==$a2V5"],
    ["cost too large", `scrypt$${2 ** 21}$8$1$c2FsdA==$a2V5`],
    ["cost of one", "scrypt$1$8$1$c2FsdA==$a2V5"],
    ["block size zero", "scrypt$16384$0$1$c2FsdA==$a2V5"],
    ["block size too large", "scrypt$16384$64$1$c2FsdA==$a2V5"],
    ["parallelism zero", "scrypt$16384$8$0$c2FsdA==$a2V5"],
    ["parallelism too large", "scrypt$16384$8$99$c2FsdA==$a2V5"],
    ["empty salt", "scrypt$16384$8$1$$a2V5"],
    ["empty key", "scrypt$16384$8$1$c2FsdA==$"],
  ])("rejects a malformed hash: %s", async (_name, stored) => {
    expect(await verifyPassword("anything", stored)).toBe(false);
  });

  it("does not let a stored hash with a different length key match", async () => {
    const hash = await hashPassword("secret-one");
    const parts = hash.split("$");
    parts[5] = Buffer.from("short").toString("base64");
    expect(await verifyPassword("secret-one", parts.join("$"))).toBe(false);
  });
});

describe("verifyPasswordOrDummy", () => {
  it("checks against the stored hash when there is one", async () => {
    const hash = await hashPassword("right-password");
    expect(await verifyPasswordOrDummy("right-password", hash)).toBe(true);
    expect(await verifyPasswordOrDummy("wrong-password", hash)).toBe(false);
  });

  it("does the same work and returns false when there is no account", async () => {
    expect(await verifyPasswordOrDummy("anything", undefined)).toBe(false);
    expect(await verifyPasswordOrDummy("anything", undefined)).toBe(false);
  });
});
