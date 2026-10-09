"use client";

import { useEffect, useRef, type ReactNode } from "react";
import hljs from "highlight.js";

export default function HighlightCode({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ref.current?.querySelectorAll<HTMLElement>("pre code").forEach((block) => {
      if (!block.dataset.highlighted) hljs.highlightElement(block);
    });
  }, []);

  return (
    <div ref={ref} className="theme-a11y-dark">
      {children}
    </div>
  );
}
