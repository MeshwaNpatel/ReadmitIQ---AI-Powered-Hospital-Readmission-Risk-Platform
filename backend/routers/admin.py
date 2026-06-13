import random
import time
import os
import json
import joblib
import numpy as np
import pandas as pd
import xgboost as xgb
import shap
from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import text
from database import engine, get_db, PatientRecord, PatientNote, PatientRiskHistory
from services.ml_service import ml_service

router = APIRouter(prefix="/admin", tags=["admin"])

FIRST_NAMES = [
    "James", "Mary", "Robert", "Patricia", "John", "Jennifer", "Michael", "Linda",
    "William", "Barbara", "David", "Elizabeth", "Richard", "Susan", "Joseph", "Jessica",
    "Thomas", "Sarah", "Charles", "Karen", "Christopher", "Lisa", "Daniel", "Nancy",
    "Matthew", "Betty", "Anthony", "Margaret", "Mark", "Sandra", "Donald", "Ashley",
    "Steven", "Dorothy", "Paul", "Kimberly", "Andrew", "Emily", "Joshua", "Donna",
    "Kenneth", "Michelle", "Kevin", "Carol", "Brian", "Amanda", "George", "Melissa",
    "Timothy", "Deborah", "Ronald", "Stephanie", "Edward", "Rebecca", "Jason", "Sharon",
    "Jeffrey", "Laura", "Ryan", "Cynthia", "Jacob", "Kathleen", "Gary", "Amy",
    "Nicholas", "Angela", "Eric", "Shirley", "Jonathan", "Anna", "Stephen", "Brenda",
    "Larry", "Pamela", "Justin", "Emma", "Scott", "Nicole", "Brandon", "Helen",
    "Raymond", "Samantha", "Frank", "Katherine", "Gregory", "Christine", "Benjamin", "Debra",
    "Samuel", "Rachel", "Patrick", "Carolyn", "Jack", "Janet", "Dennis", "Catherine",
    "Jerry", "Maria", "Alexander", "Heather", "Tyler", "Diane", "Henry", "Julie",
]

LAST_NAMES = [
    "Smith", "Johnson", "Williams", "Brown", "Jones", "Garcia", "Miller", "Davis",
    "Rodriguez", "Martinez", "Hernandez", "Lopez", "Gonzalez", "Wilson", "Anderson",
    "Thomas", "Taylor", "Moore", "Jackson", "Martin", "Lee", "Perez", "Thompson",
    "White", "Harris", "Sanchez", "Clark", "Ramirez", "Lewis", "Robinson", "Walker",
    "Young", "Allen", "King", "Wright", "Scott", "Torres", "Nguyen", "Hill", "Flores",
    "Green", "Adams", "Nelson", "Baker", "Hall", "Rivera", "Campbell", "Mitchell",
    "Carter", "Roberts", "Phillips", "Evans", "Turner", "Torres", "Parker", "Collins",
    "Edwards", "Stewart", "Flores", "Morris", "Nguyen", "Murphy", "Rivera", "Cook",
    "Rogers", "Morgan", "Peterson", "Cooper", "Reed", "Bailey", "Bell", "Gomez",
    "Kelly", "Howard", "Ward", "Cox", "Diaz", "Richardson", "Wood", "Watson",
    "Brooks", "Bennett", "Gray", "James", "Reyes", "Cruz", "Hughes", "Price",
    "Myers", "Long", "Foster", "Sanders", "Ross", "Morales", "Powell", "Sullivan",
    "Russell", "Ortiz", "Jenkins", "Gutierrez", "Perry", "Butler", "Barnes", "Fisher",
]


@router.post("/backfill-dates")
def backfill_dates():
    """Spread seeded patients' created_at across the past 12 months."""
    sql = text("""
        UPDATE patients
        SET created_at = NOW() - (RANDOM() * INTERVAL '365 days')
        WHERE (name IS NULL OR name = '')
          AND patient_id LIKE 'PT-%'
    """)
    with engine.connect() as conn:
        conn.execute(sql)
        conn.commit()
    return {"message": "Backfilled created_at for seeded patients."}


@router.post("/generate-names")
def generate_names(db: Session = Depends(get_db)):
    """Assign random realistic names to all seeded patients that have no name."""
    patients = db.query(PatientRecord).filter(
        (PatientRecord.name == None) | (PatientRecord.name == "")
    ).all()

    for p in patients:
        first = random.choice(FIRST_NAMES)
        last  = random.choice(LAST_NAMES)
        p.name = f"{first} {last}"

    db.commit()
    return {"message": f"Generated names for {len(patients):,} patients."}


INSURANCE_LIST = [
    "Medicare", "Medicaid", "Medicare Advantage", "Blue Cross Blue Shield",
    "Aetna", "United Health", "Cigna", "Humana", "Kaiser", "Other",
]

US_CITIES = [
    ("Boston", "MA"), ("New York", "NY"), ("Chicago", "IL"), ("Houston", "TX"),
    ("Phoenix", "AZ"), ("Philadelphia", "PA"), ("San Antonio", "TX"), ("San Diego", "CA"),
    ("Dallas", "TX"), ("San Jose", "CA"), ("Austin", "TX"), ("Jacksonville", "FL"),
    ("Denver", "CO"), ("Seattle", "WA"), ("Nashville", "TN"), ("Baltimore", "MD"),
    ("Louisville", "KY"), ("Portland", "OR"), ("Las Vegas", "NV"), ("Memphis", "TN"),
    ("Atlanta", "GA"), ("Miami", "FL"), ("Minneapolis", "MN"), ("Cleveland", "OH"),
    ("New Orleans", "LA"), ("Tampa", "FL"), ("Pittsburgh", "PA"), ("Sacramento", "CA"),
    ("Cincinnati", "OH"), ("Kansas City", "MO"), ("Columbus", "OH"), ("Indianapolis", "IN"),
]

AREA_CODES = [
    "617", "212", "312", "713", "602", "215", "210", "619", "214", "408",
    "512", "904", "303", "206", "615", "410", "502", "503", "702", "901",
]


@router.post("/backfill-demographics")
def backfill_demographics(db: Session = Depends(get_db)):
    """Generate fake DOB, insurance, location, and phone for patients missing them."""
    from datetime import date
    patients = db.query(PatientRecord).filter(
        PatientRecord.dob == None
    ).all()

    today = date.today()
    for p in patients:
        age = p.age or random.randint(30, 85)
        birth_year  = today.year - age
        birth_month = random.randint(1, 12)
        birth_day   = random.randint(1, 28)
        p.dob = f"{birth_year}-{birth_month:02d}-{birth_day:02d}"

        p.insurance = random.choice(INSURANCE_LIST)

        city, state = random.choice(US_CITIES)
        p.location = f"{city}, {state}"

        area = random.choice(AREA_CODES)
        p.phone = f"({area}) {random.randint(200,999)}-{random.randint(1000,9999)}"

    db.commit()
    return {"message": f"Backfilled demographics for {len(patients):,} patients."}


@router.post("/backfill-notes")
def backfill_notes(db: Session = Depends(get_db)):
    """Generate auto intake notes for all patients that have no notes yet."""
    # Get all patient IDs that already have at least one note
    noted_ids = {r.patient_id for r in db.query(PatientNote.patient_id).distinct().all()}

    patients = db.query(PatientRecord).all()
    count = 0

    for p in patients:
        if p.patient_id in noted_ids:
            continue

        conditions = ", ".join(filter(None, [
            "Diabetes"      if p.has_diabetes      else None,
            "Hypertension"  if p.has_hypertension  else None,
            "Heart Disease" if p.has_heart_disease  else None,
            "COPD"          if p.has_copd           else None,
        ]))

        gender = "Male" if p.gender_encoded == 1 else "Female"
        risk_pct = f"{(p.risk_score or 0) * 100:.1f}"

        note_text = (
            f"Patient intake registered. "
            f"Age: {p.age}, Gender: {gender}. "
            f"Risk level: {p.risk_level} ({risk_pct}%). "
            + (f"Conditions: {conditions}. " if conditions else "")
            + f"Emergency visits: {p.num_emergency_visits}, Medications: {p.num_medications}."
        )

        db.add(PatientNote(
            patient_id=p.patient_id,
            note=note_text,
            author="System (Intake)",
        ))
        count += 1

    db.commit()
    return {"message": f"Backfilled intake notes for {count:,} patients."}


@router.post("/backfill-history")
def backfill_history(db: Session = Depends(get_db)):
    """
    Create risk history entries for patients that have 0 or 1 snapshot,
    so the Watch tab can show escalations.
    - 0 entries → adds 2 entries (old lower score + current score)
    - 1 entry  → adds 1 older entry with lower score before it
    - 2+ entries → skipped (already has enough history)
    """
    from sqlalchemy import func

    history_counts = dict(
        db.query(PatientRiskHistory.patient_id, func.count(PatientRiskHistory.id))
        .group_by(PatientRiskHistory.patient_id)
        .all()
    )

    patients = db.query(PatientRecord).all()
    now = datetime.now(timezone.utc)
    added = 0

    def level_from_score(score: float) -> str:
        return "HIGH" if score >= 0.6 else "MEDIUM" if score >= 0.3 else "LOW"

    for p in patients:
        count = history_counts.get(p.patient_id, 0)
        if count >= 2:
            continue

        if count == 0:
            # Create 3–5 ascending history points spread over the past 60–120 days
            n_points   = random.randint(3, 5)
            total_days = random.randint(60, 120)
            base_score = p.risk_score * random.uniform(0.40, 0.68)

            for i in range(n_points):
                t = i / (n_points - 1)
                raw = base_score + (p.risk_score - base_score) * t
                jitter = random.uniform(-0.03, 0.03)
                score = round(max(0.01, min(0.99, raw + jitter)), 4)
                # Ensure the very last point matches the patient's current score
                if i == n_points - 1:
                    score = p.risk_score

                days_ago    = int(total_days * (1 - t)) + random.randint(0, 3)
                recorded_at = now - timedelta(days=max(1, days_ago))
                db.add(PatientRiskHistory(
                    patient_id=p.patient_id, risk_score=score,
                    risk_level=level_from_score(score), recorded_at=recorded_at,
                ))
            added += n_points

        else:  # count == 1 — insert 2 older entries before the existing one
            existing = (
                db.query(PatientRiskHistory)
                .filter(PatientRiskHistory.patient_id == p.patient_id)
                .first()
            )
            base_date  = existing.recorded_at or now
            base_score = p.risk_score * random.uniform(0.40, 0.68)

            for i in range(2):
                t = i / 2
                raw = base_score + (p.risk_score - base_score) * t
                score = round(max(0.01, min(0.99, raw + random.uniform(-0.02, 0.02))), 4)
                days_back   = random.randint(30, 90) - i * 15
                recorded_at = base_date - timedelta(days=max(1, days_back))
                db.add(PatientRiskHistory(
                    patient_id=p.patient_id, risk_score=score,
                    risk_level=level_from_score(score), recorded_at=recorded_at,
                ))
            added += 2

    db.commit()
    return {"message": "History backfill complete.", "entries_added": added}


@router.post("/retrain")
def retrain_model(db: Session = Depends(get_db)):
    """
    Retrain XGBoost on all current patients in Supabase.
    Saves new model.pkl and reloads the ml_service singleton in memory.
    """
    start_time = time.time()

    # Load all patients from DB
    patients = db.query(PatientRecord).all()
    if len(patients) < 50:
        return {"error": "Not enough patients to retrain (minimum 50 required)."}

    FEATURE_COLUMNS = ml_service.feature_names

    rows = []
    for p in patients:
        rows.append({
            "age":                    p.age,
            "gender_encoded":         p.gender_encoded,
            "num_total_visits":       p.num_total_visits,
            "num_emergency_visits":   p.num_emergency_visits,
            "num_inpatient_visits":   p.num_inpatient_visits,
            "avg_visit_duration_hrs": p.avg_visit_duration_hrs,
            "days_since_last_visit":  p.days_since_last_visit,
            "num_chronic_conditions": p.num_chronic_conditions,
            "num_medications":        p.num_medications,
            "had_emergency_visit":    p.had_emergency_visit,
            "has_diabetes":           p.has_diabetes,
            "has_hypertension":       p.has_hypertension,
            "has_heart_disease":      p.has_heart_disease,
            "has_copd":               p.has_copd,
            "readmitted_30days":      p.readmitted_30days,
        })

    df = pd.DataFrame(rows).fillna(0)
    X = df[FEATURE_COLUMNS]
    y = df["readmitted_30days"]

    # Handle class imbalance
    neg = (y == 0).sum()
    pos = (y == 1).sum()
    scale_pos_weight = float(neg / pos) if pos > 0 else 1.0

    model = xgb.XGBClassifier(
        n_estimators=300,
        max_depth=5,
        learning_rate=0.05,
        subsample=0.8,
        colsample_bytree=0.8,
        scale_pos_weight=scale_pos_weight,
        eval_metric="auc",
        random_state=42,
        n_jobs=-1,
        verbosity=0,
    )
    model.fit(X, y)

    # Evaluate on training data (no test split — we use all data)
    y_prob = model.predict_proba(X)[:, 1]

    # Calculate AUC only if both classes present
    try:
        from sklearn.metrics import roc_auc_score
        auc = round(float(roc_auc_score(y, y_prob)), 4)
    except Exception:
        auc = None

    # Save new model
    data_dir = os.getenv("DATA_DIR", "./data")
    joblib.dump(model, f"{data_dir}/model.pkl")

    # Reload ml_service in memory with new model
    ml_service.model    = model
    ml_service.explainer = shap.TreeExplainer(model)
    ml_service.patients_df = ml_service._score_all_patients(ml_service.patients_df)

    elapsed = round(time.time() - start_time, 2)

    return {
        "status":           "success",
        "patients_used":    len(patients),
        "positive_rate":    round(float(y.mean()), 4),
        "auc_score":        auc,
        "scale_pos_weight": round(scale_pos_weight, 2),
        "training_time_sec": elapsed,
        "retrained_at":     datetime.now(timezone.utc).isoformat(),
    }
