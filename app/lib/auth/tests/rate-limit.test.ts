import { describe, expect, it } from "vitest";

import { createRateLimiter } from "../rate-limit";

function make(max = 3, windowMs = 60_000) {
  let time = 0;
  const limiter = createRateLimiter({ max, windowMs, now: () => time });
  return { limiter, advance: (ms: number) => (time += ms) };
}

describe("createRateLimiter", () => {
  it("allows up to max attempts, then blocks with a retry time", () => {
    const { limiter, advance } = make(3, 60_000);
    expect(limiter.check("a").allowed).toBe(true);
    advance(10_000);
    expect(limiter.check("a").allowed).toBe(true);
    advance(10_000);
    expect(limiter.check("a").allowed).toBe(true);
    advance(10_000);

    expect(limiter.check("a")).toEqual({
      allowed: false,
      retryAfterSeconds: 30,
    });
  });

  it("does not count blocked attempts against the window", () => {
    const { limiter, advance } = make(1, 60_000);
    limiter.check("a");
    advance(59_000);
    expect(limiter.check("a").allowed).toBe(false);
    advance(1_001);
    expect(limiter.check("a").allowed).toBe(true);
  });

  it("slides: old attempts age out one by one", () => {
    const { limiter, advance } = make(2, 60_000);
    limiter.check("a");
    advance(30_000);
    limiter.check("a");
    advance(31_000);
    expect(limiter.check("a").allowed).toBe(true);
    expect(limiter.check("a").allowed).toBe(false);
  });

  it("tracks keys separately and can reset one", () => {
    const { limiter } = make(1);
    limiter.check("a");
    expect(limiter.check("a").allowed).toBe(false);
    expect(limiter.check("b").allowed).toBe(true);

    limiter.reset("a");
    expect(limiter.check("a").allowed).toBe(true);
  });

  it("uses the real clock by default", () => {
    const limiter = createRateLimiter({ max: 1, windowMs: 60_000 });
    expect(limiter.check("a").allowed).toBe(true);
    expect(limiter.check("a").allowed).toBe(false);
  });

  it("sweeps keys whose attempts have all expired once the map grows large", () => {
    const { limiter, advance } = make(1, 1_000);
    for (let i = 0; i <= 10_000; i++) limiter.check(`key-${i}`);
    advance(2_000);

    // The sweep runs on this call; the stale keys are gone, so this one is allowed.
    expect(limiter.check("key-0").allowed).toBe(true);
    expect(limiter.check("key-0").allowed).toBe(false);
  });

  it("keeps recent keys during a sweep", () => {
    const { limiter, advance } = make(1, 10_000);
    for (let i = 0; i <= 10_000; i++) limiter.check(`key-${i}`);
    advance(1_000);

    limiter.check("another");
    expect(limiter.check("key-5").allowed).toBe(false);
  });
});
