import { useState } from "react";
import { near } from "../utils/places";

const id = (p) => `${p.lat},${p.lon}`;
const short = (p) => p.label.split(",")[0];
const METRICS = [
  ["Nearest AQI", "air", (r) => (r[0] ? `${r[0].aqi} (${Math.round(r[0].km)} km)` : "No station")],
  ["Main pollutant", "air", (r) => r[0]?.dominant_pollutant || "Not reported"],
  ["Fire detections", "fires", (r) => r.length],
  ["Nearest fire", "fires", (r) => (r[0] ? `${Math.round(r[0].km)} km` : "None")],
  ["Earthquakes, past day", "quakes", (r) => r.length],
  ["Strongest quake", "quakes", (r) => (r.length ? `M${Math.max(...r.map((q) => q.magnitude)).toFixed(1)}` : "None")],
];

export default function ComparePlaces({ places, data }) {
  const [picked, setPicked] = useState([]);
  const chosen = places.filter((p) => picked.includes(id(p)));
  const toggle = (key) => setPicked((list) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]));
  const cell = { padding: "8px 12px", borderBottom: "1px solid var(--border)", textAlign: "left" };

  return (
    <section style={{ margin: "16px 0" }}>
      <p style={{ color: "var(--text-muted)", marginBottom: 8 }}>
        Compare {chosen.length < 2 ? "· pick 2 or 3 places" : `· ${chosen.length} of 3 selected`}
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
        {places.map((p) => {
          const on = picked.includes(id(p));
          const full = !on && chosen.length >= 3;
          return (
            <button key={id(p)} onClick={() => toggle(id(p))} disabled={full} aria-pressed={on} title={p.label}
              style={{ font: "inherit", padding: "6px 14px", cursor: full ? "default" : "pointer", opacity: full ? 0.4 : 1,
                border: `1px solid ${on ? "var(--focus-ring)" : "var(--border-strong)"}`,
                color: on ? "var(--focus-ring)" : "var(--text-secondary)", background: "transparent" }}>
              {short(p)}
            </button>
          );
        })}
      </div>
      {chosen.length >= 2 && (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr><th style={cell}>Within 100 km</th>{chosen.map((p) => <th key={id(p)} style={cell} title={p.label}>{short(p)}</th>)}</tr>
            </thead>
            <tbody>
              {METRICS.map(([label, feed, format]) => (
                <tr key={label}>
                  <td style={cell}>{label}</td>
                  {chosen.map((p) => <td key={id(p)} style={cell}>{data[feed] ? format(near(data[feed], p)) : "Unavailable"}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
