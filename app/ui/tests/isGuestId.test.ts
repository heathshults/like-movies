import { describe, expect, it } from "vitest";

import { isGuestId } from "../guestSession";

describe("isGuestId", () => {
  it("accepts ids the browser generates", () => {
    expect(isGuestId("guest_123e4567-e89b-12d3-a456-426614174000")).toBe(true);
    expect(isGuestId("guest_abcdef12")).toBe(true);
  });

  it.each([
    "",
    "guest_",
    "guest_short",
    "user_001",
    "guest_has space!!",
    `guest_${"a".repeat(65)}`,
  ])("rejects %j", (value) => {
    expect(isGuestId(value)).toBe(false);
  });
});
