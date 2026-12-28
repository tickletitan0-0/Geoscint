"""Tracks when each source last updated and keeps 30 days of summary snapshots."""
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Query
from sqlalchemy import Column, DateTime, Float, Integer, String, delete, func, select
from sqlalchemy.orm import Session

from app.database import Base, SessionLocal, get_db
from app.events import record_events
from app.models.air_quality import AirQuality
from app.models.earthquake import Earthquake
from app.models.fire import Fire

RETENTION_DAYS = 30
# source: (minutes before data counts as stale, id column, metric, severe filter)
SOURCES = {
    "fires": (150, Fire.id, func.avg(Fire.brightness), Fire.brightness > 370),
    "earthquakes": (15, Earthquake.id, func.max(Earthquake.magnitude), Earthquake.magnitude >= 5),
    "air-quality": (40, AirQuality.id, func.avg(AirQuality.aqi), AirQuality.aqi > 300),
}


class SourceStatus(Base):
    __tablename__ = "source_status"
    source = Column(String, primary_key=True)
    last_attempt = Column(DateTime)
    last_success = Column(DateTime)
    error = Column(String)


class Snapshot(Base):
    __tablename__ = "snapshots"
    id = Column(Integer, primary_key=True)
    source = Column(String, nullable=False, index=True)
    taken_at = Column(DateTime, nullable=False, index=True)
    count = Column(Integer, nullable=False)
    metric = Column(Float)
    severe = Column(Integer, nullable=False)


def utcnow():
    return datetime.now(timezone.utc).replace(tzinfo=None)


def iso(value):
    return value.isoformat() + "Z" if value else None


def run_tracked(source, worker):
    error = None
    try:
        worker.run()
    except Exception as exc:
        # Request errors can contain the URL, which includes the API key.
        error = str(exc) if type(exc) is RuntimeError and "request failed" not in str(exc) else f"Fetch failed ({type(exc).__name__})"
        print(f"[{source}] {error}")

    _, key, metric, severe = SOURCES[source]
    now = utcnow()
    with SessionLocal.begin() as db:
        status = db.get(SourceStatus, source) or SourceStatus(source=source)
        status.last_attempt, status.error = now, error
        if error is None:
            status.last_success = now
            count, value = db.execute(select(func.count(key), metric)).one()
            severe_count = db.scalar(select(func.count(key)).where(severe))
            record_events(db, source)
            db.add(Snapshot(source=source, taken_at=now, count=count, metric=value, severe=severe_count))
        db.add(status)
        db.execute(delete(Snapshot).where(Snapshot.taken_at < now - timedelta(days=RETENTION_DAYS)))


router = APIRouter(tags=["history"])


@router.get("/status/{source}")
def get_status(source: str, db: Session = Depends(get_db)):
    status = db.get(SourceStatus, source)
    success = status.last_success if status else None
    limit = SOURCES.get(source, (60,))[0]
    return {
        "last_success": iso(success),
        "last_attempt": iso(status.last_attempt if status else None),
        "error": status.error if status else None,
        "stale": success is None or utcnow() - success > timedelta(minutes=limit),
    }


@router.get("/history/{source}")
def get_history(source: str, hours: int = Query(24, ge=1, le=720), db: Session = Depends(get_db)):
    rows = db.scalars(
        select(Snapshot)
        .where(Snapshot.source == source, Snapshot.taken_at >= utcnow() - timedelta(hours=hours))
        .order_by(Snapshot.taken_at)
    )
    return [{"time": iso(r.taken_at), "count": r.count, "metric": r.metric, "severe": r.severe} for r in rows]
