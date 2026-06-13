import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

from routers import patients, predict, explain, analytics, admin, notes, bulk_import, interventions, medications, timeline
from services.ml_service import ml_service
from database import init_db
from seed_db import seed

load_dotenv()


@asynccontextmanager
async def lifespan(app: FastAPI):
    data_dir = os.getenv("DATA_DIR", "./data")
    ml_service.load(data_dir)
    init_db()
    seed()
    yield


app = FastAPI(
    title="Patient Readmission Risk API",
    description="Predicts 30-day hospital readmission risk using XGBoost + SHAP + LLM explanations",
    version="1.0.0",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(patients.router)
app.include_router(predict.router)
app.include_router(explain.router)
app.include_router(analytics.router)
app.include_router(admin.router)
app.include_router(notes.router)
app.include_router(bulk_import.router)
app.include_router(interventions.router)
app.include_router(medications.router)
app.include_router(timeline.router)


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "patients_loaded": len(ml_service.patients_df) if ml_service._loaded else 0,
        "model_loaded": ml_service._loaded,
        "version": "1.1.0"
    }
