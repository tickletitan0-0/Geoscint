from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.fire import Fire
from app.schemas.fire import FireCreate


class FireService:
    @staticmethod
    def create_fire(db: Session, fire: FireCreate):
        db_fire = Fire(**fire.model_dump())
        db.add(db_fire)
        db.commit()
        db.refresh(db_fire)
        return db_fire

    @staticmethod
    def get_all_fires(db: Session):
        return db.query(Fire).all()

    @staticmethod
    def delete_fire(db: Session, fire_id: int):
        fire = db.query(Fire).filter(Fire.id == fire_id).first()
        if not fire:
            return None
        db.delete(fire)
        db.commit()
        return fire

    @staticmethod
    def get_stats(db: Session):
        total, average, high_confidence = db.query(
            func.count(Fire.id),
            func.avg(Fire.brightness),
            func.count(Fire.id).filter(Fire.brightness > 360),
        ).one()
        return {
            "total_fires": total,
            "average_brightness": average or 0,
            "high_confidence_fires": high_confidence,
        }

    @staticmethod
    def get_latest_fires(db: Session, limit: int = 10):
        return db.query(Fire).order_by(Fire.id.desc()).limit(limit).all()

    @staticmethod
    def get_high_risk_fires(db: Session):
        return db.query(Fire).filter(
            Fire.confidence >= 80,
            Fire.brightness >= 330,
        ).all()

    @staticmethod
    def get_by_confidence(db: Session, min_confidence: int):
        return db.query(Fire).filter(Fire.confidence >= min_confidence).all()

    @staticmethod
    def get_map_data(db: Session):
        rows = db.query(
            Fire.latitude,
            Fire.longitude,
            Fire.brightness,
            Fire.satellite,
            Fire.acquisition_date,
            Fire.acquisition_time,
        ).all()
        return [dict(row._mapping) for row in rows]

    @staticmethod
    def get_top_hottest_fires(db: Session, limit: int = 10):
        return db.query(Fire).order_by(Fire.brightness.desc()).limit(limit).all()
