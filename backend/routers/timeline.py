from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import (
    get_db, PatientRecord,
    PatientNote, PatientIntervention, PatientMedication, PatientRiskHistory
)
from services.llm_service import get_trajectory_summary

router = APIRouter(prefix="/patients", tags=["timeline"])


@router.get("/{patient_id}/timeline")
async def get_timeline(patient_id: str, db: Session = Depends(get_db)):
    """Returns all patient activity events merged and sorted newest-first."""
    if not db.query(PatientRecord).filter(PatientRecord.patient_id == patient_id).first():
        raise HTTPException(status_code=404, detail="Patient not found")

    events = []

    # Risk history snapshots
    for h in db.query(PatientRiskHistory).filter(PatientRiskHistory.patient_id == patient_id).all():
        events.append({
            "type":       "risk_change",
            "id":         h.id,
            "risk_score": round(h.risk_score, 4),
            "risk_level": h.risk_level,
            "timestamp":  h.recorded_at.isoformat() if h.recorded_at else None,
        })

    # Clinical notes
    for n in db.query(PatientNote).filter(PatientNote.patient_id == patient_id).all():
        events.append({
            "type":      "note",
            "id":        n.id,
            "text":      n.note,
            "author":    n.author,
            "timestamp": n.created_at.isoformat() if n.created_at else None,
        })

    # Interventions — one event when created, one when completed
    for i in db.query(PatientIntervention).filter(PatientIntervention.patient_id == patient_id).all():
        events.append({
            "type":      "intervention_created",
            "id":        i.id,
            "action":    i.action,
            "author":    i.author,
            "timestamp": i.created_at.isoformat() if i.created_at else None,
        })
        if i.resolved_at:
            events.append({
                "type":      "intervention_completed",
                "id":        i.id,
                "action":    i.action,
                "author":    i.author,
                "timestamp": i.resolved_at.isoformat(),
            })

    # Medications — started + stopped events
    for m in db.query(PatientMedication).filter(PatientMedication.patient_id == patient_id).all():
        events.append({
            "type":      "medication_started",
            "id":        m.id,
            "drug_name": m.drug_name,
            "dose":      m.dose,
            "reason":    m.reason,
            "added_by":  m.added_by,
            "timestamp": m.started_at.isoformat() if m.started_at else None,
        })
        if m.stopped_at:
            events.append({
                "type":      "medication_stopped",
                "id":        m.id,
                "drug_name": m.drug_name,
                "dose":      m.dose,
                "reason":    m.reason,
                "timestamp": m.stopped_at.isoformat(),
            })

    events = [e for e in events if e.get("timestamp")]
    events.sort(key=lambda e: e["timestamp"], reverse=True)

    return {"patient_id": patient_id, "events": events, "total": len(events)}


@router.post("/{patient_id}/trajectory")
async def generate_trajectory(patient_id: str, db: Session = Depends(get_db)):
    """Generates an AI bullet-point summary of the patient's clinical trajectory."""
    patient = db.query(PatientRecord).filter(PatientRecord.patient_id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    # Build conditions list
    conditions = []
    if patient.has_diabetes:     conditions.append("Diabetes")
    if patient.has_hypertension: conditions.append("Hypertension")
    if patient.has_heart_disease:conditions.append("Heart Disease")
    if patient.has_copd:         conditions.append("COPD")

    # Risk history (newest first, up to 10)
    history = (
        db.query(PatientRiskHistory)
        .filter(PatientRiskHistory.patient_id == patient_id)
        .order_by(PatientRiskHistory.recorded_at.desc())
        .limit(10).all()
    )
    history_scores = [round(h.risk_score, 4) for h in history]

    # Active medications (up to 10)
    meds = (
        db.query(PatientMedication)
        .filter(PatientMedication.patient_id == patient_id, PatientMedication.status == "active")
        .order_by(PatientMedication.started_at.desc())
        .limit(10).all()
    )
    active_meds = [f"{m.drug_name}{f' {m.dose}' if m.dose else ''}" for m in meds]

    # Recent interventions (up to 5)
    interventions = (
        db.query(PatientIntervention)
        .filter(PatientIntervention.patient_id == patient_id)
        .order_by(PatientIntervention.created_at.desc())
        .limit(5).all()
    )
    recent_interventions = [
        f"{i.action} ({'done' if i.status == 'done' else 'open'})" for i in interventions
    ]

    # Recent notes (up to 5)
    notes = (
        db.query(PatientNote)
        .filter(PatientNote.patient_id == patient_id)
        .order_by(PatientNote.created_at.desc())
        .limit(5).all()
    )
    recent_notes = [n.note[:120] for n in notes]

    data = {
        "age":                  patient.age,
        "gender_encoded":       patient.gender_encoded,
        "risk_score":           patient.risk_score,
        "risk_level":           patient.risk_level,
        "conditions":           conditions,
        "num_medications":      patient.num_medications,
        "risk_history_scores":  history_scores,
        "active_medications":   active_meds,
        "recent_interventions": recent_interventions,
        "recent_notes":         recent_notes,
    }

    summary = await get_trajectory_summary(data)
    return {"patient_id": patient_id, "trajectory": summary}
