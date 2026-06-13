from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from database import get_db, PatientNote, PatientRecord

router = APIRouter(prefix="/patients", tags=["notes"])


class NoteCreate(BaseModel):
    note: str
    author: str


@router.get("/{patient_id}/notes")
async def get_notes(patient_id: str, db: Session = Depends(get_db)):
    patient = db.query(PatientRecord).filter(
        PatientRecord.patient_id == patient_id
    ).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    notes = (db.query(PatientNote)
             .filter(PatientNote.patient_id == patient_id)
             .order_by(PatientNote.created_at.desc())
             .all())

    return {
        "patient_id": patient_id,
        "notes": [
            {
                "id":         n.id,
                "note":       n.note,
                "author":     n.author,
                "created_at": n.created_at.isoformat() if n.created_at else None,
            }
            for n in notes
        ]
    }


@router.post("/{patient_id}/notes")
async def add_note(patient_id: str, body: NoteCreate, db: Session = Depends(get_db)):
    patient = db.query(PatientRecord).filter(
        PatientRecord.patient_id == patient_id
    ).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    if not body.note.strip():
        raise HTTPException(status_code=400, detail="Note cannot be empty")

    note = PatientNote(
        patient_id = patient_id,
        note       = body.note.strip(),
        author     = body.author,
    )
    db.add(note)
    db.commit()
    db.refresh(note)

    return {
        "id":         note.id,
        "note":       note.note,
        "author":     note.author,
        "created_at": note.created_at.isoformat() if note.created_at else None,
    }


@router.delete("/{patient_id}/notes/{note_id}")
async def delete_note(patient_id: str, note_id: int, db: Session = Depends(get_db)):
    note = db.query(PatientNote).filter(
        PatientNote.id == note_id,
        PatientNote.patient_id == patient_id,
    ).first()
    if not note:
        raise HTTPException(status_code=404, detail="Note not found")

    db.delete(note)
    db.commit()
    return {"message": "Note deleted"}
