"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type MedEntry = { drug_name: string; dose: string; status: "active" | "stopped"; reason: string };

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

const DEFAULT_FORM = {
  name: "",
  dob: "",
  insurance: "",
  location: "",
  phone: "",
  age: 65,
  gender_encoded: 0,
  num_total_visits: 5,
  num_emergency_visits: 1,
  num_inpatient_visits: 1,
  avg_visit_duration_hrs: 24,
  days_since_last_visit: 30,
  num_chronic_conditions: 2,
  num_medications: 3,
  had_emergency_visit: 0,
  has_diabetes: 0,
  has_hypertension: 0,
  has_heart_disease: 0,
  has_copd: 0,
};

type FormState = typeof DEFAULT_FORM;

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

export default function AddPatientPage() {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [medications, setMedications] = useState<MedEntry[]>([]);
  const [medInput, setMedInput] = useState<MedEntry>({ drug_name: "", dose: "", status: "active", reason: "" });
  const [doctorNote, setDoctorNote] = useState("");

  const setField = (key: keyof FormState, value: string | number) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleToggle = (key: keyof FormState) =>
    setForm((prev) => ({ ...prev, [key]: prev[key] === 1 ? 0 : 1 }));

  const addMed = () => {
    if (!medInput.drug_name.trim()) return;
    setMedications((prev) => [...prev, { ...medInput }]);
    setMedInput({ drug_name: "", dose: "", status: "active", reason: "" });
  };

  const removeMed = (idx: number) => setMedications((prev) => prev.filter((_, i) => i !== idx));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${API_URL}/patients`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error();
      const patient = await res.json();

      // Build auto intake note
      const conditions = [
        form.has_diabetes     && "Diabetes",
        form.has_hypertension && "Hypertension",
        form.has_heart_disease && "Heart Disease",
        form.has_copd         && "COPD",
      ].filter(Boolean).join(", ");

      const intakeNote =
        `Patient intake registered. ` +
        `Age: ${form.age}, Gender: ${form.gender_encoded === 1 ? "Male" : "Female"}. ` +
        `Risk level: ${patient.risk_level} (${(patient.risk_score * 100).toFixed(1)}%). ` +
        (conditions ? `Conditions: ${conditions}. ` : "") +
        `Emergency visits: ${form.num_emergency_visits}, Medications: ${form.num_medications}.`;

      // Save medications + notes in parallel
      await Promise.all([
        ...(medications.map((m) =>
          fetch(`${API_URL}/patients/${patient.patient_id}/medications`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              drug_name: m.drug_name,
              dose:      m.dose || null,
              reason:    m.reason || null,
              added_by:  "Intake Form",
              status:    m.status,
            }),
          })
        )),
        // Auto intake note
        fetch(`${API_URL}/patients/${patient.patient_id}/notes`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ note: intakeNote, author: "System (Intake)" }),
        }),
        // Doctor's note (if provided)
        ...(doctorNote.trim() ? [
          fetch(`${API_URL}/patients/${patient.patient_id}/notes`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ note: doctorNote.trim(), author: "Admitting Physician" }),
          }),
        ] : []),
      ]);

      router.push(`/patients/${patient.patient_id}`);
    } catch {
      setError("Failed to save patient. Is the backend running?");
      setLoading(false);
    }
  };

  const inputCls = "w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all bg-gray-50 focus:bg-white";
  const labelCls = "block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide";

  return (
    <div className="min-h-screen flex flex-col">

      {/* TopAppBar */}
      <header className="sticky top-0 z-40 bg-white border-b border-gray-200 shadow-sm h-16 w-full px-6 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <Link href="/patients" className="flex items-center gap-1 text-indigo-600 font-bold text-sm hover:opacity-80">
            <span className="material-symbols-outlined text-[20px]">arrow_back</span>
            <span className="hidden sm:inline">Back</span>
          </Link>
          <div className="h-6 w-px bg-gray-200" />
          <span className="material-symbols-outlined text-indigo-600 text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }}>person_add</span>
          <h2 className="text-xl font-bold text-indigo-700">Add New Patient</h2>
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
              {/* Name */}
              <div className="lg:col-span-2">
                <label className={labelCls}>Full Name <span className="text-gray-400 normal-case font-normal">(optional)</span></label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-[16px]">person</span>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setField("name", e.target.value)}
                    placeholder="e.g. John Smith"
                    className={inputCls + " pl-9"}
                  />
                </div>
              </div>

              {/* DOB */}
              <div>
                <label className={labelCls}>Date of Birth <span className="text-gray-400 normal-case font-normal">(optional)</span></label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-[16px]">cake</span>
                  <input
                    type="date"
                    value={form.dob}
                    onChange={(e) => setField("dob", e.target.value)}
                    className={inputCls + " pl-9"}
                  />
                </div>
              </div>

              {/* Insurance */}
              <div>
                <label className={labelCls}>Insurance <span className="text-gray-400 normal-case font-normal">(optional)</span></label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-[16px]">health_and_safety</span>
                  <select
                    value={form.insurance}
                    onChange={(e) => setField("insurance", e.target.value)}
                    className={inputCls + " pl-9 appearance-none"}
                  >
                    <option value="">Select insurance…</option>
                    {INSURANCE_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                </div>
              </div>

              {/* Location */}
              <div>
                <label className={labelCls}>Location <span className="text-gray-400 normal-case font-normal">(optional)</span></label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-[16px]">location_on</span>
                  <input
                    type="text"
                    value={form.location}
                    onChange={(e) => setField("location", e.target.value)}
                    placeholder="e.g. Boston, MA"
                    className={inputCls + " pl-9"}
                  />
                </div>
              </div>

              {/* Phone */}
              <div>
                <label className={labelCls}>Phone <span className="text-gray-400 normal-case font-normal">(optional)</span></label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-[16px]">call</span>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setField("phone", formatPhoneInput(e.target.value))}
                    placeholder="(617) 555-0129"
                    className={inputCls + " pl-9"}
                  />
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
                <p className="text-xs text-gray-400">Visit history and clinical measurements</p>
              </div>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {NUMERIC_FIELDS.map((f) => (
                <div key={f.key}>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                    <span className="material-symbols-outlined text-gray-400 text-[14px]">{f.icon}</span>
                    {f.label}
                  </label>
                  <input
                    type="number"
                    min={f.min}
                    max={f.max}
                    value={form[f.key] as number}
                    onChange={(e) => setField(f.key, Number(e.target.value))}
                    className={inputCls}
                  />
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

            {/* Gender */}
            <div className="flex items-center gap-4">
              <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide w-16">Gender</label>
              <div className="inline-flex rounded-lg border border-gray-200 overflow-hidden">
                {[{ label: "Female", value: 0 }, { label: "Male", value: 1 }].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setField("gender_encoded", opt.value)}
                    className={`px-6 py-2 text-sm font-semibold transition-colors ${
                      form.gender_encoded === opt.value
                        ? "bg-indigo-600 text-white"
                        : "bg-white text-gray-600 hover:bg-gray-50"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {TOGGLE_FIELDS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => handleToggle(f.key)}
                  className={`flex items-center justify-between px-4 py-3 rounded-xl border text-sm font-semibold transition-all ${
                    form[f.key]
                      ? "bg-indigo-50 border-indigo-200 text-indigo-700 shadow-sm"
                      : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className={`material-symbols-outlined text-[18px] ${form[f.key] ? "text-indigo-600" : "text-gray-400"}`}
                      style={{ fontVariationSettings: form[f.key] ? "'FILL' 1" : "'FILL' 0" }}>
                      {f.icon}
                    </span>
                    <span>{f.label}</span>
                  </div>
                  <div className={`w-10 h-5 rounded-full transition-colors flex-shrink-0 ${form[f.key] ? "bg-indigo-500" : "bg-gray-300"}`}>
                    <span className={`block w-4 h-4 mt-0.5 rounded-full bg-white shadow transition-transform ${form[f.key] ? "translate-x-5" : "translate-x-0.5"}`} />
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Medications */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-5">
            <div className="flex items-center gap-3 pb-4 border-b border-gray-100">
              <span className="material-symbols-outlined text-violet-600 bg-violet-50 p-1.5 rounded-lg text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }}>medication</span>
              <div>
                <h2 className="text-base font-semibold text-gray-900">Medications</h2>
                <p className="text-xs text-gray-400">Add current and past medications (optional)</p>
              </div>
            </div>

            {/* Add medication row */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input
                type="text"
                placeholder="Drug name"
                value={medInput.drug_name}
                onChange={(e) => setMedInput((p) => ({ ...p, drug_name: e.target.value }))}
                className={inputCls}
              />
              <input
                type="text"
                placeholder="Dose (e.g. 10mg)"
                value={medInput.dose}
                onChange={(e) => setMedInput((p) => ({ ...p, dose: e.target.value }))}
                className={inputCls}
              />
              <input
                type="text"
                placeholder="Reason (optional)"
                value={medInput.reason}
                onChange={(e) => setMedInput((p) => ({ ...p, reason: e.target.value }))}
                className={inputCls}
              />
              <div className="flex gap-2">
                <div className="inline-flex rounded-lg border border-gray-200 overflow-hidden flex-shrink-0">
                  {([{ label: "Current", value: "active" }, { label: "Past", value: "stopped" }] as const).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setMedInput((p) => ({ ...p, status: opt.value }))}
                      className={`px-3 py-2 text-xs font-semibold transition-colors ${
                        medInput.status === opt.value
                          ? opt.value === "active" ? "bg-green-600 text-white" : "bg-gray-500 text-white"
                          : "bg-white text-gray-600 hover:bg-gray-50"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={addMed}
                  disabled={!medInput.drug_name.trim()}
                  className="flex-1 px-3 py-2 bg-indigo-600 text-white rounded-lg text-xs font-semibold hover:bg-indigo-700 disabled:opacity-40 transition-colors flex items-center justify-center gap-1"
                >
                  <span className="material-symbols-outlined text-[14px]">add</span>
                  Add
                </button>
              </div>
            </div>

            {/* Medication list */}
            {medications.length > 0 && (
              <div className="space-y-2">
                {medications.map((m, i) => (
                  <div key={i} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border ${
                    m.status === "active" ? "border-green-100 bg-green-50/40" : "border-gray-200 bg-gray-50"
                  }`}>
                    <span className={`material-symbols-outlined text-[16px] ${m.status === "active" ? "text-green-500" : "text-gray-300"}`} style={{ fontVariationSettings: "'FILL' 1" }}>medication</span>
                    <div className="flex-1 min-w-0">
                      <span className={`text-sm font-semibold ${m.status === "stopped" ? "text-gray-400 line-through" : "text-gray-900"}`}>{m.drug_name}</span>
                      {m.dose && <span className="ml-1.5 text-xs text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded">{m.dose}</span>}
                      {m.reason && <span className="ml-2 text-xs text-gray-400">· {m.reason}</span>}
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${
                      m.status === "active" ? "bg-green-100 text-green-700" : "bg-gray-200 text-gray-500"
                    }`}>
                      {m.status === "active" ? "Current" : "Past"}
                    </span>
                    <button type="button" onClick={() => removeMed(i)} className="text-gray-300 hover:text-red-400 transition-colors">
                      <span className="material-symbols-outlined text-[16px]">close</span>
                    </button>
                  </div>
                ))}
              </div>
            )}

            {medications.length === 0 && (
              <p className="text-xs text-gray-400 text-center py-2">No medications added yet. Use the form above to add current or past medications.</p>
            )}
          </div>

          {/* Clinical Notes */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-4">
            <div className="flex items-center gap-3 pb-4 border-b border-gray-100">
              <span className="material-symbols-outlined text-blue-600 bg-blue-50 p-1.5 rounded-lg text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }}>clinical_notes</span>
              <div>
                <h2 className="text-base font-semibold text-gray-900">Admitting Note</h2>
                <p className="text-xs text-gray-400">Optional — physician's intake observation (auto intake note is always created)</p>
              </div>
            </div>
            <textarea
              value={doctorNote}
              onChange={(e) => setDoctorNote(e.target.value)}
              placeholder="e.g. Patient presents with shortness of breath and elevated BP. History of non-compliance with hypertension meds. Scheduled for cardiology follow-up within 2 weeks…"
              rows={4}
              className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none bg-gray-50 focus:bg-white transition-all"
            />
            <p className="text-xs text-gray-400">
              Signed as <span className="font-semibold text-gray-600">Admitting Physician</span> · An auto-generated intake summary is always posted regardless
            </p>
          </div>

          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
              <span className="material-symbols-outlined text-[18px]">error</span>
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-2 shadow-sm"
          >
            {loading ? (
              <>
                <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Saving & computing risk score…
              </>
            ) : (
              <>
                <span className="material-symbols-outlined text-[20px]">save</span>
                Save Patient
              </>
            )}
          </button>

        </form>
      </div>
    </div>
  );
}
