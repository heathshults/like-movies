import { describe, expect, it } from "vitest";

import {
  formatMemberSince,
  getInitials,
  toFormValues,
  toggleItem,
} from "../accountUtils";

describe("getInitials", () => {
  it("uses the first and last name", () => {
    expect(getInitials("Ada Lovelace")).toBe("AL");
    expect(getInitials("  grace   brewster  murray hopper ")).toBe("GH");
  });

  it("handles a single name and an empty one", () => {
    expect(getInitials("Ada")).toBe("A");
    expect(getInitials("   ")).toBe("?");
  });
});

describe("formatMemberSince", () => {
  it("formats an ISO date as month and year", () => {
    expect(formatMemberSince("2026-08-28T14:55:00Z")).toBe("August 2026");
  });

  it("returns an empty string for a missing or invalid date", () => {
    expect(formatMemberSince(undefined)).toBe("");
    expect(formatMemberSince("not a date")).toBe("");
  });
});

describe("toggleItem", () => {
  it("adds a missing item and removes a present one without mutating", () => {
    const original = ["Drama"];
    expect(toggleItem(original, "Sci-Fi")).toEqual(["Drama", "Sci-Fi"]);
    expect(toggleItem(original, "Drama")).toEqual([]);
    expect(original).toEqual(["Drama"]);
  });
});

describe("toFormValues", () => {
  it("copies the account data and defaults the optional fields", () => {
    expect(
      toFormValues({ name: "Ada", email: "a@x.io", favoriteGenres: ["Drama"] }),
    ).toEqual({
      name: "Ada",
      email: "a@x.io",
      phone: "",
      favoriteGenres: ["Drama"],
      notifications: {
        newReleases: true,
        sessionReminders: true,
        offers: false,
      },
    });
  });

  it("keeps a provided phone number", () => {
    expect(
      toFormValues({
        name: "Ada",
        email: "a@x.io",
        phone: "555-0100",
        favoriteGenres: [],
      }).phone,
    ).toBe("555-0100");
  });
});
