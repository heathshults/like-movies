"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import {
  PERFORMANCE_REPORT_EVENT,
  type PerformanceReport,
} from "../../lib/performance-reporter";

import "./PerformanceData.css";

export type { PerformanceDataItem } from "../../lib/performance-reporter";

const MAX_REPORTS = 100;

export default function PerformanceData() {
  const pathname = usePathname();
  const [reports, setReports] = React.useState<PerformanceReport[]>([]);

  React.useEffect(() => {
    const handleReport = (event: Event) => {
      const { detail } = event as CustomEvent<PerformanceReport>;
      setReports((current) => [...current, detail].slice(-MAX_REPORTS));
    };

    window.addEventListener(PERFORMANCE_REPORT_EVENT, handleReport);
    return () =>
      window.removeEventListener(PERFORMANCE_REPORT_EVENT, handleReport);
  }, []);

  const visibleReports = reports.filter(
    (report) => report.pathname === pathname,
  );
  const statsBoxRef = React.useRef<HTMLDivElement>(null);

  return (
    <div className="performance-data-container visi" ref={statsBoxRef}>
      <div
        style={{
          justifyContent: "space-between",
          display: "flex",
          alignItems: "center",
        }}
      >
        <span className="title">Performance Stats</span>
        <button
          onClick={() => {
            statsBoxRef.current?.classList.toggle("visi");
            setTimeout(() => {
              statsBoxRef.current?.classList.toggle("visi");
            }, 10000);
          }}
          style={{
            backgroundColor: "#00000000",
            color: "#62ffa9c4",
            border: "none",
            borderRadius: "4px",
            padding: "0.25rem 0.5rem",
            cursor: "pointer",
          }}
        >
          Stats
        </button>
      </div>
      <ul
        className="gridContainer"
        style={{ listStyle: "none", margin: 0, padding: 0 }}
      >
        {visibleReports.map((item, index) => (
          <li className="performance-row" key={`${item.name}-${index}`}>
            <span>
              <span style={{ color: "#3ebffbb4" }}>Function: </span>
              {item.name}
              {item.params &&
                Object.entries(item.params).map(([key, value]) => (
                  <span className="performance-param" key={key}>
                    {key}: {value}
                  </span>
                ))}
            </span>
            <span>{Math.round(item.duration)} ms</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
