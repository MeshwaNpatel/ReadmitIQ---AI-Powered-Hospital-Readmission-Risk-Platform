"""
Replace all existing seeded patients in Supabase with real Synthea patients.
Keeps any manually-added patients (those with UUID-style IDs like PT-XXXXXXXX).
"""
import os
import random
import pandas as pd
from dotenv import load_dotenv
from database import SessionLocal, PatientRecord, init_db
from services.ml_service import ml_service

load_dotenv()

FIRST_NAMES = [
    "James", "Mary", "Robert", "Patricia", "John", "Jennifer", "Michael", "Linda",
    "William", "Barbara", "David", "Elizabeth", "Richard", "Susan", "Joseph", "Jessica",
    "Thomas", "Sarah", "Charles", "Karen", "Christopher", "Lisa", "Daniel", "Nancy",
    "Matthew", "Betty", "Anthony", "Margaret", "Mark", "Sandra", "Donald", "Ashley",
    "Steven", "Dorothy", "Paul", "Kimberly", "Andrew", "Emily", "Joshua", "Donna",
    "Kenneth", "Michelle", "Kevin", "Carol", "Brian", "Amanda", "George", "Melissa",
    "Timothy", "Deborah", "Ronald", "Stephanie", "Edward", "Rebecca", "Jason", "Sharon",
    "Jeffrey", "Laura", "Ryan", "Cynthia", "Jacob", "Kathleen", "Gary", "Amy",
]

LAST_NAMES = [
    "Smith", "Johnson", "Williams", "Brown", "Jones", "Garcia", "Miller", "Davis",
    "Rodriguez", "Martinez", "Hernandez", "Lopez", "Gonzalez", "Wilson", "Anderson",
    "Thomas", "Taylor", "Moore", "Jackson", "Martin", "Lee", "Perez", "Thompson",
    "White", "Harris", "Sanchez", "Clark", "Ramirez", "Lewis", "Robinson", "Walker",
    "Young", "Allen", "King", "Wright", "Scott", "Torres", "Nguyen", "Hill", "Flores",
    "Green", "Adams", "Nelson", "Baker", "Hall", "Rivera", "Campbell", "Mitchell",
    "Carter", "Roberts", "Phillips", "Evans", "Turner", "Parker", "Collins", "Edwards",
]

DATA_DIR = os.getenv("DATA_DIR", "./data")

print("Loading ML model...")
ml_service.load(DATA_DIR)

print("Connecting to Supabase...")
init_db()
db = SessionLocal()

# Load gold data now so we can reference patient IDs
df = ml_service.patients_df

# Save manually added patients (PT-XXXXXXXX format, 8 hex chars, added via the UI)
new_gold_ids = set(df["patient_id"].astype(str).tolist())
manual = db.query(PatientRecord).filter(
    ~PatientRecord.patient_id.in_(new_gold_ids)
).filter(
    PatientRecord.patient_id.like("PT-%")
).filter(
    PatientRecord.name.isnot(None)
).all()

# Save their data before deleting
manual_data = [
    {c.name: getattr(p, c.name) for c in PatientRecord.__table__.columns}
    for p in manual
]
print(f"Preserving {len(manual_data)} manually added patients...")

# Delete everything
total = db.query(PatientRecord).delete()
db.commit()
print(f"Cleared {total:,} existing patients from DB...")

print(f"\nSeeding {len(df):,} real Synthea patients...")

from datetime import datetime, timezone, timedelta

records = []
for _, row in df.iterrows():
    name = f"{random.choice(FIRST_NAMES)} {random.choice(LAST_NAMES)}"
    # Random date in the past 12 months
    created_at = datetime.now(timezone.utc) - timedelta(days=random.randint(0, 365))

    records.append(PatientRecord(
        patient_id             = str(row["patient_id"]),
        name                   = name,
        age                    = int(row["age"]),
        gender_encoded         = int(row["gender_encoded"]),
        num_total_visits       = int(row["num_total_visits"]),
        num_emergency_visits   = int(row["num_emergency_visits"]),
        num_inpatient_visits   = int(row["num_inpatient_visits"]),
        avg_visit_duration_hrs = float(row["avg_visit_duration_hrs"]),
        days_since_last_visit  = int(row["days_since_last_visit"]),
        num_chronic_conditions = int(row["num_chronic_conditions"]),
        num_medications        = int(row["num_medications"]),
        had_emergency_visit    = int(row["had_emergency_visit"]),
        has_diabetes           = int(row["has_diabetes"]),
        has_hypertension       = int(row["has_hypertension"]),
        has_heart_disease      = int(row["has_heart_disease"]),
        has_copd               = int(row["has_copd"]),
        readmitted_30days      = int(row["readmitted_30days"]),
        risk_score             = float(row["risk_score"]),
        risk_level             = str(row["risk_level"]),
        created_at             = created_at,
    ))

db.bulk_save_objects(records)
db.commit()

# Restore manually added patients
if manual_data:
    for d in manual_data:
        db.merge(PatientRecord(**d))
    db.commit()
    print(f"Restored {len(manual_data)} manually added patients.")

db.close()
print(f"\n✅ Seeded {len(records):,} real Synthea patients into Supabase.")
print(f"   Readmission rate: {df['readmitted_30days'].mean():.1%}")
print(f"   Avg risk score:   {df['risk_score'].mean():.1%}")
