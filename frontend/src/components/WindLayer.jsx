import { useEffect, useRef, useState } from "react";
import { LayerGroup, Marker, Tooltip, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";

// Arrows point the way the wind is blowing. Data: Open-Meteo (non-commercial use).
export default function WindLayer() {
  const map = useMap();
  const button = useRef(null);
  const [on, setOn] = useState(false);
  const [view, setView] = useState(0);
  const [winds, setWinds] = useState([]);
  const [failed, setFailed] = useState(false);
  useMapEvents({ moveend: () => setView((v) => v + 1) });
  useEffect(() => { L.DomEvent.disableClickPropagation(button.current); }, []);

  useEffect(() => {
    if (!on) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      const { x, y } = map.getSize();
      const points = [];
      for (let i = 1; i <= 6; i++)
        for (let j = 1; j <= 4; j++) {
          const p = map.containerPointToLatLng([(x * i) / 7, (y * j) / 5]).wrap();
          if (Math.abs(p.lat) <= 85) points.push(p);
        }
      const list = (k) => points.map((p) => p[k].toFixed(2)).join(",");
      fetch(`https://api.open-meteo.com/v1/forecast?latitude=${list("lat")}&longitude=${list("lng")}&current=wind_speed_10m,wind_direction_10m`, { signal: ctrl.signal })
        .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
        .then((d) => {
          setWinds([].concat(d).map((w, i) => ({ at: points[i], speed: w.current.wind_speed_10m, from: w.current.wind_direction_10m })));
          setFailed(false);
        })
        .catch((e) => { if (e.name !== "AbortError") { setWinds([]); setFailed(true); } });
    }, 600);
    return () => { clearTimeout(timer); ctrl.abort(); };
  }, [on, view, map]);

  return (
    <>
      <button ref={button} onClick={() => setOn(!on)} aria-pressed={on}
        style={{ position: "absolute", left: 10, bottom: 10, zIndex: 1000, padding: "4px 10px", cursor: "pointer",
          background: "#090a0d", border: "1px solid #34373d", color: on ? "#f0f0f0" : "#a0a3a8" }}>
        {on && failed ? "Wind unavailable" : `Wind ${on ? "on" : "off"}`}
      </button>
      {on && (
        <LayerGroup>
          {winds.map((w, i) => (
            <Marker key={i} position={w.at} icon={L.divIcon({ className: "", iconSize: [20, 20],
              html: `<div style="color:#cfe8ff;font-size:20px;line-height:20px;text-align:center;transform:rotate(${w.from + 180}deg)">↑</div>` })}>
              <Tooltip>{Math.round(w.speed)} km/h</Tooltip>
            </Marker>
          ))}
        </LayerGroup>
      )}
    </>
  );
}
