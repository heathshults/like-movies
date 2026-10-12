export type AutosaveStatus = "idle" | "saving" | "saved" | "error";

export interface Autosave<T> {
  /** Debounced: saves the latest value once calls stop for `debounceMs`. */
  schedule(value: T): void;
  saveNow(value: T): void;
  /** Saves a pending debounced value right away (e.g. when leaving the page). */
  flush(): void;
  /** Re-sends the value of the last failed save. */
  retry(): void;
}

/**
 * Debounced autosave that never runs two saves at once: while one is in flight,
 * newer values replace each other and only the latest is sent next.
 */
export function createAutosave<T>({
  save,
  onStatus,
  debounceMs = 400,
}: {
  save: (value: T) => Promise<void>;
  onStatus: (status: AutosaveStatus, error?: unknown) => void;
  debounceMs?: number;
}): Autosave<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let debounced: { value: T } | undefined;
  let waiting: { value: T } | undefined;
  let lastFailed: { value: T } | undefined;
  let running = false;

  async function run() {
    if (running) return;
    running = true;
    try {
      while (waiting) {
        const { value } = waiting;
        waiting = undefined;
        onStatus("saving");
        try {
          // Saves must run one at a time, so each is awaited before the next.
          await save(value);
          lastFailed = undefined;
          if (!waiting) onStatus("saved");
        } catch (error) {
          lastFailed = { value };
          if (!waiting) onStatus("error", error);
        }
      }
    } finally {
      running = false;
    }
  }

  function enqueue(value: T) {
    waiting = { value };
    void run();
  }

  function cancelDebounce() {
    clearTimeout(timer);
    timer = undefined;
    debounced = undefined;
  }

  return {
    schedule(value) {
      clearTimeout(timer);
      debounced = { value };
      timer = setTimeout(() => {
        cancelDebounce();
        enqueue(value);
      }, debounceMs);
    },
    saveNow(value) {
      cancelDebounce();
      enqueue(value);
    },
    flush() {
      const pending = debounced;
      cancelDebounce();
      if (pending) enqueue(pending.value);
    },
    retry() {
      if (lastFailed) enqueue(lastFailed.value);
    },
  };
}
