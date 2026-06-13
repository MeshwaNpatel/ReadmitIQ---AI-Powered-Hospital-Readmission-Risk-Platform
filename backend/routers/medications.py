from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional
from datetime import datetime, timezone
from database import get_db, PatientRecord, PatientMedication

router = APIRouter(prefix="/patients", tags=["medications"])


class MedicationCreate(BaseModel):
    drug_name: str
    dose:      Optional[str] = None
    reason:    Optional[str] = None
    added_by:  Optional[str] = None
    status:    Optional[str] = "active"   # "active" | "stopped"


class MedicationStop(BaseModel):
    reason: Optional[str] = None


def _serialize(m: PatientMedication) -> dict:
    return {
        "id":         m.id,
        "patient_id": m.patient_id,
        "drug_name":  m.drug_name,
        "dose":       m.dose,
        "status":     m.status,
        "reason":     m.reason,
        "started_at": m.started_at.isoformat() if m.started_at else None,
        "stopped_at": m.stopped_at.isoformat() if m.stopped_at else None,
        "added_by":   m.added_by,
    }


@router.get("/{patient_id}/medications")
async def get_medications(patient_id: str, db: Session = Depends(get_db)):
    if not db.query(PatientRecord).filter(PatientRecord.patient_id == patient_id).first():
        raise HTTPException(status_code=404, detail="Patient not found")

    rows = (
        db.query(PatientMedication)
        .filter(PatientMedication.patient_id == patient_id)
        .order_by(PatientMedication.status.asc(), PatientMedication.started_at.desc())
        .all()
    )
    return {"patient_id": patient_id, "medications": [_serialize(r) for r in rows]}


@router.post("/{patient_id}/medications", status_code=201)
async def add_medication(patient_id: str, body: MedicationCreate, db: Session = Depends(get_db)):
    if not db.query(PatientRecord).filter(PatientRecord.patient_id == patient_id).first():
        raise HTTPException(status_code=404, detail="Patient not found")

    if not body.drug_name.strip():
        raise HTTPException(status_code=400, detail="Drug name cannot be empty")

    is_stopped = body.status == "stopped"
    row = PatientMedication(
        patient_id=patient_id,
        drug_name=body.drug_name.strip(),
        dose=body.dose.strip() if body.dose else None,
        reason=body.reason.strip() if body.reason else None,
        added_by=body.added_by or "Anonymous",
        status="stopped" if is_stopped else "active",
        stopped_at=datetime.now(timezone.utc) if is_stopped else None,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return _serialize(row)


@router.patch("/{patient_id}/medications/{med_id}/stop")
async def stop_medication(patient_id: str, med_id: int, body: MedicationStop, db: Session = Depends(get_db)):
    row = db.query(PatientMedication).filter(
        PatientMedication.id == med_id,
        PatientMedication.patient_id == patient_id,
    ).first()
    if not row:
        raise HTTPException(status_code=404, detail="Medication not found")

    row.status     = "stopped"
    row.stopped_at = datetime.now(timezone.utc)
    if body.reason:
        row.reason = body.reason.strip()
    db.commit()
    db.refresh(row)
    return _serialize(row)


@router.delete("/{patient_id}/medications/{med_id}")
async def delete_medication(patient_id: str, med_id: int, db: Session = Depends(get_db)):
    row = db.query(PatientMedication).filter(
        PatientMedication.id == med_id,
        PatientMedication.patient_id == patient_id,
    ).first()
    if not row:
        raise HTTPException(status_code=404, detail="Medication not found")

    db.delete(row)
    db.commit()
    return {"message": "Medication deleted"}
