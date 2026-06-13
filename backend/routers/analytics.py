from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func, text
import pandas as pd
from database import get_db, PatientRecord
from services.ml_service import ml_service

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("/summary")
async def get_summary(db: Session = Depends(get_db)):
    total       = db.query(func.count(PatientRecord.patient_id)).scalar()
    high        = db.query(func.count(PatientRecord.patient_id)).filter(PatientRecord.risk_level == "HIGH").scalar()
    medium      = db.query(func.count(PatientRecord.patient_id)).filter(PatientRecord.risk_level == "MEDIUM").scalar()
    low         = db.query(func.count(PatientRecord.patient_id)).filter(PatientRecord.risk_level == "LOW").scalar()
    readmit_avg = db.query(func.avg(PatientRecord.readmitted_30days)).scalar() or 0.0
    risk_avg    = db.query(func.avg(PatientRecord.risk_score)).scalar() or 0.0

    # Risk by age group — pull from DB
    rows = db.query(PatientRecord.age, PatientRecord.risk_score).all()
    df = pd.DataFrame(rows, columns=["age", "risk_score"])
    df["age_group"] = pd.cut(df["age"], bins=[0, 30, 45, 60, 75, 100],
                              labels=["<30", "30-44", "45-59", "60-74", "75+"])
    age_risk = (df.groupby("age_group", observed=True)["risk_score"]
                  .mean().round(4).reset_index())
    age_risk.columns = ["age_group", "avg_risk_score"]

    # Top feature importances — still from ML model (unchanged)
    importances = ml_service.model.feature_importances_
    top_factors = sorted(
        [{"feature": n, "importance": round(float(v), 4)}
         for n, v in zip(ml_service.feature_names, importances)],
        key=lambda x: x["importance"], reverse=True
    )[:5]

    return {
        "total_patients":    total,
        "high_risk_count":   high,
        "medium_risk_count": medium,
        "low_risk_count":    low,
        "readmission_rate":  round(float(readmit_avg), 4),
        "avg_risk_score":    round(float(risk_avg), 4),
        "risk_by_age_group": age_risk.to_dict("records"),
        "top_risk_factors":  top_factors,
    }


@router.get("/cohorts")
async def get_cohorts(db: Session = Depends(get_db)):
    """
    Returns risk stats for each condition cohort.
    Cohorts overlap — a patient with multiple conditions appears in each.
    """
    all_rows = db.query(
        PatientRecord.risk_score,
        PatientRecord.risk_level,
        PatientRecord.num_medications,
        PatientRecord.age,
        PatientRecord.has_diabetes,
        PatientRecord.has_hypertension,
        PatientRecord.has_heart_disease,
        PatientRecord.has_copd,
        PatientRecord.num_chronic_conditions,
    ).all()

    def stats(subset):
        if not subset:
            return None
        n = len(subset)
        high   = sum(1 for r in subset if r.risk_level == "HIGH")
        medium = sum(1 for r in subset if r.risk_level == "MEDIUM")
        low    = sum(1 for r in subset if r.risk_level == "LOW")
        return {
            "count":           n,
            "avg_risk_score":  round(sum(r.risk_score      for r in subset) / n, 4),
            "high_count":      high,
            "medium_count":    medium,
            "low_count":       low,
            "high_pct":        round(high / n, 4),
            "avg_medications": round(sum(r.num_medications for r in subset) / n, 2),
            "avg_age":         round(sum(r.age             for r in subset) / n, 1),
        }

    cohort_defs = [
        ("Multi-Condition", lambda r: r.num_chronic_conditions >= 2),
        ("Diabetes",        lambda r: r.has_diabetes      == 1),
        ("Hypertension",    lambda r: r.has_hypertension  == 1),
        ("Heart Disease",   lambda r: r.has_heart_disease == 1),
        ("COPD",            lambda r: r.has_copd          == 1),
        ("No Conditions",   lambda r: r.num_chronic_conditions == 0),
    ]

    result = []
    for label, predicate in cohort_defs:
        s = stats([r for r in all_rows if predicate(r)])
        if s:
            result.append({"label": label, **s})

    return {"cohorts": result}


@router.get("/escalations")
async def get_escalations(
    min_delta: float = Query(default=0.0, description="Minimum risk score increase (0–1)"),
    limit:     int   = Query(default=100, le=500),
    db: Session = Depends(get_db),
):
    """
    Returns patients whose risk score rose between their two most recent
    history snapshots, sorted by largest increase first.
    """
    sql = text("""
        WITH ranked AS (
            SELECT
                patient_id,
                risk_score,
                risk_level,
                recorded_at,
                ROW_NUMBER() OVER (PARTITION BY patient_id ORDER BY recorded_at DESC) AS rn
            FROM patient_risk_history
        ),
        latest   AS (SELECT * FROM ranked WHERE rn = 1),
        previous AS (SELECT * FROM ranked WHERE rn = 2)
        SELECT
            l.patient_id,
            pt.name,
            l.risk_score   AS current_score,
            l.risk_level   AS current_level,
            pr.risk_score  AS previous_score,
            pr.risk_level  AS previous_level,
            (l.risk_score - pr.risk_score) AS delta,
            l.recorded_at  AS latest_at
        FROM latest l
        JOIN previous pr ON l.patient_id = pr.patient_id
        JOIN patients  pt ON l.patient_id = pt.patient_id
        WHERE (l.risk_score - pr.risk_score) >= :min_delta
        ORDER BY delta DESC
        LIMIT :limit
    """)
    rows = db.execute(sql, {"min_delta": min_delta, "limit": limit}).fetchall()
    return {
        "escalations": [
            {
                "patient_id":     r.patient_id,
                "name":           r.name,
                "current_score":  round(float(r.current_score), 4),
                "current_level":  r.current_level,
                "previous_score": round(float(r.previous_score), 4),
                "previous_level": r.previous_level,
                "delta":          round(float(r.delta), 4),
                "latest_at":      r.latest_at.isoformat() if r.latest_at else None,
            }
            for r in rows
        ],
        "total": len(rows),
    }
