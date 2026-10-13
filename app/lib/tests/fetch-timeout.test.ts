import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FetchTimeoutError, fetchWithTimeout } from "../fetch-timeout";

const fetchMock = vi.fn();

/** A fetch that never resolves but rejects with AbortError when aborted. */
function hangingFetch(_input: unknown, init?: RequestInit) {
  return new Promise<Response>((_resolve, reject) => {
    const abort = () => reject(new DOMException("aborted", "AbortError"));
    if (init?.signal?.aborted) abort();
    else init?.signal?.addEventListener("abort", abort);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("fetchWithTimeout", () => {
  it("is a plain fetch without a timeout", async () => {
    const response = { ok: true } as Response;
    fetchMock.mockResolvedValue(response);
    const init = { headers: { a: "b" } };

    expect(await fetchWithTimeout("/x", init, undefined)).toBe(response);
    expect(fetchMock).toHaveBeenCalledWith("/x", init);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("returns the response and clears the timer when it arrives in time", async () => {
    const response = { ok: true } as Response;
    fetchMock.mockResolvedValue(response);

    expect(await fetchWithTimeout("/x", { method: "POST" }, 1000)).toBe(
      response,
    );
    expect(vi.getTimerCount()).toBe(0);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: "POST" });
    expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(false);
  });

  it("aborts with a FetchTimeoutError when no response arrives in time", async () => {
    fetchMock.mockImplementation(hangingFetch);

    const pending = fetchWithTimeout("/x", undefined, 2000);
    const assertion = expect(pending).rejects.toThrow(
      "Request timed out after 2s",
    );
    await vi.advanceTimersByTimeAsync(2000);
    await assertion;
    await expect(pending).rejects.toBeInstanceOf(FetchTimeoutError);
  });

  it("rethrows other fetch errors unchanged", async () => {
    const failure = new TypeError("network down");
    fetchMock.mockRejectedValue(failure);

    await expect(fetchWithTimeout("/x", undefined, 1000)).rejects.toBe(failure);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("forwards a caller abort without reporting a timeout", async () => {
    fetchMock.mockImplementation(hangingFetch);
    const caller = new AbortController();

    const pending = fetchWithTimeout("/x", { signal: caller.signal }, 5000);
    const assertion = expect(pending).rejects.toMatchObject({
      name: "AbortError",
    });
    caller.abort();
    await assertion;
    expect(vi.getTimerCount()).toBe(0);
  });

  it("aborts immediately when the caller's signal is already aborted", async () => {
    fetchMock.mockImplementation(hangingFetch);
    const caller = new AbortController();
    caller.abort();

    await expect(
      fetchWithTimeout("/x", { signal: caller.signal }, 5000),
    ).rejects.toMatchObject({ name: "AbortError" });
  });
});
