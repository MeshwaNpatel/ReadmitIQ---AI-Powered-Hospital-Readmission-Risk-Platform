import io
import uuid
import random
from datetime import datetime, timezone
from typing import List

import pandas as pd
from fastapi import APIRouter, UploadFile, File, Depends, HTTPException
from sqlalchemy.orm import Session

from database import get_db, PatientRecord, PatientRiskHistory
from services.ml_service import ml_service
from services.email_service import send_high_risk_alert

router = APIRouter(prefix="/patients", tags=["bulk-import"])

REQUIRED_COLUMNS = {
    "age", "gender_encoded", "num_total_visits", "num_emergency_visits",
    "num_inpatient_visits", "avg_visit_duration_hrs", "days_since_last_visit",
    "num_chronic_conditions", "num_medications", "had_emergency_visit",
    "has_diabetes", "has_hypertension", "has_heart_disease", "has_copd",
}

FEATURE_COLUMNS = [
    "age", "gender_encoded", "num_total_visits", "num_emergency_visits",
    "num_inpatient_visits", "avg_visit_duration_hrs", "days_since_last_visit",
    "num_chronic_conditions", "num_medications", "had_emergency_visit",
    "has_diabetes", "has_hypertension", "has_heart_disease", "has_copd",
]


@router.post("/bulk-import")
async def bulk_import(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    # Validate file type
    if not file.filename.endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only CSV files are supported.")

    content = await file.read()
    try:
        df = pd.read_csv(io.StringIO(content.decode("utf-8")))
    except Exception:
        raise HTTPException(status_code=400, detail="Could not parse CSV file.")

    # Normalise column names
    df.columns = [c.strip().lower().replace(" ", "_") for c in df.columns]

    # Handle gender column (Male/Female → 1/0)
    if "gender" in df.columns and "gender_encoded" not in df.columns:
        df["gender_encoded"] = df["gender"].str.strip().str.lower().map(
            {"male": 1, "m": 1, "female": 0, "f": 0}
        ).fillna(0).astype(int)

    # Check required columns
    missing = REQUIRED_COLUMNS - set(df.columns)
    if missing:
        raise HTTPException(
            status_code=400,
            detail=f"Missing required columns: {', '.join(sorted(missing))}"
        )

    df = df.fillna(0)

    records_added   = []
    high_risk_count = 0
    medium_risk_count = 0
    low_risk_count  = 0
    errors: List[str] = []

    for idx, row in df.iterrows():
        try:
            features = {col: float(row[col]) for col in FEATURE_COLUMNS}
            score, level, shap_vals = ml_service.predict(features)
            patient_id = f"PT-{str(uuid.uuid4())[:8].upper()}"
            name = str(row["name"]).strip() if "name" in df.columns and str(row.get("name", "")).strip() not in ("", "nan") else None

            record = PatientRecord(
                patient_id             = patient_id,
                name                   = name,
                age                    = int(float(row["age"])),
                gender_encoded         = int(float(row["gender_encoded"])),
                num_total_visits       = int(float(row["num_total_visits"])),
                num_emergency_visits   = int(float(row["num_emergency_visits"])),
                num_inpatient_visits   = int(float(row["num_inpatient_visits"])),
                avg_visit_duration_hrs = round(float(row["avg_visit_duration_hrs"]), 2),
                days_since_last_visit  = int(float(row["days_since_last_visit"])),
                num_chronic_conditions = int(float(row["num_chronic_conditions"])),
                num_medications        = int(float(row["num_medications"])),
                had_emergency_visit    = int(float(row["had_emergency_visit"])),
                has_diabetes           = int(float(row["has_diabetes"])),
                has_hypertension       = int(float(row["has_hypertension"])),
                has_heart_disease      = int(float(row["has_heart_disease"])),
                has_copd               = int(float(row["has_copd"])),
                readmitted_30days      = 0,
                risk_score             = score,
                risk_level             = level,
                created_at             = datetime.now(timezone.utc),
            )
            db.add(record)
            db.add(PatientRiskHistory(
                patient_id = patient_id,
                risk_score = score,
                risk_level = level,
            ))

            if level == "HIGH":
                high_risk_count += 1
                send_high_risk_alert(
                    patient_name = name or patient_id,
                    patient_id   = patient_id,
                    risk_score   = score,
                    risk_level   = level,
                    shap_values  = shap_vals,
                )
            elif level == "MEDIUM":
                medium_risk_count += 1
            else:
                low_risk_count += 1

            records_added.append(patient_id)

        except Exception as e:
            errors.append(f"Row {idx + 2}: {str(e)}")

    db.commit()

    return {
        "imported":      len(records_added),
        "high_risk":     high_risk_count,
        "medium_risk":   medium_risk_count,
        "low_risk":      low_risk_count,
        "errors":        errors,
        "error_count":   len(errors),
    }


@router.get("/import-template")
async def download_template():
    """Return CSV template headers and 2 sample rows."""
    from fastapi.responses import Response
    csv_content = (
        "name,age,gender_encoded,num_total_visits,num_emergency_visits,"
        "num_inpatient_visits,avg_visit_duration_hrs,days_since_last_visit,"
        "num_chronic_conditions,num_medications,had_emergency_visit,"
        "has_diabetes,has_hypertension,has_heart_disease,has_copd\n"
        "John Smith,72,1,12,3,4,48.5,15,4,7,1,1,1,1,0\n"
        "Jane Doe,45,0,5,1,1,24.0,90,1,2,1,0,1,0,0\n"
    )
    return Response(
        content=csv_content,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=patient_import_template.csv"},
    )
