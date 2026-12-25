from contextlib import asynccontextmanager
from datetime import datetime

from apscheduler.schedulers.background import BackgroundScheduler
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from app.database import Base, engine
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
    try:
        FIRMSWorker().run()
    except Exception as error:
        print(f"[FIRE WORKER ERROR] {error}")


def run_usgs_worker():
    try:
        USGSWorker().run()
    except Exception as error:
        print(f"[USGS WORKER ERROR] {error}")


def run_waqi_worker():
    try:
        WAQIWorker().run()
    except Exception as error:
        print(f"[WAQI WORKER ERROR] {error}")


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


app = FastAPI(title="Geoscint", lifespan=lifespan)
app.add_middleware(GZipMiddleware, minimum_size=1000)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:5174",
        "http://localhost:5175",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5174",
        "http://127.0.0.1:5175",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(fire_router)
app.include_router(earthquake_router)
app.include_router(air_quality_router)


@app.get("/")
def root():
    return {"status": "running"}
