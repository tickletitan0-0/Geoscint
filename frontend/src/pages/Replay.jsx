import { useEffect, useState } from "react";
import { CircleMarker, MapContainer, TileLayer, Tooltip } from "react-leaflet";
import api from "../services/api";
import { BASEMAP } from "../utils/basemap";

const HOUR = 3600000;
const WINDOW = 12 * HOUR;

export default function Replay() {
  const [hours, setHours] = useState(168);
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [cursor, setCursor] = useState(0);
  const [range, setRange] = useState([0, 0]);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    let active = true;
    setData(null);
    setPlaying(false);
    api.get(`/replay?hours=${hours}`)
      .then((r) => {
        if (!active) return;
        const times = [...r.data.fire, ...r.data.quake].map((e) => e.t);
        const end = Date.now();
        const start = times.reduce((min, t) => Math.min(min, t), end);
        setData(r.data);
        setRange([start, end]);
        setCursor(end);
        setError(false);
      })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [hours]);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setCursor((c) => Math.min(c + HOUR, range[1])), 250);
    return () => clearInterval(id);
  }, [playing, range]);

  useEffect(() => { if (cursor >= range[1]) setPlaying(false); }, [cursor, range]);

  const play = () => {
    if (!playing && cursor >= range[1]) setCursor(range[0]);
    setPlaying(!playing);
  };

  const visible = (list) => (list || []).filter((e) => e.t <= cursor && e.t > cursor - WINDOW);
  const fires = visible(data?.fire), quakes = visible(data?.quake);
  const empty = data && data.fire.length + data.quake.length === 0;

  return (
    <div className="dashboard-container">
      <div>
        <div className="dashboard">
          <div className="hero">
            <h1>Replay</h1>
            <p>Fires and earthquakes over time.</p>
          </div>
          {error && <p>Could not load replay data.</p>}
          {!error && !data && <p>Loading…</p>}
          {empty && <p>Nothing recorded yet. Events appear after the backend fetches them.</p>}
          {data && !empty && (
            <>
              <p>
                <button onClick={play} style={{ marginRight: 12 }}>{playing ? "Pause" : "Play"}</button>
                {[["24h", 24], ["7d", 168]].map(([label, value]) => (
                  <button key={label} onClick={() => setHours(value)} aria-pressed={hours === value} style={{ marginRight: 6 }}>{label}</button>
                ))}
                <span style={{ marginLeft: 12 }}>
                  12 h to {new Date(cursor).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                  {" · "}{fires.length.toLocaleString()} fires · {quakes.length} quakes
                </span>
              </p>
              <input type="range" aria-label="Time" min={range[0]} max={range[1]} value={cursor} style={{ width: "100%" }}
                onChange={(e) => { setPlaying(false); setCursor(Number(e.target.value)); }} />
              <div style={{ height: "62vh", minHeight: 360 }}>
                <MapContainer center={[20, 0]} zoom={2} minZoom={2} preferCanvas style={{ height: "100%", width: "100%" }}>
                  <TileLayer {...BASEMAP} />
                  {fires.map((f) => (
                    <CircleMarker key={`f${f.t},${f.lat},${f.lon}`} center={[f.lat, f.lon]} radius={3} pathOptions={{ color: "#e8752a", weight: 1 }} />
                  ))}
                  {quakes.map((q) => (
                    <CircleMarker key={`q${q.t},${q.lat},${q.lon}`} center={[q.lat, q.lon]} radius={Math.max(3, q.v * 2)} pathOptions={{ color: "#9b87d5", weight: 1 }}>
                      <Tooltip>M{q.v.toFixed(1)}</Tooltip>
                    </CircleMarker>
                  ))}
                </MapContainer>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
