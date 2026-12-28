import { CircleMarker, MapContainer, TileLayer, Tooltip } from "react-leaflet";
import { BASEMAP } from "../utils/basemap";
import { DEFAULTS, RADIUS, near } from "../utils/places";
import WindLayer from "./WindLayer";

const air = (aqi) => (aqi <= 50 ? "good" : aqi <= 100 ? "moderate" : aqi <= 150 ? "unhealthy for sensitive groups" : aqi <= 200 ? "unhealthy" : aqi <= 300 ? "very unhealthy" : "hazardous");

export default function PlaceReport({ place, data, onAlerts }) {
  const alerts = { ...DEFAULTS, ...place.alerts };
  const fires = near(data.fires, place), quakes = near(data.quakes, place), station = near(data.air, place)[0];
  const events = [
    ...fires.map((f) => ({ ...f, color: "#e8752a", text: `Fire, brightness ${Math.round(f.brightness)} K` })),
    ...quakes.map((q) => ({ ...q, color: "#9b87d5", text: `Earthquake M${q.magnitude.toFixed(1)}` })),
    ...(station ? [{ ...station, color: "#4ca8b5", text: `Air station, AQI ${station.aqi}` }] : []),
  ].sort((a, b) => a.km - b.km);
  const summary = [
    data.fires ? (fires.length ? `${fires.length} fire detections, nearest ${Math.round(fires[0].km)} km` : "no fires detected") : "fire data unavailable",
    data.quakes ? `${quakes.length} earthquakes in the past day` : "earthquake data unavailable",
    station ? `air ${air(station.aqi)}` : "no air reading",
  ].join(", ");

  const toggle = async () => {
    if (!alerts.on && window.Notification?.permission !== "granted") {
      if (!window.Notification || (await Notification.requestPermission()) !== "granted") return onAlerts(null);
    }
    onAlerts({ ...alerts, on: !alerts.on });
  };

  return (
    <div style={{ marginTop: 12 }}>
      <p>Within {RADIUS} km: {summary}.</p>
      <div style={{ height: 320, margin: "12px 0" }}>
        <MapContainer center={[place.lat, place.lon]} zoom={8} style={{ height: "100%", width: "100%" }}>
          <TileLayer {...BASEMAP} />
          <CircleMarker center={[place.lat, place.lon]} radius={8} color="#ffffff" />
          {events.slice(0, 300).map((e, i) => (
            <CircleMarker key={i} center={[e.latitude, e.longitude]} radius={5} color={e.color}>
              <Tooltip>{e.text}</Tooltip>
            </CircleMarker>
          ))}
          <WindLayer />
        </MapContainer>
      </div>
      <p>
        <button onClick={toggle}>{alerts.on ? "Turn alerts off" : "Turn alerts on"}</button>
        {[["aqi", "AQI above"], ["mag", "Quake at least M"], ["fireKm", "Fire within km"]].map(([key, label]) => (
          <label key={key} style={{ marginLeft: 12 }}>
            {label}{" "}
            <input type="number" min="0" value={alerts[key]} style={{ width: 64 }}
              onChange={(e) => onAlerts({ ...alerts, [key]: Number(e.target.value) })} />
          </label>
        ))}
      </p>
      <ul style={{ listStyle: "none", padding: 0, maxHeight: 220, overflowY: "auto" }}>
        {events.slice(0, 50).map((e, i) => <li key={i}>{Math.round(e.km)} km · {e.text}</li>)}
      </ul>
    </div>
  );
}
