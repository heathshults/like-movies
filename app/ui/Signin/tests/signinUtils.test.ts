import { describe, expect, it } from "vitest";

import {
  NAME_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  hasErrors,
  validateSignIn,
  validateSignUp,
} from "../signinUtils";

const validSignUp = {
  name: "Ada Lovelace",
  email: "ada@example.com",
  password: "correct horse",
  confirmPassword: "correct horse",
};

describe("validateSignIn", () => {
  it("accepts an email and any non-empty password", () => {
    expect(
      validateSignIn({ email: " ada@example.com ", password: "x" }),
    ).toEqual({});
  });

  it("asks for a missing email and password", () => {
    expect(validateSignIn({ email: "  ", password: "" })).toEqual({
      email: "Enter your email address.",
      password: "Enter your password.",
    });
  });

  it.each(["ada", "ada@", "@example.com", "ada@example", "a b@example.com"])(
    "rejects the malformed email %s",
    (email) => {
      expect(validateSignIn({ email, password: "x" }).email).toBe(
        "Enter a valid email address.",
      );
    },
  );
});

describe("validateSignUp", () => {
  it("accepts a complete, valid form", () => {
    expect(validateSignUp(validSignUp)).toEqual({});
  });

  it("requires a name within the length limit", () => {
    expect(validateSignUp({ ...validSignUp, name: "  " }).name).toBe(
      "Enter your name.",
    );
    expect(
      validateSignUp({ ...validSignUp, name: "a".repeat(NAME_MAX_LENGTH + 1) })
        .name,
    ).toMatch(/100 characters or fewer/);
    expect(
      validateSignUp({ ...validSignUp, name: "a".repeat(NAME_MAX_LENGTH) })
        .name,
    ).toBeUndefined();
  });

  it("validates the email", () => {
    expect(validateSignUp({ ...validSignUp, email: "" }).email).toBe(
      "Enter your email address.",
    );
    expect(validateSignUp({ ...validSignUp, email: "nope" }).email).toBe(
      "Enter a valid email address.",
    );
  });

  it("enforces the password length bounds", () => {
    const short = "a".repeat(PASSWORD_MIN_LENGTH - 1);
    expect(
      validateSignUp({
        ...validSignUp,
        password: short,
        confirmPassword: short,
      }).password,
    ).toMatch(/at least 8/);

    const long = "a".repeat(PASSWORD_MAX_LENGTH + 1);
    expect(
      validateSignUp({ ...validSignUp, password: long, confirmPassword: long })
        .password,
    ).toMatch(/128 characters or fewer/);

    const edge = "a".repeat(PASSWORD_MIN_LENGTH);
    expect(
      validateSignUp({ ...validSignUp, password: edge, confirmPassword: edge }),
    ).toEqual({});
  });

  it("requires the confirmation to match", () => {
    expect(
      validateSignUp({ ...validSignUp, confirmPassword: "different" })
        .confirmPassword,
    ).toBe("Passwords do not match.");
  });
});

describe("hasErrors", () => {
  it("is true only when there is at least one error", () => {
    expect(hasErrors({})).toBe(false);
    expect(hasErrors({ email: "bad" })).toBe(true);
  });
});
