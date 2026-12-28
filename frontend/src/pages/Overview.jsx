import { useEffect, useState } from "react";
import { CircleMarker, MapContainer, TileLayer, Tooltip } from "react-leaflet";
import { loadFeeds } from "../utils/alerts";
import { BASEMAP } from "../utils/basemap";
import WindLayer from "../components/WindLayer";

const MAX_FIRES = 5000;
const aqiColor = (a) => (a <= 50 ? "#62a98a" : a <= 100 ? "#c7a94b" : a <= 150 ? "#e8752a" : a <= 200 ? "#d85757" : a <= 300 ? "#9b5fc0" : "#8b1e3f");
const LAYERS = [
  { key: "air", label: "Air quality", color: () => "#4ca8b5", fill: (s) => aqiColor(s.aqi), radius: () => 5, text: (s) => `${s.station_name || "Station"}: AQI ${s.aqi}` },
  { key: "fires", label: "Fires", color: () => "#e8752a", fill: () => "#e8752a", radius: () => 3, text: (f) => `Fire, ${Math.round(f.brightness)} K` },
  { key: "quakes", label: "Earthquakes", color: () => "#9b87d5", fill: () => "#9b87d5", radius: (q) => Math.max(3, q.magnitude * 2), text: (q) => `M${q.magnitude.toFixed(1)} ${q.place || ""}` },
];

export default function Overview() {
  const [data, setData] = useState({});
  const [shown, setShown] = useState({ air: true, fires: true, quakes: true });

  useEffect(() => {
    let active = true;
    const load = () => loadFeeds().then((d) => { if (active) setData(d); });
    load();
    const id = setInterval(load, 5 * 60000);
    return () => { active = false; clearInterval(id); };
  }, []);

  const rows = (key) => {
    const list = data[key] || [];
    return key === "fires" && list.length > MAX_FIRES
      ? [...list].sort((a, b) => b.brightness - a.brightness).slice(0, MAX_FIRES)
      : list;
  };

  return (
    <div className="dashboard-container">
      <div>
        <div className="dashboard">
          <div className="hero">
            <h1>Overview</h1>
            <p>Fires, earthquakes and air quality on one map.</p>
          </div>
          <p>
            {LAYERS.map((l) => (
              <label key={l.key} style={{ marginRight: 18, color: l.color(), cursor: "pointer" }}>
                <input type="checkbox" checked={shown[l.key]} onChange={() => setShown((s) => ({ ...s, [l.key]: !s[l.key] }))} />{" "}
                {l.label} {data[l.key] === null ? "(unavailable)" : data[l.key] ? `(${data[l.key].length.toLocaleString()})` : "(loading)"}
              </label>
            ))}
          </p>
          {data.fires?.length > MAX_FIRES && <p>Showing the {MAX_FIRES.toLocaleString()} brightest fire detections.</p>}
          <div style={{ height: "65vh", minHeight: 360 }}>
            <MapContainer center={[20, 0]} zoom={2} minZoom={2} preferCanvas style={{ height: "100%", width: "100%" }}>
              <TileLayer {...BASEMAP} />
              {LAYERS.filter((l) => shown[l.key]).flatMap((l) =>
                rows(l.key).map((r, i) => (
                  <CircleMarker key={`${l.key}${i}`} center={[r.latitude, r.longitude]} radius={l.radius(r)}
                    pathOptions={{ color: l.fill(r), weight: 1, fillOpacity: 0.7 }}>
                    <Tooltip>{l.text(r)}</Tooltip>
                  </CircleMarker>
                )))}
              <WindLayer />
            </MapContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
