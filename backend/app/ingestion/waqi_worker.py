import os
from concurrent.futures import ThreadPoolExecutor

import requests
from dotenv import load_dotenv
from sqlalchemy import delete, insert

from app.database import SessionLocal
from app.models.air_quality import AirQuality

load_dotenv()
API_KEY = os.getenv("WAQI_API_KEY")
WORLD_BOUNDS = "-90,-180,90,180"
TOP_N_DETAILED = 15
MAX_DETAIL_WORKERS = 8
REQUEST_TIMEOUT = (5, 30)


class WAQIWorker:
    def fetch_bounds(self):
        url = f"https://api.waqi.info/map/bounds/?latlng={WORLD_BOUNDS}&token={API_KEY}"
        response = requests.get(url, timeout=REQUEST_TIMEOUT)
        response.raise_for_status()
        payload = response.json()
        if payload.get("status") != "ok":
            raise RuntimeError(f"WAQI bounds request failed: {payload}")
        return payload.get("data", [])

    def fetch_station_detail(self, station_uid):
        url = f"https://api.waqi.info/feed/@{station_uid}/?token={API_KEY}"
        try:
            response = requests.get(url, timeout=REQUEST_TIMEOUT)
            response.raise_for_status()
            payload = response.json()
        except (requests.RequestException, ValueError):
            return None
        if payload.get("status") != "ok":
            return None
        return payload.get("data")

    def transform(self, raw_stations):
        stations = {}
        for entry in raw_stations:
            try:
                aqi_raw = entry.get("aqi")
                if aqi_raw in (None, "-", ""):
                    continue
                uid = int(entry["uid"])
                station_info = entry.get("station") or {}
                stations[uid] = {
                    "station_uid": uid,
                    "station_name": station_info.get("name"),
                    "latitude": float(entry["lat"]),
                    "longitude": float(entry["lon"]),
                    "aqi": int(float(aqi_raw)),
                    "station_time": station_info.get("time"),
                }
            except (AttributeError, KeyError, TypeError, ValueError):
                continue
        return list(stations.values())

    def attach_pollutant_detail(self, stations):
        worst = sorted(stations, key=lambda station: station["aqi"], reverse=True)[:TOP_N_DETAILED]
        if not worst:
            return stations
        with ThreadPoolExecutor(max_workers=min(MAX_DETAIL_WORKERS, len(worst))) as executor:
            details = executor.map(
                self.fetch_station_detail,
                [station["station_uid"] for station in worst],
            )
            for station, detail in zip(worst, details):
                if not detail:
                    continue
                iaqi = detail.get("iaqi", {})
                station["pm25"] = (iaqi.get("pm25") or {}).get("v")
                station["pm10"] = (iaqi.get("pm10") or {}).get("v")
                station["o3"] = (iaqi.get("o3") or {}).get("v")
                station["no2"] = (iaqi.get("no2") or {}).get("v")
                station["so2"] = (iaqi.get("so2") or {}).get("v")
                station["co"] = (iaqi.get("co") or {}).get("v")
                station["dominant_pollutant"] = detail.get("dominentpol")
        return stations

    def store(self, stations):
        if not stations:
            print("No air quality data, keeping existing records.")
            return
        with SessionLocal.begin() as db:
            db.execute(delete(AirQuality))
            db.execute(insert(AirQuality), stations)
        print(f"Inserted {len(stations)} air quality stations")

    def run(self):
        if not API_KEY:
            print("WAQI_API_KEY not configured, keeping existing air quality records.")
            return
        stations = self.transform(self.fetch_bounds())
        print(f"Fetched {len(stations)} air quality stations")
        self.store(self.attach_pollutant_detail(stations))


if __name__ == "__main__":
    from app.database import Base, engine
    Base.metadata.create_all(bind=engine)
    WAQIWorker().run()
