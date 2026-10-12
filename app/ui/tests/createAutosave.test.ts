import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createAutosave, type AutosaveStatus } from "../createAutosave";

type Deferred = { resolve(): void; reject(error: Error): void };

let calls: number[];
let deferreds: Deferred[];
let statuses: [AutosaveStatus, unknown?][];

/** Each save stays pending until the test settles it. */
const save = vi.fn((value: number) => {
  calls.push(value);
  return new Promise<void>((resolve, reject) =>
    deferreds.push({ resolve, reject }),
  );
});

function make(debounceMs?: number) {
  return createAutosave<number>({
    save,
    onStatus: (status, error) => statuses.push([status, error]),
    debounceMs,
  });
}

const settle = async (index: number, error?: Error) => {
  if (error) deferreds[index].reject(error);
  else deferreds[index].resolve();
  await vi.advanceTimersByTimeAsync(0);
};

beforeEach(() => {
  vi.useFakeTimers();
  calls = [];
  deferreds = [];
  statuses = [];
  save.mockClear();
});
afterEach(() => vi.useRealTimers());

describe("createAutosave", () => {
  it("coalesces scheduled values into one save of the latest after the delay", async () => {
    const autosave = make(400);
    autosave.schedule(1);
    await vi.advanceTimersByTimeAsync(300);
    autosave.schedule(2);
    await vi.advanceTimersByTimeAsync(399);
    expect(calls).toEqual([]);

    await vi.advanceTimersByTimeAsync(1);
    expect(calls).toEqual([2]);

    await settle(0);
    expect(statuses.map(([status]) => status)).toEqual(["saving", "saved"]);
  });

  it("uses a 400 ms delay by default", async () => {
    const autosave = make();
    autosave.schedule(1);
    await vi.advanceTimersByTimeAsync(399);
    expect(calls).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(calls).toEqual([1]);
  });

  it("saveNow saves immediately and cancels a pending debounced value", async () => {
    const autosave = make(400);
    autosave.schedule(1);
    autosave.saveNow(2);
    expect(calls).toEqual([2]);
    await settle(0);

    await vi.advanceTimersByTimeAsync(1000);
    expect(calls).toEqual([2]);
  });

  it("never runs saves in parallel and sends only the latest queued value", async () => {
    const autosave = make();
    autosave.saveNow(1);
    autosave.saveNow(2);
    autosave.saveNow(3);
    expect(calls).toEqual([1]);

    await settle(0);
    expect(calls).toEqual([1, 3]);

    await settle(1);
    expect(statuses).toEqual([
      ["saving", undefined],
      ["saving", undefined],
      ["saved", undefined],
    ]);
  });

  it("reports a failure and clears it by retrying the failed value", async () => {
    const autosave = make();
    const failure = new Error("nope");
    autosave.saveNow(7);
    await settle(0, failure);
    expect(statuses.at(-1)).toEqual(["error", failure]);

    autosave.retry();
    expect(calls).toEqual([7, 7]);
    await settle(1);
    expect(statuses.at(-1)).toEqual(["saved", undefined]);

    autosave.retry();
    expect(calls).toEqual([7, 7]);
  });

  it("stays quiet about an old failure when a newer value is already queued", async () => {
    const autosave = make();
    autosave.saveNow(1);
    autosave.saveNow(2);
    await settle(0, new Error("old"));
    expect(statuses.map(([status]) => status)).toEqual(["saving", "saving"]);

    await settle(1);
    expect(statuses.at(-1)).toEqual(["saved", undefined]);
    autosave.retry();
    expect(calls).toEqual([1, 2]);
  });

  it("flush sends a pending debounced value, and is a no-op otherwise", async () => {
    const autosave = make(400);
    autosave.flush();
    expect(calls).toEqual([]);

    autosave.schedule(5);
    autosave.flush();
    expect(calls).toEqual([5]);
    await settle(0);

    await vi.advanceTimersByTimeAsync(1000);
    expect(calls).toEqual([5]);
  });
});
