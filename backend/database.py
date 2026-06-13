import os
from dotenv import load_dotenv
from sqlalchemy import create_engine, Column, String, Integer, Float, DateTime
from sqlalchemy.orm import declarative_base, sessionmaker
from datetime import datetime, timezone

load_dotenv()
DATABASE_URL = os.getenv("DATABASE_URL", "")

# SQLAlchemy sync engine (asyncpg not needed for simple FastAPI use)
engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
    connect_args={"sslmode": "require"},
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


class PatientRecord(Base):
    __tablename__ = "patients"

    patient_id              = Column(String, primary_key=True, index=True)
    name                    = Column(String, nullable=True)
    dob                     = Column(String, nullable=True)   # "YYYY-MM-DD"
    insurance               = Column(String, nullable=True)
    location                = Column(String, nullable=True)   # "City, ST"
    phone                   = Column(String, nullable=True)
    age                     = Column(Integer)
    gender_encoded          = Column(Integer)
    num_total_visits        = Column(Integer)
    num_emergency_visits    = Column(Integer)
    num_inpatient_visits    = Column(Integer)
    avg_visit_duration_hrs  = Column(Float)
    days_since_last_visit   = Column(Integer)
    num_chronic_conditions  = Column(Integer)
    num_medications         = Column(Integer)
    had_emergency_visit     = Column(Integer)
    has_diabetes            = Column(Integer)
    has_hypertension        = Column(Integer)
    has_heart_disease       = Column(Integer)
    has_copd                = Column(Integer)
    readmitted_30days       = Column(Integer, default=0)
    risk_score              = Column(Float, default=0.0)
    risk_level              = Column(String, default="LOW")
    created_at              = Column(DateTime, default=lambda: datetime.now(timezone.utc))


class PatientNote(Base):
    __tablename__ = "patient_notes"

    id          = Column(Integer, primary_key=True, autoincrement=True)
    patient_id  = Column(String, index=True)
    note        = Column(String)
    author      = Column(String)
    created_at  = Column(DateTime, default=lambda: datetime.now(timezone.utc))


class PatientRiskHistory(Base):
    __tablename__ = "patient_risk_history"

    id          = Column(Integer, primary_key=True, autoincrement=True)
    patient_id  = Column(String, index=True)
    risk_score  = Column(Float)
    risk_level  = Column(String)
    recorded_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


class PatientMedication(Base):
    __tablename__ = "patient_medications"

    id          = Column(Integer, primary_key=True, autoincrement=True)
    patient_id  = Column(String, index=True)
    drug_name   = Column(String)
    dose        = Column(String, nullable=True)
    status      = Column(String, default="active")   # "active" | "stopped"
    reason      = Column(String, nullable=True)       # reason for prescribing or stopping
    started_at  = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    stopped_at  = Column(DateTime, nullable=True)
    added_by    = Column(String, nullable=True)


class PatientIntervention(Base):
    __tablename__ = "patient_interventions"

    id          = Column(Integer, primary_key=True, autoincrement=True)
    patient_id  = Column(String, index=True)
    action      = Column(String)
    status      = Column(String, default="open")   # "open" | "done"
    author      = Column(String)
    created_at  = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    resolved_at = Column(DateTime, nullable=True)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    Base.metadata.create_all(bind=engine)
    # Add new columns to existing table if they don't exist yet
    with engine.connect() as conn:
        for col, definition in [
            ("name",       "VARCHAR"),
            ("created_at", "TIMESTAMP WITH TIME ZONE DEFAULT NOW()"),
            ("dob",        "VARCHAR"),
            ("insurance",  "VARCHAR"),
            ("location",   "VARCHAR"),
            ("phone",      "VARCHAR"),
        ]:
            try:
                conn.execute(
                    __import__("sqlalchemy").text(
                        f"ALTER TABLE patients ADD COLUMN IF NOT EXISTS {col} {definition}"
                    )
                )
                conn.commit()
            except Exception:
                conn.rollback()
    print("Database tables ready.")
