from pydantic import BaseModel
from typing import Optional, List, Dict


class PatientSummary(BaseModel):
    patient_id: str
    age: int
    gender: str
    risk_score: float
    risk_level: str          # "HIGH", "MEDIUM", "LOW"
    readmitted_30days: int


class PatientDetail(BaseModel):
    patient_id: str
    age: int
    gender_encoded: int
    num_total_visits: int
    num_emergency_visits: int
    num_inpatient_visits: int
    avg_visit_duration_hrs: float
    days_since_last_visit: int
    num_chronic_conditions: int
    num_medications: int
    had_emergency_visit: int
    has_diabetes: int
    has_hypertension: int
    has_heart_disease: int
    has_copd: int
    risk_score: float
    risk_level: str
    readmitted_30days: int


class PredictRequest(BaseModel):
    age: int
    gender_encoded: int
    num_total_visits: int
    num_emergency_visits: int
    num_inpatient_visits: int
    avg_visit_duration_hrs: float
    days_since_last_visit: int
    num_chronic_conditions: int
    num_medications: int
    had_emergency_visit: int
    has_diabetes: int
    has_hypertension: int
    has_heart_disease: int
    has_copd: int


class AddPatientRequest(PredictRequest):
    name:      Optional[str] = None
    dob:       Optional[str] = None
    insurance: Optional[str] = None
    location:  Optional[str] = None
    phone:     Optional[str] = None


class PredictResponse(BaseModel):
    risk_score: float
    risk_level: str
    shap_values: Dict[str, float]


class ExplainRequest(BaseModel):
    patient_id: Optional[str] = None
    risk_score: float
    shap_values: Dict[str, float]
    age: int
    num_emergency_visits: int
    num_chronic_conditions: int


class ExplainResponse(BaseModel):
    explanation: str


class AnalyticsSummary(BaseModel):
    total_patients: int
    high_risk_count: int
    medium_risk_count: int
    low_risk_count: int
    readmission_rate: float
    avg_risk_score: float
    risk_by_age_group: List[Dict]
    top_risk_factors: List[Dict]
