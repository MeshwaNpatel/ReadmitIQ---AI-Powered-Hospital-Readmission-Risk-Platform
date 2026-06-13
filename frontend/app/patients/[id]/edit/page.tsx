"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { fetchPatientById } from "@/lib/api";
import { Patient } from "@/lib/types";

function formatPhoneInput(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 10);
  if (digits.length <= 3) return digits.length ? `(${digits}` : "";
  if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

const INSURANCE_OPTIONS = [
  "Medicare", "Medicaid", "Medicare Advantage", "Blue Cross Blue Shield",
  "Aetna", "United Health", "Cigna", "Humana", "Kaiser", "Other",
];

type FormState = {
  name: string;
  dob: string;
  insurance: string;
  location: string;
  phone: string;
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
};

const NUMERIC_FIELDS: Array<{ key: keyof FormState; label: string; min: number; max: number; icon: string }> = [
  { key: "age",                    label: "Age",                      min: 0,  max: 120,  icon: "person"         },
  { key: "num_total_visits",       label: "Total Visits",             min: 0,  max: 500,  icon: "calendar_month" },
  { key: "num_emergency_visits",   label: "Emergency Visits",         min: 0,  max: 100,  icon: "emergency"      },
  { key: "num_inpatient_visits",   label: "Inpatient Visits",         min: 0,  max: 100,  icon: "hotel"          },
  { key: "avg_visit_duration_hrs", label: "Avg Visit Duration (hrs)", min: 0,  max: 720,  icon: "schedule"       },
  { key: "days_since_last_visit",  label: "Days Since Last Visit",    min: 0,  max: 3650, icon: "history"        },
  { key: "num_chronic_conditions", label: "Chronic Conditions",       min: 0,  max: 50,   icon: "monitor_heart"  },
  { key: "num_medications",        label: "Medications",              min: 0,  max: 50,   icon: "medication"     },
];

const TOGGLE_FIELDS: Array<{ key: keyof FormState; label: string; icon: string }> = [
  { key: "had_emergency_visit", label: "Had Emergency Visit", icon: "emergency"   },
  { key: "has_diabetes",        label: "Diabetes",            icon: "glucose"     },
  { key: "has_hypertension",    label: "Hypertension",        icon: "favorite"    },
  { key: "has_heart_disease",   label: "Heart Disease",       icon: "cardiology"  },
  { key: "has_copd",            label: "COPD",                icon: "pulmonology" },
];

function patientToForm(p: Patient): FormState {
  return {
    name:                   p.name ?? "",
    dob:                    p.dob ?? "",
    insurance:              p.insurance ?? "",
    location:               p.location ?? "",
    phone:                  p.phone ?? "",
    age:                    p.age,
    gender_encoded:         p.gender_encoded,
    num_total_visits:       p.num_total_visits,
    num_emergency_visits:   p.num_emergency_visits,
    num_inpatient_visits:   p.num_inpatient_visits,
    avg_visit_duration_hrs: p.avg_visit_duration_hrs,
    days_since_last_visit:  p.days_since_last_visit,
    num_chronic_conditions: p.num_chronic_conditions,
    num_medications:        p.num_medications,
    had_emergency_visit:    p.had_emergency_visit,
    has_diabetes:           p.has_diabetes,
    has_hypertension:       p.has_hypertension,
    has_heart_disease:      p.has_heart_disease,
    has_copd:               p.has_copd,
  };
}

export default function EditPatientPage() {
  const { id } = useParams<{ id: string }>();
  const router  = useRouter();
  const [form, setForm]       = useState<FormState | null>(null);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving]   = useState(false);
  const [error, setError]     = useState("");

  useEffect(() => {
    fetchPatientById(id)
      .then((p) => { setPatient(p); setForm(patientToForm(p)); })
      .catch(() => setError("Patient not found"))
      .finally(() => setLoading(false));
  }, [id]);

  const setField = (key: keyof FormState, value: string | number) =>
    setForm((prev) => prev ? { ...prev, [key]: value } : prev);

  const handleToggle = (key: keyof FormState) =>
    setForm((prev) => prev ? { ...prev, [key]: prev[key] === 1 ? 0 : 1 } : prev);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`${API_URL}/patients/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error();
      window.location.href = `/patients/${id}`;
    } catch {
      setError("Failed to update patient. Please try again.");
      setSaving(false);
    }
  };

  const inputCls = "w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all bg-gray-50 focus:bg-white";
  const labelCls = "block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide";

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 gap-3 text-gray-400 text-sm">
        <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
        </svg>
        Loading patient…
      </div>
    );
  }

  if (!form || !patient) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <p className="text-xl font-semibold text-gray-900">Patient not found</p>
        <button onClick={() => router.back()} className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm">← Back</button>
      </div>
    );
  }

  const riskColor = patient.risk_score >= 0.6 ? "text-red-600 bg-red-50 border-red-200"
    : patient.risk_score >= 0.3 ? "text-amber-600 bg-amber-50 border-amber-200"
    : "text-indigo-600 bg-indigo-50 border-indigo-200";

  return (
    <div className="min-h-screen flex flex-col">

      {/* TopAppBar */}
      <header className="sticky top-0 z-40 bg-white border-b border-gray-200 shadow-sm h-16 w-full px-6 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <Link href={`/patients/${id}`} className="flex items-center gap-1 text-indigo-600 font-bold text-sm hover:opacity-80">
            <span className="material-symbols-outlined text-[20px]">arrow_back</span>
            <span className="hidden sm:inline">Back</span>
          </Link>
          <div className="h-6 w-px bg-gray-200" />
          <span className="material-symbols-outlined text-indigo-600 text-[20px]">edit</span>
          <h2 className="text-xl font-bold text-indigo-700">Edit Patient</h2>
          <span className="text-gray-400 font-mono text-sm hidden sm:inline">#{id.slice(0, 8)}</span>
        </div>
        {/* Current risk badge */}
        <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm font-bold ${riskColor}`}>
          <span className="material-symbols-outlined text-[16px]">monitor_heart</span>
          {(patient.risk_score * 100).toFixed(1)}% — {patient.risk_level}
        </div>
      </header>

      <div className="p-6 max-w-[1280px] mx-auto w-full">
        <form onSubmit={handleSubmit} className="space-y-6">

          {/* Patient Info */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-5">
            <div className="flex items-center gap-3 pb-4 border-b border-gray-100">
              <span className="material-symbols-outlined text-indigo-600 bg-indigo-50 p-1.5 rounded-lg text-[20px]">badge</span>
              <div>
                <h2 className="text-base font-semibold text-gray-900">Patient Info</h2>
                <p className="text-xs text-gray-400">Name, demographics, and contact details</p>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2">
                <label className={labelCls}>Full Name</label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-[16px]">person</span>
                  <input type="text" value={form.name} onChange={(e) => setField("name", e.target.value)}
                    placeholder="e.g. John Smith" className={inputCls + " pl-9"} />
                </div>
              </div>

              <div>
                <label className={labelCls}>Date of Birth</label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-[16px]">cake</span>
                  <input type="date" value={form.dob} onChange={(e) => setField("dob", e.target.value)}
                    className={inputCls + " pl-9"} />
                </div>
              </div>

              <div>
                <label className={labelCls}>Insurance</label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-[16px]">health_and_safety</span>
                  <select value={form.insurance} onChange={(e) => setField("insurance", e.target.value)}
                    className={inputCls + " pl-9 appearance-none"}>
                    <option value="">Select insurance…</option>
                    {INSURANCE_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className={labelCls}>Location</label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-[16px]">location_on</span>
                  <input type="text" value={form.location} onChange={(e) => setField("location", e.target.value)}
                    placeholder="e.g. Boston, MA" className={inputCls + " pl-9"} />
                </div>
              </div>

              <div>
                <label className={labelCls}>Phone</label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-[16px]">call</span>
                  <input type="tel" value={form.phone} onChange={(e) => setField("phone", formatPhoneInput(e.target.value))}
                    placeholder="(617) 555-0129" className={inputCls + " pl-9"} />
                </div>
              </div>
            </div>
          </div>

          {/* Clinical Data */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-5">
            <div className="flex items-center gap-3 pb-4 border-b border-gray-100">
              <span className="material-symbols-outlined text-indigo-600 bg-indigo-50 p-1.5 rounded-lg text-[20px]">person_search</span>
              <div>
                <h2 className="text-base font-semibold text-gray-900">Clinical Data</h2>
                <p className="text-xs text-gray-400">Risk score will recalculate automatically on save</p>
              </div>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {NUMERIC_FIELDS.map((f) => (
                <div key={f.key}>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                    <span className="material-symbols-outlined text-gray-400 text-[14px]">{f.icon}</span>
                    {f.label}
                  </label>
                  <input type="number" min={f.min} max={f.max} value={form[f.key] as number}
                    onChange={(e) => setField(f.key, Number(e.target.value))}
                    className={inputCls} />
                </div>
              ))}
            </div>
          </div>

          {/* Clinical Flags */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-5">
            <div className="flex items-center gap-3 pb-4 border-b border-gray-100">
              <span className="material-symbols-outlined text-red-600 bg-red-50 p-1.5 rounded-lg text-[20px]">flag</span>
              <div>
                <h2 className="text-base font-semibold text-gray-900">Clinical Flags</h2>
                <p className="text-xs text-gray-400">Gender and condition toggles</p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide w-16">Gender</label>
              <div className="inline-flex rounded-lg border border-gray-200 overflow-hidden">
                {[{ label: "Female", value: 0 }, { label: "Male", value: 1 }].map((opt) => (
                  <button key={opt.label} type="button" onClick={() => setField("gender_encoded", opt.value)}
                    className={`px-6 py-2 text-sm font-semibold transition-colors ${
                      form.gender_encoded === opt.value ? "bg-indigo-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"
                    }`}>
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {TOGGLE_FIELDS.map((f) => (
                <button key={f.key} type="button" onClick={() => handleToggle(f.key)}
                  className={`flex items-center justify-between px-4 py-3 rounded-xl border text-sm font-semibold transition-all ${
                    form[f.key] ? "bg-indigo-50 border-indigo-200 text-indigo-700 shadow-sm" : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"
                  }`}>
                  <div className="flex items-center gap-2.5">
                    <span className={`material-symbols-outlined text-[18px] ${form[f.key] ? "text-indigo-600" : "text-gray-400"}`}
                      style={{ fontVariationSettings: form[f.key] ? "'FILL' 1" : "'FILL' 0" }}>{f.icon}</span>
                    <span>{f.label}</span>
                  </div>
                  <div className={`w-10 h-5 rounded-full flex-shrink-0 ${form[f.key] ? "bg-indigo-500" : "bg-gray-300"}`}>
                    <span className={`block w-4 h-4 mt-0.5 rounded-full bg-white shadow transition-transform ${form[f.key] ? "translate-x-5" : "translate-x-0.5"}`} />
                  </div>
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
              <span className="material-symbols-outlined text-[18px]">error</span>
              {error}
            </div>
          )}

          <div className="flex gap-3">
            <button type="submit" disabled={saving}
              className="flex-1 h-12 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-2 shadow-sm">
              {saving ? (
                <><svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                </svg>Saving & recalculating…</>
              ) : (
                <><span className="material-symbols-outlined text-[20px]">save</span>Save Changes</>
              )}
            </button>
            <Link href={`/patients/${id}`}
              className="px-6 h-12 border border-gray-200 text-gray-600 rounded-xl font-semibold hover:bg-gray-50 transition-colors flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">close</span>
              Cancel
            </Link>
          </div>

        </form>
      </div>
    </div>
  );
}
