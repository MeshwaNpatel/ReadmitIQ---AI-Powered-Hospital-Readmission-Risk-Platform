"use client";
import { Patient } from "@/lib/types";

interface Props {
  patient: Patient;
}

interface DrugClass {
  name: string;
  examples: string;
}

interface ConditionProfile {
  label: string;
  color: string;
  bg: string;
  border: string;
  drugClasses: DrugClass[];
}

const CONDITION_PROFILES: Record<string, ConditionProfile> = {
  diabetes: {
    label: "Diabetes",
    color: "text-orange-700",
    bg: "bg-orange-50",
    border: "border-orange-100",
    drugClasses: [
      { name: "Biguanides",          examples: "Metformin" },
      { name: "GLP-1 Agonists",      examples: "Semaglutide, Liraglutide" },
      { name: "SGLT-2 Inhibitors",   examples: "Empagliflozin, Dapagliflozin" },
      { name: "DPP-4 Inhibitors",    examples: "Sitagliptin, Saxagliptin" },
      { name: "Insulin Analogues",   examples: "Glargine, Lispro" },
    ],
  },
  hypertension: {
    label: "Hypertension",
    color: "text-purple-700",
    bg: "bg-purple-50",
    border: "border-purple-100",
    drugClasses: [
      { name: "ACE Inhibitors",          examples: "Lisinopril, Ramipril" },
      { name: "ARBs",                    examples: "Losartan, Valsartan" },
      { name: "Beta-blockers",           examples: "Metoprolol, Atenolol" },
      { name: "Thiazide Diuretics",      examples: "Hydrochlorothiazide" },
      { name: "Calcium Channel Blockers",examples: "Amlodipine, Diltiazem" },
    ],
  },
  heart_disease: {
    label: "Heart Disease",
    color: "text-red-700",
    bg: "bg-red-50",
    border: "border-red-100",
    drugClasses: [
      { name: "Statins",        examples: "Atorvastatin, Rosuvastatin" },
      { name: "Antiplatelets",  examples: "Aspirin, Clopidogrel" },
      { name: "Beta-blockers",  examples: "Carvedilol, Bisoprolol" },
      { name: "ACE Inhibitors", examples: "Enalapril, Captopril" },
      { name: "Anticoagulants", examples: "Warfarin, Apixaban" },
    ],
  },
  copd: {
    label: "COPD",
    color: "text-blue-700",
    bg: "bg-blue-50",
    border: "border-blue-100",
    drugClasses: [
      { name: "SABAs",                    examples: "Albuterol, Levalbuterol" },
      { name: "LABAs",                    examples: "Salmeterol, Formoterol" },
      { name: "Inhaled Corticosteroids",  examples: "Budesonide, Fluticasone" },
      { name: "LAMA Bronchodilators",     examples: "Tiotropium, Umeclidinium" },
      { name: "PDE-4 Inhibitors",         examples: "Roflumilast" },
    ],
  },
};

const OVERLAPS: { conditions: string[]; note: string }[] = [
  {
    conditions: ["heart_disease", "hypertension"],
    note: "Beta-blockers and ACE inhibitors treat both heart disease and hypertension — drug class overlap is common in this profile.",
  },
  {
    conditions: ["heart_disease", "diabetes"],
    note: "SGLT-2 inhibitors have demonstrated cardioprotective benefits in patients with concurrent diabetes and cardiovascular disease.",
  },
  {
    conditions: ["hypertension", "diabetes"],
    note: "ACE inhibitors are first-line therapy for both hypertension and diabetic nephropathy — dual benefit in this profile.",
  },
  {
    conditions: ["heart_disease", "copd"],
    note: "Beta-blocker use requires careful consideration in COPD — cardioselective agents (Bisoprolol, Metoprolol) preferred.",
  },
];

function getPolypharmacyLevel(count: number): "low" | "moderate" | "high" {
  if (count >= 10) return "high";
  if (count >= 5)  return "moderate";
  return "low";
}

function getClinicalInsight(patient: Patient, activeConditions: string[]): string {
  const meds  = patient.num_medications;
  const level = getPolypharmacyLevel(meds);
  const risk  = patient.risk_level;

  if (level === "high" && risk === "HIGH") {
    return `Polypharmacy burden (${meds} medications) combined with ${patient.num_chronic_conditions} chronic conditions places this patient in a high-complexity category. Patients with 10+ medications have up to 2× higher 30-day readmission risk. A pharmacist-led medication reconciliation is strongly recommended prior to discharge.`;
  }
  if (level === "high") {
    return `Polypharmacy at ${meds} medications warrants regular medication reconciliation. Even without current HIGH-risk classification, adverse drug events and drug-drug interactions are a significant readmission driver at this medication count.`;
  }
  if (level === "moderate" && activeConditions.length >= 2) {
    return `Moderate medication burden (${meds} medications) across ${activeConditions.length} concurrent conditions increases the likelihood of drug-drug interactions. Periodic medication review is recommended, particularly at care transitions.`;
  }
  if (level === "moderate") {
    return `Moderate medication burden (${meds} medications). Monitor adherence and watch for adverse effects, especially if new medications are added at discharge.`;
  }
  return `Medication burden (${meds} medications) is within a manageable range for this patient profile. Standard medication reconciliation at discharge is recommended.`;
}

export function MedicationRiskPanel({ patient }: Props) {
  const activeConditions = [
    patient.has_diabetes     ? "diabetes"     : null,
    patient.has_hypertension ? "hypertension" : null,
    patient.has_heart_disease? "heart_disease": null,
    patient.has_copd         ? "copd"         : null,
  ].filter(Boolean) as string[];

  const polyLevel = getPolypharmacyLevel(patient.num_medications);

  const applicableOverlaps = OVERLAPS.filter((o) =>
    o.conditions.every((c) => activeConditions.includes(c))
  );

  const insight = getClinicalInsight(patient, activeConditions);

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-5">

      {/* Header */}
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 bg-indigo-50 rounded-lg flex items-center justify-center">
          <svg className="w-4 h-4 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
          </svg>
        </div>
        <h2 className="font-semibold text-gray-900">Medication Risk Profile</h2>
      </div>

      {/* Polypharmacy alert */}
      {polyLevel === "high" && (
        <div className="flex items-start gap-3 p-3 bg-red-50 border border-red-100 rounded-lg">
          <svg className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <div>
            <p className="text-sm font-semibold text-red-700">High Polypharmacy Risk</p>
            <p className="text-xs text-red-500 mt-0.5">
              {patient.num_medications} medications — patients with 10+ medications have significantly elevated adverse drug event and readmission risk.
            </p>
          </div>
        </div>
      )}

      {polyLevel === "moderate" && (
        <div className="flex items-start gap-3 p-3 bg-amber-50 border border-amber-100 rounded-lg">
          <svg className="w-4 h-4 text-amber-500 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div>
            <p className="text-sm font-semibold text-amber-700">Moderate Medication Burden</p>
            <p className="text-xs text-amber-600 mt-0.5">
              {patient.num_medications} medications — regular medication review recommended, particularly at care transitions.
            </p>
          </div>
        </div>
      )}

      {/* Stat row */}
      <div className="flex items-center gap-6">
        <div>
          <p className="text-2xl font-bold text-gray-900">{patient.num_medications}</p>
          <p className="text-xs text-gray-500 mt-0.5">medications</p>
        </div>
        <div className="w-px h-8 bg-gray-100" />
        <div>
          <p className="text-2xl font-bold text-gray-900">{patient.num_chronic_conditions}</p>
          <p className="text-xs text-gray-500 mt-0.5">chronic conditions</p>
        </div>
        {activeConditions.length > 0 && (
          <>
            <div className="w-px h-8 bg-gray-100" />
            <div>
              <p className="text-2xl font-bold text-gray-900">
                {(patient.num_medications / Math.max(activeConditions.length, 1)).toFixed(1)}
              </p>
              <p className="text-xs text-gray-500 mt-0.5">meds per condition</p>
            </div>
          </>
        )}
      </div>

      {/* Drug class cards */}
      {activeConditions.length === 0 ? (
        <div className="text-center py-6 border-2 border-dashed border-gray-100 rounded-lg">
          <p className="text-sm text-gray-400">No chronic conditions flagged.</p>
          <p className="text-xs text-gray-300 mt-1">Drug class associations are shown when conditions are present.</p>
        </div>
      ) : (
        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">
            Commonly Associated Drug Classes
          </p>
          <div className="grid sm:grid-cols-2 gap-3">
            {activeConditions.map((key) => {
              const profile = CONDITION_PROFILES[key];
              return (
                <div key={key} className={`rounded-lg border p-4 ${profile.bg} ${profile.border}`}>
                  <p className={`text-xs font-bold uppercase tracking-wide ${profile.color} mb-2`}>
                    {profile.label}
                  </p>
                  <div className="space-y-1.5">
                    {profile.drugClasses.map((dc) => (
                      <div key={dc.name} className="flex items-start gap-2">
                        <span className={`w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0 ${profile.color.replace("text-", "bg-")}`} />
                        <div>
                          <span className="text-xs font-semibold text-gray-700">{dc.name}</span>
                          <span className="text-xs text-gray-500"> — {dc.examples}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Overlap notes */}
      {applicableOverlaps.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Drug Class Overlaps</p>
          {applicableOverlaps.map((o, i) => (
            <div key={i} className="flex items-start gap-2 p-3 bg-indigo-50 border border-indigo-100 rounded-lg">
              <svg className="w-3.5 h-3.5 text-indigo-500 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="text-xs text-indigo-700">{o.note}</p>
            </div>
          ))}
        </div>
      )}

      {/* Clinical insight */}
      <div className="p-4 bg-gray-50 rounded-lg border border-gray-100">
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">Clinical Insight</p>
        <p className="text-sm text-gray-700 leading-relaxed">{insight}</p>
      </div>

      {/* Disclaimer */}
      <p className="text-xs text-gray-400">
        For informational context only. Drug class associations are based on standard clinical guidelines and do not constitute a prescription or recommendation. Always defer to the treating clinician.
      </p>

    </div>
  );
}
