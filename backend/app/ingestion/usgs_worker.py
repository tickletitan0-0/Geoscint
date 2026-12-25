import requests
from sqlalchemy import delete, insert

from app.database import SessionLocal
from app.models.earthquake import Earthquake

REQUEST_TIMEOUT = (5, 30)


class USGSWorker:
    def fetch(self):
        url = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson"
        response = requests.get(url, timeout=REQUEST_TIMEOUT)
        response.raise_for_status()
        return response.json()

    def transform(self, data):
        earthquakes = []
        for feature in data.get("features", []):
            try:
                props = feature.get("properties") or {}
                geometry = feature.get("geometry") or {}
                coords = geometry.get("coordinates") or []
                if len(coords) < 3:
                    continue
                earthquakes.append({
                    "magnitude": float(props.get("mag") or 0),
                    "depth": float(coords[2]),
                    "latitude": float(coords[1]),
                    "longitude": float(coords[0]),
                    "place": props.get("place"),
                    "usgs_time": str(props.get("time")),
                    "usgs_id": feature.get("id"),
                    "tsunami": int(props.get("tsunami") or 0),
                    "significance": int(props.get("sig") or 0),
                })
            except (AttributeError, TypeError, ValueError):
                continue
        return earthquakes

    def store(self, earthquakes):
        if not earthquakes:
            print("No earthquake data, keeping existing records.")
            return
        with SessionLocal.begin() as db:
            db.execute(delete(Earthquake))
            db.execute(insert(Earthquake), earthquakes)
        print(f"Inserted {len(earthquakes)} earthquakes")

    def run(self):
        earthquakes = self.transform(self.fetch())
        print(f"Fetched {len(earthquakes)} earthquakes")
        self.store(earthquakes)


if __name__ == "__main__":
    USGSWorker().run()
