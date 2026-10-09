import { Component, type ErrorInfo, type ReactNode } from "react";
import "./ErrorBoundary.css";

// ---------------------------------------------------------------------------
// Stack trace helpers
// ---------------------------------------------------------------------------

/**
 * Parses the first meaningful file + line reference out of a JS stack trace
 * string. Returns a human-readable string such as "src/app/App.tsx:42" or
 * null when no match is found.
 *
 * Handles both V8-style (`at Foo (file:///…/App.tsx:42:10)`) and
 * Firefox-style (`Foo@http://localhost/App.tsx:42:10`) frames.
 *
 * Exported as `parseFirstFileLocationForTest` so unit tests can verify
 * the parsing logic directly without rendering the component.
 */
export const parseFirstFileLocationForTest = (stack: string): string | null => {
  const lines = stack.split("\n");

  for (const line of lines) {
    // V8:  at ComponentName (http://localhost:3000/src/App.tsx:42:10)
    // V8:  at http://localhost:3000/src/App.tsx:42:10
    const v8Match =
      /\(([^()] *):(\d+):\d+\)/.exec(line) ??
      new RegExp(/at (.+):(\d+):\d+/).exec(line);
    if (v8Match) {
      const raw = v8Match[1];
      const lineNum = v8Match[2];
      const relative = toRelativePath(raw);
      if (relative) {
        return `${relative}:${lineNum}`;
      }
    }

    // Firefox: ComponentName@http://localhost:3000/src/App.tsx:42:10
    const ffMatch = /\(([^()] *):(\d+):\d+\)/.exec(line);
    if (ffMatch) {
      const raw = ffMatch[1];
      const lineNum = ffMatch[2];
      const relative = toRelativePath(raw);
      if (relative) {
        return `${relative}:${lineNum}`;
      }
    }
  }

  return null;
};

/**
 * Strips the origin + leading slash from a URL so we only show the
 * workspace-relative path, e.g. "src/app/App.tsx".
 */
const toRelativePath = (raw: string): string | null => {
  try {
    // Handle full URLs (http://localhost:3000/src/…)
    if (raw.startsWith("http://") || raw.startsWith("https://")) {
      const url = new URL(raw);
      return url.pathname.replace(/^\//, "");
    }
    // Handle file:// URLs
    if (raw.startsWith("file://")) {
      const url = new URL(raw);
      return url.pathname.replace(/^\//, "");
    }
    // Already a relative/absolute path
    if (raw.includes("/") || raw.includes("\\")) {
      return raw.replace(/.*\/(src\/)/, "src/");
    }
    return null;
  } catch {
    return null;
  }
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export interface ErrorBoundaryProps {
  /** Content to protect. */
  children: ReactNode;
  /**
   * Optional custom fallback rendered in production instead of the default
   * "We've encountered an error" message.
   */
  productionFallback?: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

/**
 * Catches unhandled React render errors and displays:
 * - **Development**: collapsible error details panel with message, file
 *   location, full stack trace, and React component tree.
 * - **Production**: a generic "We've encountered an error. Please try again."
 *   message — no internal details are exposed to end users.
 *
 * Usage:
 * ```tsx
 * <ErrorBoundary>
 *   <MyComponent />
 * </ErrorBoundary>
 * ```
 */
// eslint-disable-next-line import/no-default-export
export default class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  override state: ErrorBoundaryState = {
    hasError: false,
    error: null,
    errorInfo: null,
  };

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    this.setState({ errorInfo });
  }

  render(): ReactNode {
    const { hasError, error, errorInfo } = this.state;
    const { children, productionFallback } = this.props;

    if (!hasError) {
      return children;
    }

    if (process.env.NODE_ENV === "production") {
      return (
        productionFallback ?? (
          <div className={"container"} role="alert">
            <p className={"productionMessage"}>
              We&apos;ve encountered an error. Please try again.
            </p>
          </div>
        )
      );
    }

    // Dev-only: full diagnostics panel
    const location = parseFirstFileLocationForTest(error?.stack ?? "");

    return (
      <div className="container" role="alert" data-testid="error-boundary-dev">
        <div className="devHeader">
          <span className="badge">Unhandled Error</span>
          {location && (
            <span className="location" title="First stack frame">
              {location}
            </span>
          )}
        </div>

        <p className="errorMessage" data-testid="error-boundary-message">
          <strong>{error?.name ?? "Error"}:</strong>{" "}
          {error?.message ?? "An unknown error occurred."}
        </p>

        <details className="details" open>
          <summary className="summary">Stack trace</summary>
          <pre className="stack">{error?.stack}</pre>
        </details>

        {errorInfo?.componentStack && (
          <details className="details">
            <summary className="summary">React component tree</summary>
            <pre className="stack">{errorInfo.componentStack}</pre>
          </details>
        )}
      </div>
    );
  }
}
