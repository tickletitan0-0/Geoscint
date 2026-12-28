import { useEffect, useState } from "react";
import api from "../services/api";
import { LocationSearch, distanceKm, SEARCH_RADIUS_KM } from "../components/FireMap";
import ComparePlaces from "../components/ComparePlaces";
import PlaceReport from "../components/PlaceReport";
import { STORE, readPlaces } from "../utils/places";

const FEEDS = { fires: "/fires/map", quakes: "/earthquakes/map", air: "/air-quality/map" };
const SOURCES = { fires: "fires", quakes: "earthquakes", air: "air-quality" };

export default function SavedPlaces() {
  const [places, setPlaces] = useState(readPlaces);
  const [data, setData] = useState({});
  const [stale, setStale] = useState({});
  const [open, setOpen] = useState(null);
  const [blocked, setBlocked] = useState(false);

  // null means the browser refused notification permission.
  const setAlerts = (place, alerts) => {
    setBlocked(!alerts);
    if (alerts) setPlaces((list) => list.map((p) => (p.lat === place.lat && p.lon === place.lon ? { ...p, alerts } : p)));
  };

  useEffect(() => {
    try { localStorage.setItem(STORE, JSON.stringify(places)); } catch { /* storage blocked */ }
    window.dispatchEvent(new Event("places-changed"));
  }, [places]);

  useEffect(() => {
    let active = true;
    const load = () =>
      Object.entries(FEEDS).forEach(([key, url]) => {
        api.get(url)
          .then((r) => { if (active) setData((d) => ({ ...d, [key]: r.data })); })
          .catch(() => { if (active) setData((d) => ({ ...d, [key]: null })); });
        api.get(`/status/${SOURCES[key]}`)
          .then((r) => { if (active) setStale((s) => ({ ...s, [key]: r.data.stale })); })
          .catch(() => { if (active) setStale((s) => ({ ...s, [key]: true })); });
      });
    load();
    const id = setInterval(load, 60000);
    return () => { active = false; clearInterval(id); };
  }, []);

  const add = (place) =>
    setPlaces((list) =>
      list.some((p) => p.lat === place.lat && p.lon === place.lon) ? list : [...list, place]);

  const summary = (place, key) => {
    if (data[key] === undefined) return "Loading…";
    if (data[key] === null) return "Unavailable";
    const near = data[key]
      .map((r) => ({ ...r, km: distanceKm(place.lat, place.lon, r.latitude, r.longitude) }))
      .filter((r) => r.km <= SEARCH_RADIUS_KM);
    let text;
    if (key === "fires") text = `${near.length} detections`;
    else if (key === "quakes")
      text = near.length
        ? `${near.length}, strongest M${Math.max(...near.map((r) => r.magnitude)).toFixed(1)}`
        : "None";
    else {
      const closest = near.sort((a, b) => a.km - b.km)[0];
      text = closest ? `AQI ${closest.aqi} (${Math.round(closest.km)} km away)` : "No station nearby";
    }
    return stale[key] ? `${text} ⚠ may be out of date` : text;
  };

  return (
    <div className="dashboard-container">
      <div>
        <div className="dashboard">
          <div className="hero">
            <h1>Saved places</h1>
            <p>Conditions within {SEARCH_RADIUS_KM} km. Saved in this browser only.</p>
          </div>
          <LocationSearch onSelect={add} onClear={() => {}} activeLocation={null} placeholder="Search a place to save it…" />
          {places.length === 0 && <p>No saved places yet.</p>}
          {places.length >= 2 && <ComparePlaces places={places} data={data} />}
          {places.map((place) => (
            <section key={`${place.lat},${place.lon}`} style={{ borderBottom: "1px solid var(--border)", padding: "16px 0" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                <h2 style={{ fontSize: "1rem" }}>{place.label}</h2>
                <button
                  onClick={() => setPlaces((list) => list.filter((p) => p !== place))}
                  style={{ background: "none", border: 0, color: "var(--text-muted)", cursor: "pointer", font: "inherit" }}
                >
                  Remove
                </button>
              </div>
              <button onClick={() => setOpen(open === `${place.lat},${place.lon}` ? null : `${place.lat},${place.lon}`)}>
                {open === `${place.lat},${place.lon}` ? "Hide report" : "View report and alerts"}
              </button>
              <p>Fires: {summary(place, "fires")}</p>
              <p>Earthquakes (past day): {summary(place, "quakes")}</p>
              <p>Air quality: {summary(place, "air")}</p>
              {open === `${place.lat},${place.lon}` && (
                <>
                  {blocked && <p>Notifications are blocked or unsupported in this browser.</p>}
                  <PlaceReport place={place} data={data} onAlerts={(a) => setAlerts(place, a)} />
                </>
              )}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
