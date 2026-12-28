"""Keeps 7 days of individual fire and earthquake events for timeline replay."""
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Query
from sqlalchemy import Column, DateTime, Float, String, delete, select
from sqlalchemy.dialects.sqlite import insert
from sqlalchemy.orm import Session

from app.database import Base, get_db
from app.models.earthquake import Earthquake
from app.models.fire import Fire

KEEP_DAYS = 7
MAX_PER_KIND = 8000


class Event(Base):
    __tablename__ = "events"
    key = Column(String, primary_key=True)
    kind = Column(String, nullable=False, index=True)
    time = Column(DateTime, nullable=False, index=True)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    value = Column(Float, nullable=False)


def utcnow():
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _rows(db, source):
    if source == "fires":
        for f in db.scalars(select(Fire)):
            try:
                time = datetime.strptime(f"{f.acquisition_date} {str(f.acquisition_time).zfill(4)}", "%Y-%m-%d %H%M")
            except ValueError:
                continue
            yield dict(key=f"f{f.latitude},{f.longitude},{time.isoformat()}", kind="fire", time=time,
                       latitude=f.latitude, longitude=f.longitude, value=f.brightness)
    elif source == "earthquakes":
        for q in db.scalars(select(Earthquake)):
            try:
                time = datetime.fromtimestamp(int(q.usgs_time) / 1000, timezone.utc).replace(tzinfo=None)
            except (TypeError, ValueError):
                continue
            yield dict(key=f"q{q.usgs_id}", kind="quake", time=time,
                       latitude=q.latitude, longitude=q.longitude, value=q.magnitude)


def record_events(db, source):
    cutoff = utcnow() - timedelta(days=KEEP_DAYS)
    rows = [r for r in _rows(db, source) if r["time"] >= cutoff]
    if rows:
        db.execute(insert(Event).on_conflict_do_nothing(), rows)
    db.execute(delete(Event).where(Event.time < cutoff))


router = APIRouter(tags=["replay"])


@router.get("/replay")
def replay(hours: int = Query(168, ge=1, le=168), db: Session = Depends(get_db)):
    since = utcnow() - timedelta(hours=hours)
    result = {}
    for kind in ("fire", "quake"):
        query = (select(Event).where(Event.kind == kind, Event.time >= since)
                 .order_by(Event.value.desc()).limit(MAX_PER_KIND))
        result[kind] = [{"t": int(e.time.replace(tzinfo=timezone.utc).timestamp() * 1000),
                         "lat": e.latitude, "lon": e.longitude, "v": e.value} for e in db.scalars(query)]
    return result
