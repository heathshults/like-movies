import { describe, expect, it } from "vitest";

import { signinErrorMessage, signinErrorUrl } from "../signinUtils";

describe("signinErrorUrl", () => {
  it("points at the sign-in page with the error code", () => {
    expect(signinErrorUrl("github_failed")).toBe("/signin?error=github_failed");
  });
});

describe("signinErrorMessage", () => {
  it.each([
    ["github_unavailable", /isn't set up/],
    ["github_denied", /cancelled/],
    ["github_failed", /didn't work/],
    ["github_email_in_use", /password instead/],
  ])("explains %s", (code, message) => {
    expect(signinErrorMessage(code)).toMatch(message);
  });

  it("uses the first of a repeated parameter", () => {
    expect(signinErrorMessage(["github_denied", "github_failed"])).toMatch(
      /cancelled/,
    );
  });

  it.each([
    ["nothing", undefined],
    ["an empty code", ""],
    ["an unknown code", "something_else"],
    ["an inherited property name", "constructor"],
    ["an empty list", []],
  ])("shows no message for %s", (_name, code) => {
    expect(
      signinErrorMessage(code as string | string[] | undefined),
    ).toBeUndefined();
  });
});
