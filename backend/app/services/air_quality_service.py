from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.air_quality import AirQuality

UNHEALTHY_THRESHOLD = 151
HAZARDOUS_THRESHOLD = 301


class AirQualityService:
    @staticmethod
    def get_stats(db: Session):
        total, average, unhealthy, hazardous = db.query(
            func.count(AirQuality.id),
            func.avg(AirQuality.aqi),
            func.count(AirQuality.id).filter(AirQuality.aqi >= UNHEALTHY_THRESHOLD),
            func.count(AirQuality.id).filter(AirQuality.aqi >= HAZARDOUS_THRESHOLD),
        ).one()
        return {
            "total_stations": total,
            "average_aqi": round(average or 0, 2),
            "unhealthy_stations": unhealthy,
            "hazardous_stations": hazardous,
        }

    @staticmethod
    def get_map_data(db: Session):
        rows = db.query(
            AirQuality.latitude,
            AirQuality.longitude,
            AirQuality.aqi,
            AirQuality.station_name,
            AirQuality.dominant_pollutant,
            AirQuality.pm25,
            AirQuality.pm10,
            AirQuality.o3,
            AirQuality.no2,
            AirQuality.so2,
            AirQuality.co,
            AirQuality.station_time,
        ).all()
        return [dict(row._mapping) for row in rows]

    @staticmethod
    def get_top(db: Session, limit: int = 10):
        return db.query(AirQuality).order_by(AirQuality.aqi.desc()).limit(limit).all()
