const R = 6371, rad = (d) => (d * Math.PI) / 180;
export const km = (a, b, c, d) =>
  2 * R * Math.asin(Math.sqrt(Math.sin(rad(c - a) / 2) ** 2 + Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(rad(d - b) / 2) ** 2));

export const STORE = "terrapulse.places";
export const RADIUS = 100;
export const DEFAULTS = { on: false, aqi: 150, mag: 4, fireKm: 50 };

export const readPlaces = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
};

export const near = (rows, place, radius = RADIUS) =>
  (rows || [])
    .map((r) => ({ ...r, km: km(place.lat, place.lon, r.latitude, r.longitude) }))
    .filter((r) => r.km <= radius)
    .sort((a, b) => a.km - b.km);

// Every event currently over the place's thresholds, each with a stable id.
export const triggered = (data, place) => {
  const t = { ...DEFAULTS, ...place.alerts };
  const day = new Date().toDateString();
  return [
    ...near(data.fires, place, t.fireKm).map((f) => ({ type: "Fire", id: `f${f.latitude},${f.longitude},${f.acquisition_date}${f.acquisition_time}`, text: `Fire detected ${Math.round(f.km)} km away` })),
    ...near(data.quakes, place).filter((q) => q.magnitude >= t.mag).map((q) => ({ type: "Earthquake", id: `q${q.usgs_time},${q.latitude}`, text: `M${q.magnitude.toFixed(1)} quake ${Math.round(q.km)} km away` })),
    ...near(data.air, place).slice(0, 1).filter((s) => s.aqi > t.aqi).map((s) => ({ type: "Air", id: `a${s.latitude},${s.longitude},${day}`, text: `AQI ${s.aqi}, ${Math.round(s.km)} km away` })),
  ];
};
