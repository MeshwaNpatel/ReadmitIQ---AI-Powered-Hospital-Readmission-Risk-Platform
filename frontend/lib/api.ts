const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export async function fetchPatients(params?: {
  page?: number;
  pageSize?: number;
  risk?: string;
  search?: string;
  dateFilter?: string;
}) {
  const q = new URLSearchParams();
  if (params?.page)        q.set("page",        String(params.page));
  if (params?.pageSize)    q.set("page_size",   String(params.pageSize));
  if (params?.risk)        q.set("risk",        params.risk);
  if (params?.search)      q.set("search",      params.search);
  if (params?.dateFilter)  q.set("date_filter", params.dateFilter);
  const res = await fetch(`${API_URL}/patients?${q}`);
  if (!res.ok) throw new Error("Failed to fetch patients");
  return res.json();
}

export async function fetchPatientById(id: string) {
  const res = await fetch(`${API_URL}/patients/${id}`);
  if (!res.ok) throw new Error("Patient not found");
  return res.json();
}

export async function fetchPatientShap(id: string) {
  const res = await fetch(`${API_URL}/patients/${id}/shap`);
  if (!res.ok) throw new Error("SHAP not found");
  return res.json();
}

export async function predictRisk(features: Record<string, number>) {
  const res = await fetch(`${API_URL}/predict`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(features),
  });
  if (!res.ok) throw new Error("Prediction failed");
  return res.json();
}

export async function getExplanation(payload: {
  risk_score: number;
  shap_values: Record<string, number>;
  age: number;
  num_emergency_visits: number;
  num_chronic_conditions: number;
}) {
  const res = await fetch(`${API_URL}/explain`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Explanation failed");
  return res.json();
}

export async function fetchAnalyticsSummary() {
  const res = await fetch(`${API_URL}/analytics/summary`);
  if (!res.ok) throw new Error("Analytics fetch failed");
  return res.json();
}

export async function fetchMedications(patientId: string) {
  const res = await fetch(`${API_URL}/patients/${patientId}/medications`);
  if (!res.ok) throw new Error("Failed to fetch medications");
  return res.json();
}

export async function addMedication(patientId: string, drug_name: string, dose: string, reason: string, added_by: string) {
  const res = await fetch(`${API_URL}/patients/${patientId}/medications`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ drug_name, dose: dose || null, reason: reason || null, added_by }),
  });
  if (!res.ok) throw new Error("Failed to add medication");
  return res.json();
}

export async function stopMedication(patientId: string, medId: number, reason: string) {
  const res = await fetch(`${API_URL}/patients/${patientId}/medications/${medId}/stop`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reason: reason || null }),
  });
  if (!res.ok) throw new Error("Failed to stop medication");
  return res.json();
}

export async function deleteMedication(patientId: string, medId: number) {
  const res = await fetch(`${API_URL}/patients/${patientId}/medications/${medId}`, { method: "DELETE" });
  if (!res.ok) throw new Error("Failed to delete medication");
  return res.json();
}

export async function fetchTimeline(patientId: string) {
  const res = await fetch(`${API_URL}/patients/${patientId}/timeline`);
  if (!res.ok) throw new Error("Failed to fetch timeline");
  return res.json();
}

export async function generateTrajectory(patientId: string) {
  const res = await fetch(`${API_URL}/patients/${patientId}/trajectory`, { method: "POST" });
  if (!res.ok) throw new Error("Failed to generate trajectory");
  return res.json();
}

export async function fetchInterventions(patientId: string) {
  const res = await fetch(`${API_URL}/patients/${patientId}/interventions`);
  if (!res.ok) throw new Error("Failed to fetch interventions");
  return res.json();
}

export async function addIntervention(patientId: string, action: string, author: string) {
  const res = await fetch(`${API_URL}/patients/${patientId}/interventions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, author }),
  });
  if (!res.ok) throw new Error("Failed to add intervention");
  return res.json();
}

export async function updateIntervention(patientId: string, interventionId: number, status: "open" | "done") {
  const res = await fetch(`${API_URL}/patients/${patientId}/interventions/${interventionId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) throw new Error("Failed to update intervention");
  return res.json();
}

export async function deleteIntervention(patientId: string, interventionId: number) {
  const res = await fetch(`${API_URL}/patients/${patientId}/interventions/${interventionId}`, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error("Failed to delete intervention");
  return res.json();
}

export async function fetchCohorts() {
  const res = await fetch(`${API_URL}/analytics/cohorts`);
  if (!res.ok) throw new Error("Cohorts fetch failed");
  return res.json();
}

export async function fetchEscalations(minDelta = 0) {
  const res = await fetch(`${API_URL}/analytics/escalations?min_delta=${minDelta}`);
  if (!res.ok) throw new Error("Escalations fetch failed");
  return res.json();
}
