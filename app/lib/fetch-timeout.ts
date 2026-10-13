export class FetchTimeoutError extends Error {
  override name = "FetchTimeoutError";

  constructor(timeoutMs: number) {
    super(`Request timed out after ${timeoutMs / 1000}s`);
  }
}

/**
 * Aborts when no response arrives within `timeoutMs` of the call. The timer stops
 * once headers arrive, so reading a slow body is not limited. Without a timeout
 * this is a plain fetch.
 */
export async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit | undefined,
  timeoutMs: number | undefined,
): Promise<Response> {
  if (!timeoutMs) return fetch(input, init);

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const callerSignal = init?.signal;
  const forwardAbort = () => controller.abort();
  if (callerSignal?.aborted) controller.abort();
  else callerSignal?.addEventListener("abort", forwardAbort, { once: true });

  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } catch (error) {
    if (timedOut) throw new FetchTimeoutError(timeoutMs);
    throw error;
  } finally {
    clearTimeout(timer);
    callerSignal?.removeEventListener("abort", forwardAbort);
  }
}
