import { describe, expect, it } from "vitest";
import { loginSchema } from "./schema";

describe("loginSchema", () => {
  it("accepts a valid email and password", () => {
    expect(
      loginSchema.safeParse({ email: "me@example.com", password: "secret1" })
        .success,
    ).toBe(true);
  });

  it("rejects a malformed email", () => {
    expect(
      loginSchema.safeParse({ email: "nope", password: "secret1" }).success,
    ).toBe(false);
  });

  it("rejects a password shorter than 6 characters", () => {
    expect(
      loginSchema.safeParse({ email: "me@example.com", password: "12345" })
        .success,
    ).toBe(false);
  });
});
