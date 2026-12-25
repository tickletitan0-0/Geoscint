from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.earthquake import Earthquake


class EarthquakeService:
    @staticmethod
    def get_stats(db: Session):
        total, average, significant, tsunami = db.query(
            func.count(Earthquake.id),
            func.avg(Earthquake.magnitude),
            func.count(Earthquake.id).filter(Earthquake.magnitude >= 5.0),
            func.count(Earthquake.id).filter(Earthquake.tsunami == 1),
        ).one()
        return {
            "total_earthquakes": total,
            "average_magnitude": round(average or 0, 2),
            "significant_earthquakes": significant,
            "tsunami_alerts": tsunami,
        }

    @staticmethod
    def get_map_data(db: Session):
        rows = db.query(
            Earthquake.latitude,
            Earthquake.longitude,
            Earthquake.magnitude,
            Earthquake.depth,
            Earthquake.place,
            Earthquake.usgs_time,
            Earthquake.tsunami,
        ).all()
        return [dict(row._mapping) for row in rows]

    @staticmethod
    def get_top(db: Session, limit: int = 10):
        return db.query(Earthquake).order_by(Earthquake.magnitude.desc()).limit(limit).all()
