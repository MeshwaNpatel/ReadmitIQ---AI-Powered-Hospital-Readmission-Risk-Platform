export interface Patient {
  patient_id: string;
  name: string | null;
  dob: string | null;
  insurance: string | null;
  location: string | null;
  phone: string | null;
  created_at: string | null;
  age: number;
  gender_encoded: number;
  num_total_visits: number;
  num_emergency_visits: number;
  num_inpatient_visits: number;
  avg_visit_duration_hrs: number;
  days_since_last_visit: number;
  num_chronic_conditions: number;
  num_medications: number;
  had_emergency_visit: number;
  has_diabetes: number;
  has_hypertension: number;
  has_heart_disease: number;
  has_copd: number;
  risk_score: number;
  risk_level: "HIGH" | "MEDIUM" | "LOW";
  readmitted_30days: number;
}

export interface PatientListResponse {
  patients: Patient[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface ShapValues {
  [feature: string]: number;
}

export interface PredictResponse {
  risk_score: number;
  risk_level: "HIGH" | "MEDIUM" | "LOW";
  shap_values: ShapValues;
}

export interface CohortEntry {
  label: string;
  count: number;
  avg_risk_score: number;
  high_count: number;
  medium_count: number;
  low_count: number;
  high_pct: number;
  avg_medications: number;
  avg_age: number;
}

export interface Medication {
  id: number;
  patient_id: string;
  drug_name: string;
  dose: string | null;
  status: "active" | "stopped";
  reason: string | null;
  started_at: string;
  stopped_at: string | null;
  added_by: string | null;
}

export interface TimelineEvent {
  type:
    | "risk_change"
    | "note"
    | "intervention_created"
    | "intervention_completed"
    | "medication_started"
    | "medication_stopped";
  id: number;
  timestamp: string;
  // risk_change
  risk_score?: number;
  risk_level?: string;
  // note
  text?: string;
  author?: string;
  // intervention
  action?: string;
  // medication
  drug_name?: string;
  dose?: string | null;
  reason?: string | null;
  added_by?: string | null;
}

export interface Intervention {
  id: number;
  patient_id: string;
  action: string;
  status: "open" | "done";
  author: string;
  created_at: string;
  resolved_at: string | null;
}

export interface EscalationEntry {
  patient_id: string;
  name: string | null;
  current_score: number;
  current_level: "HIGH" | "MEDIUM" | "LOW";
  previous_score: number;
  previous_level: "HIGH" | "MEDIUM" | "LOW";
  delta: number;
  latest_at: string;
}

export interface EscalationsResponse {
  escalations: EscalationEntry[];
  total: number;
}

export interface AnalyticsSummary {
  total_patients: number;
  high_risk_count: number;
  medium_risk_count: number;
  low_risk_count: number;
  readmission_rate: number;
  avg_risk_score: number;
  risk_by_age_group: Array<{ age_group: string; avg_risk_score: number }>;
  top_risk_factors: Array<{ feature: string; importance: number }>;
}
