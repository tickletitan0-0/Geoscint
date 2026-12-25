from sqlalchemy import Column, DateTime, Float, Index, Integer, String, UniqueConstraint
from sqlalchemy.sql import func

from app.database import Base


class Fire(Base):
    __tablename__ = "fires"
    __table_args__ = (
        UniqueConstraint(
            "latitude",
            "longitude",
            "acquisition_date",
            "acquisition_time",
            name="uq_fire_event",
        ),
        Index("ix_fires_confidence_brightness", "confidence", "brightness"),
    )

    id = Column(Integer, primary_key=True, index=True)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    confidence = Column(Integer, nullable=False)
    brightness = Column(Float, nullable=False, index=True)
    satellite = Column(String, nullable=True)
    acquisition_date = Column(String, nullable=True)
    acquisition_time = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
