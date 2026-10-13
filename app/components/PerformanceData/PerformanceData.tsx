"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "../../ui/AuthContext";
import { hasRole } from "../../ui/authNav";
import {
  PERFORMANCE_REPORT_EVENT,
  type PerformanceReport,
} from "../../lib/performance-reporter";
import InsightsIcon from "@mui/icons-material/Insights";
import MenuOpenIcon from "@mui/icons-material/MenuOpen";

import "./PerformanceData.css";

export type { PerformanceDataItem } from "../../lib/performance-reporter";

const MAX_REPORTS = 100;

export default function PerformanceData() {
  const pathname = usePathname();
  const { user } = useAuth();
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

  // Hooks above keep collecting while auth loads, so early reports aren't lost.
  if (!hasRole(user?.role, "admin")) return null;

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
            }, 30000);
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
          <span style={{ marginRight: "6px" }}>
            <InsightsIcon />
          </span>
          <span>
            <MenuOpenIcon />
          </span>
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
