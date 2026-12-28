import { useEffect } from "react";
import api from "../services/api";
import { readPlaces, triggered } from "./places";

export const loadFeeds = async () => {
  const get = (url) => api.get(url).then((r) => r.data).catch(() => null);
  const [fires, quakes, air] = await Promise.all([get("/fires/map"), get("/earthquakes/map"), get("/air-quality/map")]);
  return { fires, quakes, air };
};

const SEEN = "terrapulse.seen";

// Runs on every tab while the site is open.
export function usePlaceAlerts() {
  useEffect(() => {
    const check = async () => {
      if (window.Notification?.permission !== "granted") return;
      const places = readPlaces().filter((p) => p.alerts?.on);
      if (!places.length) return;
      const data = await loadFeeds();
      try {
        const seen = new Set(JSON.parse(localStorage.getItem(SEEN)) || []);
        for (const place of places) {
          const fresh = triggered(data, place).filter((e) => !seen.has(place.label + e.id));
          for (const type of new Set(fresh.map((e) => e.type))) {
            const events = fresh.filter((e) => e.type === type);
            const extra = events.length > 1 ? ` (+${events.length - 1} more)` : "";
            new Notification(`${type} alert: ${place.label}`, { body: events[0].text + extra });
            events.forEach((e) => seen.add(place.label + e.id));
          }
        }
        localStorage.setItem(SEEN, JSON.stringify([...seen].slice(-3000)));
      } catch { /* notifications or storage unavailable */ }
    };
    check();
    const id = setInterval(check, 5 * 60000);
    window.addEventListener("places-changed", check);
    return () => { clearInterval(id); window.removeEventListener("places-changed", check); };
  }, []);
}
