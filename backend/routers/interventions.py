from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional
from datetime import datetime, timezone
from database import get_db, PatientRecord, PatientIntervention

router = APIRouter(prefix="/patients", tags=["interventions"])


class InterventionCreate(BaseModel):
    action: str
    author: str


class InterventionUpdate(BaseModel):
    status: str  # "open" | "done"


def _serialize(i: PatientIntervention) -> dict:
    return {
        "id":          i.id,
        "patient_id":  i.patient_id,
        "action":      i.action,
        "status":      i.status,
        "author":      i.author,
        "created_at":  i.created_at.isoformat() if i.created_at else None,
        "resolved_at": i.resolved_at.isoformat() if i.resolved_at else None,
    }


@router.get("/{patient_id}/interventions")
async def get_interventions(patient_id: str, db: Session = Depends(get_db)):
    if not db.query(PatientRecord).filter(PatientRecord.patient_id == patient_id).first():
        raise HTTPException(status_code=404, detail="Patient not found")

    rows = (
        db.query(PatientIntervention)
        .filter(PatientIntervention.patient_id == patient_id)
        .order_by(PatientIntervention.status.asc(), PatientIntervention.created_at.desc())
        .all()
    )
    return {"patient_id": patient_id, "interventions": [_serialize(r) for r in rows]}


@router.post("/{patient_id}/interventions", status_code=201)
async def add_intervention(patient_id: str, body: InterventionCreate, db: Session = Depends(get_db)):
    if not db.query(PatientRecord).filter(PatientRecord.patient_id == patient_id).first():
        raise HTTPException(status_code=404, detail="Patient not found")

    if not body.action.strip():
        raise HTTPException(status_code=400, detail="Action cannot be empty")

    row = PatientIntervention(
        patient_id=patient_id,
        action=body.action.strip(),
        author=body.author or "Anonymous",
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return _serialize(row)


@router.patch("/{patient_id}/interventions/{intervention_id}")
async def update_intervention(
    patient_id: str,
    intervention_id: int,
    body: InterventionUpdate,
    db: Session = Depends(get_db),
):
    row = db.query(PatientIntervention).filter(
        PatientIntervention.id == intervention_id,
        PatientIntervention.patient_id == patient_id,
    ).first()
    if not row:
        raise HTTPException(status_code=404, detail="Intervention not found")

    if body.status not in ("open", "done"):
        raise HTTPException(status_code=400, detail="status must be 'open' or 'done'")

    row.status = body.status
    row.resolved_at = datetime.now(timezone.utc) if body.status == "done" else None
    db.commit()
    db.refresh(row)
    return _serialize(row)


@router.delete("/{patient_id}/interventions/{intervention_id}")
async def delete_intervention(patient_id: str, intervention_id: int, db: Session = Depends(get_db)):
    row = db.query(PatientIntervention).filter(
        PatientIntervention.id == intervention_id,
        PatientIntervention.patient_id == patient_id,
    ).first()
    if not row:
        raise HTTPException(status_code=404, detail="Intervention not found")

    db.delete(row)
    db.commit()
    return {"message": "Intervention deleted"}
