import csv
import os
from io import StringIO

import requests
from dotenv import load_dotenv
from sqlalchemy import delete, insert

from app.database import SessionLocal
from app.models.fire import Fire

load_dotenv()
API_KEY = os.getenv("FIRMS_API_KEY")
REQUEST_TIMEOUT = (5, 60)


class FIRMSWorker:
    def fetch(self):
        url = (
            f"https://firms.modaps.eosdis.nasa.gov"
            f"/api/area/csv/{API_KEY}"
            f"/MODIS_NRT/world/1"
        )
        response = requests.get(url, timeout=REQUEST_TIMEOUT)
        response.raise_for_status()
        return response.text

    def transform(self, raw_csv):
        reader = csv.DictReader(StringIO(raw_csv))
        fires = []
        for row in reader:
            try:
                fires.append({
                    "latitude": float(row["latitude"]),
                    "longitude": float(row["longitude"]),
                    "confidence": 100,
                    "brightness": float(row.get("brightness") or row.get("bright_ti4") or 0),
                    "satellite": row.get("satellite"),
                    "acquisition_date": row.get("acq_date"),
                    "acquisition_time": row.get("acq_time"),
                })
            except (KeyError, TypeError, ValueError):
                continue
        return fires

    def store(self, fires):
        if not fires:
            print("No new data, keeping existing records.")
            return
        with SessionLocal.begin() as db:
            db.execute(delete(Fire))
            db.execute(insert(Fire), fires)
        print(f"Inserted {len(fires)} fires")

    def run(self):
        if not API_KEY:
            print("FIRMS_API_KEY not configured, keeping existing fire records.")
            return
        fires = self.transform(self.fetch())
        print(f"Fetched {len(fires)} fires")
        self.store(fires)


if __name__ == "__main__":
    FIRMSWorker().run()
