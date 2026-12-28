import os
from contextlib import asynccontextmanager
from datetime import datetime

from apscheduler.schedulers.background import BackgroundScheduler
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from app.database import Base, engine
from app.events import router as replay_router
from app.history import router as history_router, run_tracked
from app.ingestion.firms_worker import FIRMSWorker
from app.ingestion.usgs_worker import USGSWorker
from app.ingestion.waqi_worker import WAQIWorker
from app.models.air_quality import AirQuality
from app.models.earthquake import Earthquake
from app.models.fire import Fire
from app.routers.air_quality import router as air_quality_router
from app.routers.earthquakes import router as earthquake_router
from app.routers.fires import router as fire_router


def run_fire_worker():
    run_tracked("fires", FIRMSWorker())


def run_usgs_worker():
    run_tracked("earthquakes", USGSWorker())


def run_waqi_worker():
    run_tracked("air-quality", WAQIWorker())


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    scheduler = BackgroundScheduler(
        max_workers=3,
        job_defaults={"coalesce": True, "max_instances": 1},
    )
    scheduler.add_job(run_fire_worker, "interval", minutes=60, next_run_time=datetime.now())
    scheduler.add_job(run_usgs_worker, "interval", minutes=5, next_run_time=datetime.now())
    scheduler.add_job(run_waqi_worker, "interval", minutes=15, next_run_time=datetime.now())
    scheduler.start()
    try:
        yield
    finally:
        scheduler.shutdown(wait=False)


# Comma-separated list in ALLOWED_ORIGINS; defaults to the local Vite ports.
DEFAULT_ORIGINS = ",".join(
    f"http://{host}:{port}" for host in ("localhost", "127.0.0.1") for port in (5173, 5174, 5175)
)
ALLOWED_ORIGINS = [
    origin.strip().rstrip("/")
    for origin in (os.getenv("ALLOWED_ORIGINS") or DEFAULT_ORIGINS).split(",")
    if origin.strip()
]

app = FastAPI(title="Geoscint", lifespan=lifespan)
app.add_middleware(GZipMiddleware, minimum_size=1000)
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(fire_router)
app.include_router(earthquake_router)
app.include_router(air_quality_router)
app.include_router(history_router)
app.include_router(replay_router)


@app.get("/")
def root():
    return {"status": "running"}
