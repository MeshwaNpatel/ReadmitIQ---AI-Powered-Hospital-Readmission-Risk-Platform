"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { fetchPatientById, fetchPatientShap } from "@/lib/api";
import { RiskGauge } from "@/components/patients/RiskGauge";
import { RiskBadge } from "@/components/patients/RiskBadge";
import { RiskTrendChart } from "@/components/patients/RiskTrendChart";
import { NotesTimeline } from "@/components/patients/NotesTimeline";
import { InterventionTracker } from "@/components/patients/InterventionTracker";
import { MedicationTracker } from "@/components/patients/MedicationTracker";
import { TrajectoryCard } from "@/components/patients/TrajectoryCard";
import { UnifiedTimeline } from "@/components/patients/UnifiedTimeline";
import { DownloadReportButton } from "@/components/patients/DownloadReportButton";
import { ShapChart } from "@/components/prediction/ShapChart";
import { ExplainCard } from "@/components/prediction/ExplainCard";
import { Patient } from "@/lib/types";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

function formatPhone(raw: string | null): string {
  if (!raw) return "—";
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10)
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  if (digits.length === 11 && digits[0] === "1")
    return `(${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
  return raw; // return as-is if already formatted or unusual length
}

interface HistoryPoint {
  risk_score: number;
  risk_level: string;
  recorded_at: string;
}

function DeleteButton({ patientId }: { patientId: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting]     = useState(false);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await fetch(`${API_URL}/patients/${patientId}`, { method: "DELETE" });
      router.push("/patients");
    } catch {
      setDeleting(false);
      setConfirming(false);
    }
  };

  if (confirming) {
    return (
      <div className="flex items-center gap-2">
        <span className="text-sm text-gray-600">Delete patient?</span>
        <button
          onClick={handleDelete}
          disabled={deleting}
          className="px-3 py-2 bg-red-600 text-white rounded-lg text-sm hover:bg-red-700 disabled:opacity-50"
        >
          {deleting ? "Deleting…" : "Yes, delete"}
        </button>
        <button
          onClick={() => setConfirming(false)}
          className="px-3 py-2 border border-gray-200 text-gray-600 rounded-lg text-sm hover:bg-gray-50"
        >
          Cancel
        </button>
      </div>
    );
  }

  return (
    <button
      onClick={() => setConfirming(true)}
      className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
      title="Delete patient"
    >
      <span className="material-symbols-outlined text-[18px]">delete</span>
    </button>
  );
}

export default function PatientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [patient, setPatient]         = useState<Patient | null>(null);
  const [shap, setShap]               = useState<Record<string, number> | null>(null);
  const [history, setHistory]         = useState<HistoryPoint[]>([]);
  const [explanation, setExplanation] = useState<string>("");
  const [notFound, setNotFound]       = useState(false);
  const [loading, setLoading]         = useState(true);

  useEffect(() => {
    Promise.all([
      fetchPatientById(id),
      fetchPatientShap(id),
      fetch(`${API_URL}/patients/${id}/history`).then((r) => r.json()),
    ])
      .then(([patientData, shapData, historyData]) => {
        setPatient(patientData);
        setShap(shapData.shap_values);
        setHistory(historyData.history || []);
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-gray-400 text-sm">Loading patient…</div>
      </div>
    );
  }

  if (notFound || !patient) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <p className="text-xl font-semibold text-gray-900">Patient not found</p>
        <button
          onClick={() => router.back()}
          className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm hover:bg-indigo-700"
        >
          ← Back
        </button>
      </div>
    );
  }

  const conditionFlags = [
    { label: "Diabetes",      active: !!patient.has_diabetes      },
    { label: "Hypertension",  active: !!patient.has_hypertension  },
    { label: "Heart Disease", active: !!patient.has_heart_disease },
    { label: "COPD",          active: !!patient.has_copd          },
  ].filter((f) => f.active);

  const riskTier = patient.risk_level === "HIGH" ? "Tier 1" : patient.risk_level === "MEDIUM" ? "Tier 2" : "Tier 3";
  const riskTierSub = patient.risk_level === "HIGH" ? "Critical Care Path" : patient.risk_level === "MEDIUM" ? "Proactive Follow-up" : "Routine Monitoring";
  const riskTierColor = patient.risk_level === "HIGH" ? "text-red-600" : patient.risk_level === "MEDIUM" ? "text-amber-600" : "text-green-600";

  const statsGrid = [
    { label: "Annual Visits",  value: patient.num_total_visits,    sub: "total visits",    subColor: "text-gray-400" },
    { label: "Medications",    value: patient.num_medications,     sub: "active Rx",       subColor: "text-gray-400" },
    { label: "Admissions",     value: patient.num_inpatient_visits, sub: `${patient.days_since_last_visit}d since last visit`, subColor: patient.days_since_last_visit > 90 ? "text-red-500" : "text-gray-400" },
    { label: "Risk Tier",      value: riskTier,                    sub: riskTierSub,       subColor: riskTierColor, valueColor: riskTierColor },
  ];

  return (
    <div className="min-h-screen flex flex-col">

      {/* TopAppBar */}
      <header className="sticky top-0 bg-white border-b border-gray-200 h-16 flex items-center justify-between px-6 z-30 shadow-sm">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.back()}
            className="flex items-center text-indigo-600 font-bold text-sm hover:opacity-80 transition-opacity"
          >
            <span className="material-symbols-outlined text-[20px]">arrow_back</span>
            <span className="ml-1">Back</span>
          </button>
          <h2 className="text-base font-semibold text-gray-900 ml-2">
            Patient Detail{" "}
            <span className="text-gray-400 font-normal text-sm">#{id.slice(0, 8)}</span>
          </h2>
        </div>
        <div className="flex items-center gap-2">
          {shap && (
            <DownloadReportButton
              patient={patient}
              shapValues={shap}
              explanation={explanation}
              history={history}
            />
          )}
          <Link
            href={`/patients/${patient.patient_id}/edit`}
            className="flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:opacity-90 transition-all shadow-sm gap-2"
          >
            <span className="material-symbols-outlined text-[16px]">edit</span>
            <span className="hidden sm:inline">Edit Patient</span>
          </Link>
          <DeleteButton patientId={patient.patient_id} />
        </div>
      </header>

      {/* Content */}
      <div className="p-6 max-w-[1280px] mx-auto w-full space-y-6">

        {/* Hero: Risk Gauge + Demographics + Mini Stats */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

          {/* Gauge + Demographics */}
          <div className="lg:col-span-8 bg-white p-6 rounded-xl border border-gray-200 shadow-sm flex flex-col md:flex-row gap-8">
            {/* Circular Gauge */}
            <div className="flex flex-col items-center justify-center shrink-0">
              <RiskGauge score={patient.risk_score} />
              <div className="mt-3">
                <RiskBadge level={patient.risk_level} />
              </div>
              {patient.readmitted_30days === 1 && (
                <span className="mt-2 text-[11px] bg-red-100 text-red-800 px-2 py-1 rounded-full font-bold">
                  Readmitted 30d
                </span>
              )}
            </div>

            {/* Demographics */}
            <div className="flex-1 grid grid-cols-2 gap-y-5">
              <div className="space-y-1">
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Name</p>
                <p className="text-lg font-bold text-gray-900">{patient.name || "—"}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">DOB / Age</p>
                <p className="text-base font-semibold text-gray-900">
                  {patient.dob
                    ? `${new Date(patient.dob).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} (${patient.age}y)`
                    : `${patient.age}y`}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Gender</p>
                <p className="text-base font-semibold text-gray-900">
                  {patient.gender_encoded === 1 ? "Male" : "Female"}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Insurance</p>
                <p className="text-base font-semibold text-gray-900">{patient.insurance || "—"}</p>
              </div>

              {/* Location + Phone row */}
              <div className="col-span-2 pt-3 border-t border-gray-100 flex flex-wrap gap-5">
                <div className="flex items-center gap-1.5 text-gray-600">
                  <span className="material-symbols-outlined text-indigo-500 text-[18px]">location_on</span>
                  <span className="text-sm font-medium">{patient.location || "—"}</span>
                </div>
                <div className="flex items-center gap-1.5 text-gray-600">
                  <span className="material-symbols-outlined text-indigo-500 text-[18px]">call</span>
                  <span className="text-sm font-medium">{formatPhone(patient.phone)}</span>
                </div>
              </div>

              {conditionFlags.length > 0 && (
                <div className="col-span-2 pt-2 border-t border-gray-100">
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Conditions</p>
                  <div className="flex flex-wrap gap-2">
                    {conditionFlags.map((f) => (
                      <span key={f.label} className="px-3 py-1 bg-indigo-50 text-indigo-700 rounded-full text-xs font-semibold">
                        {f.label}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Mini stat cards (2×2 grid) */}
          <div className="lg:col-span-4 grid grid-cols-2 gap-4">
            {statsGrid.map((s) => (
              <div key={s.label} className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col justify-center gap-1">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">{s.label}</p>
                <p className={`text-3xl font-bold ${s.valueColor ?? "text-indigo-700"}`}>{s.value}</p>
                <p className={`text-[11px] font-bold mt-0.5 ${s.subColor}`}>{s.sub}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Analysis row: Risk Trend + SHAP */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm flex flex-col h-full">
            <h3 className="text-base font-semibold text-gray-900 mb-4">Risk Score Trend</h3>
            <RiskTrendChart history={history} />
          </div>

          {shap && (
            <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
              <h3 className="text-base font-semibold text-gray-900 mb-2">Risk Factor Importance (SHAP)</h3>
              <p className="text-xs text-gray-400 mb-4">Red bars increase readmission risk · Green bars decrease it</p>
              <ShapChart shapValues={shap} />
            </div>
          )}
        </div>

        {/* AI Insights row: Explanation + Trajectory */}
        {shap && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            <ExplainCard
              riskScore={patient.risk_score}
              shapValues={shap}
              age={patient.age}
              numEmergencyVisits={patient.num_emergency_visits}
              numChronicConditions={patient.num_chronic_conditions}
              onExplanationGenerated={setExplanation}
            />
            <TrajectoryCard patientId={patient.patient_id} />
          </div>
        )}

        {/* Medications + Interventions */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          <div className="lg:col-span-2 h-full">
            <MedicationTracker patientId={patient.patient_id} />
          </div>
          <div className="h-full">
            <InterventionTracker patientId={patient.patient_id} />
          </div>
        </div>

        {/* Notes + Unified Timeline */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          <NotesTimeline patientId={patient.patient_id} />
          <UnifiedTimeline patientId={patient.patient_id} />
        </div>

      </div>
    </div>
  );
}
