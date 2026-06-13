import uuid
from fastapi import APIRouter, Query, HTTPException, Depends
from typing import Optional
from datetime import datetime, timezone, timedelta
from sqlalchemy.orm import Session
from sqlalchemy import or_
from database import get_db, PatientRecord, PatientRiskHistory
from models.schemas import PredictRequest, AddPatientRequest
from services.ml_service import ml_service
from services.email_service import send_high_risk_alert

router = APIRouter(prefix="/patients", tags=["patients"])


@router.get("")
async def list_patients(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    risk: Optional[str] = Query(None, description="HIGH, MEDIUM, or LOW"),
    search: Optional[str] = Query(None),
    date_filter: Optional[str] = Query(None, description="today, week, month"),
    db: Session = Depends(get_db),
):
    query = db.query(PatientRecord)

    if risk and risk.upper() in ["HIGH", "MEDIUM", "LOW"]:
        query = query.filter(PatientRecord.risk_level == risk.upper())

    if search:
        query = query.filter(
            or_(
                PatientRecord.patient_id.ilike(f"%{search}%"),
                PatientRecord.name.ilike(f"%{search}%"),
            )
        )

    cutoff = None
    if date_filter:
        now = datetime.now(timezone.utc)
        if date_filter == "today":
            cutoff = now.replace(hour=0, minute=0, second=0, microsecond=0)
        elif date_filter == "week":
            cutoff = now - timedelta(days=7)
        elif date_filter == "month":
            cutoff = now - timedelta(days=30)
        if cutoff:
            query = query.filter(PatientRecord.created_at >= cutoff)

    total = query.count()
    sort_col = PatientRecord.created_at.desc() if not cutoff else PatientRecord.risk_score.desc()
    patients = (query
                .order_by(sort_col)
                .offset((page - 1) * page_size)
                .limit(page_size)
                .all())

    return {
        "patients": [_to_dict(p) for p in patients],
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": max(1, (total + page_size - 1) // page_size),
    }


@router.post("")
async def add_patient(request: AddPatientRequest, db: Session = Depends(get_db)):
    extra_fields = {"name", "dob", "insurance", "location", "phone"}
    features = {k: v for k, v in request.model_dump().items() if k not in extra_fields}
    score, level, _ = ml_service.predict(features)

    patient_id = f"PT-{str(uuid.uuid4())[:8].upper()}"

    record = PatientRecord(
        patient_id             = patient_id,
        name                   = request.name,
        dob                    = request.dob,
        insurance              = request.insurance,
        location               = request.location,
        phone                  = request.phone,
        age                    = features["age"],
        gender_encoded         = features["gender_encoded"],
        num_total_visits       = features["num_total_visits"],
        num_emergency_visits   = features["num_emergency_visits"],
        num_inpatient_visits   = features["num_inpatient_visits"],
        avg_visit_duration_hrs = features["avg_visit_duration_hrs"],
        days_since_last_visit  = features["days_since_last_visit"],
        num_chronic_conditions = features["num_chronic_conditions"],
        num_medications        = features["num_medications"],
        had_emergency_visit    = features["had_emergency_visit"],
        has_diabetes           = features["has_diabetes"],
        has_hypertension       = features["has_hypertension"],
        has_heart_disease      = features["has_heart_disease"],
        has_copd               = features["has_copd"],
        readmitted_30days      = 0,
        risk_score             = score,
        risk_level             = level,
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    # Send email alert for HIGH risk patients
    if level == "HIGH":
        _, _, shap_vals = ml_service.predict(features)
        send_high_risk_alert(
            patient_name = request.name or patient_id,
            patient_id   = patient_id,
            risk_score   = score,
            risk_level   = level,
            shap_values  = shap_vals,
        )

    # Save first history snapshot
    db.add(PatientRiskHistory(
        patient_id=patient_id,
        risk_score=score,
        risk_level=level,
    ))
    db.commit()

    return _to_dict(record)


@router.get("/{patient_id}")
async def get_patient(patient_id: str, db: Session = Depends(get_db)):
    patient = db.query(PatientRecord).filter(PatientRecord.patient_id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    return _to_dict(patient)


@router.delete("/{patient_id}")
async def delete_patient(patient_id: str, db: Session = Depends(get_db)):
    patient = db.query(PatientRecord).filter(PatientRecord.patient_id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    db.delete(patient)
    db.commit()
    return {"message": f"Patient {patient_id} deleted"}


@router.put("/{patient_id}")
async def update_patient(patient_id: str, request: AddPatientRequest, db: Session = Depends(get_db)):
    patient = db.query(PatientRecord).filter(PatientRecord.patient_id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    extra_fields = {"name", "dob", "insurance", "location", "phone"}
    features = {k: v for k, v in request.model_dump().items() if k not in extra_fields}
    score, level, _ = ml_service.predict(features)

    for key, val in features.items():
        setattr(patient, key, val)
    if request.name is not None:
        patient.name = request.name
    patient.dob       = request.dob
    patient.insurance = request.insurance
    patient.location  = request.location
    patient.phone     = request.phone
    patient.risk_score = score
    patient.risk_level = level

    # Save history snapshot on every update
    db.add(PatientRiskHistory(
        patient_id=patient_id,
        risk_score=score,
        risk_level=level,
    ))
    db.commit()
    db.refresh(patient)
    return _to_dict(patient)


@router.get("/{patient_id}/history")
async def get_patient_history(patient_id: str, db: Session = Depends(get_db)):
    records = (db.query(PatientRiskHistory)
               .filter(PatientRiskHistory.patient_id == patient_id)
               .order_by(PatientRiskHistory.recorded_at.asc())
               .all())
    return {
        "patient_id": patient_id,
        "history": [
            {
                "risk_score": r.risk_score,
                "risk_level": r.risk_level,
                "recorded_at": r.recorded_at.isoformat() if r.recorded_at else None,
            }
            for r in records
        ]
    }


@router.get("/{patient_id}/shap")
async def get_patient_shap(patient_id: str, db: Session = Depends(get_db)):
    patient = db.query(PatientRecord).filter(PatientRecord.patient_id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    shap_vals = ml_service.get_shap_for_patient_data(_to_features(patient))
    return {"patient_id": patient_id, "shap_values": shap_vals}


def _to_dict(p: PatientRecord) -> dict:
    return {
        "patient_id":             p.patient_id,
        "name":                   p.name,
        "dob":                    p.dob,
        "insurance":              p.insurance,
        "location":               p.location,
        "phone":                  p.phone,
        "created_at":             p.created_at.isoformat() if p.created_at else None,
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
        "risk_score":             p.risk_score,
        "risk_level":             p.risk_level,
    }


def _to_features(p: PatientRecord) -> dict:
    return {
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
    }
