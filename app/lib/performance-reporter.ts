"use client";

export type PerformanceParams = Record<string, string | number>;

export interface PerformanceDataItem {
  name: string;
  duration: number;
  params?: PerformanceParams;
}

export interface PerformanceReport extends PerformanceDataItem {
  pathname: string;
}

export const PERFORMANCE_REPORT_EVENT = "cosmos-api:performance-report";

declare global {
  var reportPerformance: (
    name: string,
    duration: number,
    params?: PerformanceParams,
  ) => void;
}

const reportPerformanceFn = Object.freeze(
  (name: string, duration: number, params?: PerformanceParams) => {
    if (typeof window === "undefined" || !name.trim()) return;
    if (!Number.isFinite(duration) || duration < 0) return;

    const detail: PerformanceReport = Object.freeze({
      name: name.trim(),
      duration,
      ...(params && { params: Object.freeze({ ...params }) }),
      pathname: window.location.pathname,
    });
    window.dispatchEvent(
      new CustomEvent<PerformanceReport>(PERFORMANCE_REPORT_EVENT, { detail }),
    );
  },
);

if (!Object.hasOwn(globalThis, "reportPerformance")) {
  Object.defineProperty(globalThis, "reportPerformance", {
    value: reportPerformanceFn,
    enumerable: false,
    writable: false,
    configurable: false,
  });
}
