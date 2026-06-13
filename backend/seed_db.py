"""
Seed Supabase with the 2000 synthetic patients from gold_data.csv.
Run once after generate_sample_data.py.
"""
import os
import pandas as pd
from database import SessionLocal, PatientRecord, init_db
from services.ml_service import ml_service

DATA_DIR = os.getenv("DATA_DIR", "./data")

def seed():
    init_db()
    db = SessionLocal()

    existing = db.query(PatientRecord).count()
    if existing > 0:
        print(f"Database already has {existing:,} patients. Skipping seed.")
        db.close()
        return

    ml_service.load(DATA_DIR)
    df = ml_service.patients_df

    records = []
    for _, row in df.iterrows():
        records.append(PatientRecord(
            patient_id             = str(row["patient_id"]),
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
        ))

    db.bulk_save_objects(records)
    db.commit()
    db.close()
    print(f"Seeded {len(records):,} patients into Supabase.")

if __name__ == "__main__":
    seed()
