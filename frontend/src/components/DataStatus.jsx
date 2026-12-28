import { useEffect, useState } from "react";
import api from "../services/api";

const RANGES = [["24h", 24], ["7d", 168], ["30d", 720]];
const LABELS = { fires: "Fire detections", earthquakes: "Earthquakes (past day)", "air-quality": "Stations reporting" };
const when = (t) => new Date(t).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default function DataStatus({ source }) {
  const [hours, setHours] = useState(24);
  const [status, setStatus] = useState(null);
  const [points, setPoints] = useState([]);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let active = true;
    const load = () =>
      Promise.all([api.get(`/status/${source}`), api.get(`/history/${source}?hours=${hours}`)])
        .then(([s, h]) => { if (active) { setStatus(s.data); setPoints(h.data); setOffline(false); } })
        .catch(() => { if (active) setOffline(true); });
    load();
    const id = setInterval(load, 60000);
    return () => { active = false; clearInterval(id); };
  }, [source, hours]);

  const warn = offline || status?.stale || status?.error;
  const counts = points.map((p) => p.count);
  const min = Math.min(...counts), max = Math.max(...counts);
  const start = new Date(points[0]?.time).getTime();
  const span = new Date(points.at(-1)?.time).getTime() - start || 1;
  const line = points
    .map((p) => `${((new Date(p.time) - start) / span) * 600},${max === min ? 30 : 56 - ((p.count - min) / (max - min)) * 52}`)
    .join(" ");

  return (
    <section style={{ margin: "0 0 24px", fontSize: "0.75rem", color: "var(--text-secondary)" }}>
      <p role="status" style={{ color: warn ? "var(--accent-yellow)" : undefined }}>
        {offline ? "Can’t reach the server"
          : !status ? "Checking data…"
          : status.last_success ? `${warn ? "⚠ Data may be out of date. " : ""}Source updated ${when(status.last_success)}`
          : "⚠ No successful update recorded yet"}
        {status?.error && ` · ${status.error}`}
      </p>
      <div style={{ display: "flex", justifyContent: "space-between", margin: "10px 0 4px" }}>
        <span>{LABELS[source]}{counts.length > 0 && ` · low ${min.toLocaleString()} · high ${max.toLocaleString()}`}</span>
        <span>
          {RANGES.map(([label, value]) => (
            <button key={label} onClick={() => setHours(value)} aria-pressed={hours === value}
              style={{ background: "none", border: 0, cursor: "pointer", font: "inherit", marginLeft: 10,
                color: hours === value ? "var(--focus-ring)" : "var(--text-muted)" }}>
              {label}
            </button>
          ))}
        </span>
      </div>
      {points.length > 1 ? (
        <svg viewBox="0 0 600 60" preserveAspectRatio="none" width="100%" height="60" role="img" aria-label={`${LABELS[source]} over time`}>
          <polyline points={line} fill="none" stroke="var(--focus-ring)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        </svg>
      ) : (
        <p>History appears after two successful updates.</p>
      )}
    </section>
  );
}
