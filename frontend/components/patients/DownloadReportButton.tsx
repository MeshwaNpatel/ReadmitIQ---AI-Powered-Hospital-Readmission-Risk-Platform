"use client";
import { useState } from "react";
import { Patient } from "@/lib/types";

interface HistoryPoint {
  risk_score: number;
  risk_level: string;
  recorded_at: string;
}

interface Props {
  patient: Patient;
  shapValues: Record<string, number>;
  explanation: string;
  history: HistoryPoint[];
}

const FEATURE_LABELS: Record<string, string> = {
  age:                    "Age",
  gender_encoded:         "Gender",
  num_total_visits:       "Total Visits",
  num_emergency_visits:   "Emergency Visits",
  num_inpatient_visits:   "Inpatient Visits",
  avg_visit_duration_hrs: "Avg Visit Duration (hrs)",
  days_since_last_visit:  "Days Since Last Visit",
  num_chronic_conditions: "Chronic Conditions",
  num_medications:        "Medications",
  had_emergency_visit:    "Had Emergency Visit",
  has_diabetes:           "Diabetes",
  has_hypertension:       "Hypertension",
  has_heart_disease:      "Heart Disease",
  has_copd:               "COPD",
};

export function DownloadReportButton({ patient, shapValues, explanation, history }: Props) {
  const [loading, setLoading] = useState(false);

  const handleDownload = async () => {
    setLoading(true);
    try {
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF({ unit: "pt", format: "a4" });

      const W = doc.internal.pageSize.getWidth();
      const margin = 48;
      const contentW = W - margin * 2;
      let y = margin;

      const riskColor: [number, number, number] =
        patient.risk_score >= 0.6 ? [220, 38, 38]
        : patient.risk_score >= 0.3 ? [217, 119, 6]
        : [22, 163, 74];

      // ── Header ────────────────────────────────────────────────────
      doc.setFillColor(37, 99, 235);
      doc.rect(0, 0, W, 72, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(20);
      doc.setFont("helvetica", "bold");
      doc.text("Patient Readmission Risk Report", margin, 32);
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      doc.text(`Generated: ${new Date().toLocaleDateString("en-US", { dateStyle: "long" })}`, margin, 52);
      doc.text(`Patient ID: ${patient.patient_id}`, W - margin, 52, { align: "right" });
      y = 96;

      // ── Risk Score Banner ─────────────────────────────────────────
      doc.setFillColor(...riskColor);
      doc.roundedRect(margin, y, contentW, 72, 8, 8, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(36);
      doc.setFont("helvetica", "bold");
      doc.text(`${(patient.risk_score * 100).toFixed(1)}%`, margin + 20, y + 44);
      doc.setFontSize(13);
      doc.setFont("helvetica", "normal");
      doc.text("30-Day Readmission Risk Score", margin + 110, y + 30);
      doc.setFontSize(11);
      doc.text(`Risk Level: ${patient.risk_level}`, margin + 110, y + 50);
      y += 90;

      // ── Patient Demographics ──────────────────────────────────────
      doc.setTextColor(17, 24, 39);
      doc.setFontSize(13);
      doc.setFont("helvetica", "bold");
      doc.text("Patient Demographics", margin, y);
      y += 16;
      doc.setDrawColor(229, 231, 235);
      doc.line(margin, y, W - margin, y);
      y += 14;

      const demographics = [
        ["Age",          `${patient.age} years`],
        ["Gender",       patient.gender_encoded === 1 ? "Male" : "Female"],
        ["Diabetes",     patient.has_diabetes ? "Yes" : "No"],
        ["Hypertension", patient.has_hypertension ? "Yes" : "No"],
        ["Heart Disease",patient.has_heart_disease ? "Yes" : "No"],
        ["COPD",         patient.has_copd ? "Yes" : "No"],
      ];

      doc.setFontSize(10);
      const colW = contentW / 3;
      demographics.forEach(([label, value], i) => {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const x = margin + col * colW;
        const ry = y + row * 36;
        doc.setFillColor(249, 250, 251);
        doc.roundedRect(x + 4, ry - 2, colW - 8, 30, 4, 4, "F");
        doc.setTextColor(107, 114, 128);
        doc.setFont("helvetica", "normal");
        doc.text(label, x + 12, ry + 10);
        doc.setTextColor(17, 24, 39);
        doc.setFont("helvetica", "bold");
        doc.text(value, x + 12, ry + 22);
      });
      y += Math.ceil(demographics.length / 3) * 36 + 20;

      // ── Clinical Stats ────────────────────────────────────────────
      doc.setFontSize(13);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(17, 24, 39);
      doc.text("Clinical Statistics", margin, y);
      y += 16;
      doc.setDrawColor(229, 231, 235);
      doc.line(margin, y, W - margin, y);
      y += 14;

      const clinicalStats = [
        ["Total Visits",          String(patient.num_total_visits)],
        ["Emergency Visits",      String(patient.num_emergency_visits)],
        ["Inpatient Visits",      String(patient.num_inpatient_visits)],
        ["Medications",           String(patient.num_medications)],
        ["Days Since Last Visit", String(patient.days_since_last_visit)],
        ["Chronic Conditions",    String(patient.num_chronic_conditions)],
      ];

      doc.setFontSize(10);
      clinicalStats.forEach(([label, value], i) => {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const x = margin + col * colW;
        const ry = y + row * 36;
        doc.setFillColor(249, 250, 251);
        doc.roundedRect(x + 4, ry - 2, colW - 8, 30, 4, 4, "F");
        doc.setTextColor(107, 114, 128);
        doc.setFont("helvetica", "normal");
        doc.text(label, x + 12, ry + 10);
        doc.setTextColor(17, 24, 39);
        doc.setFont("helvetica", "bold");
        doc.text(value, x + 12, ry + 22);
      });
      y += Math.ceil(clinicalStats.length / 3) * 36 + 20;

      // ── Top SHAP Risk Factors ─────────────────────────────────────
      doc.setFontSize(13);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(17, 24, 39);
      doc.text("Top Risk Factor Contributions (SHAP)", margin, y);
      y += 16;
      doc.setDrawColor(229, 231, 235);
      doc.line(margin, y, W - margin, y);
      y += 14;

      const topShap = Object.entries(shapValues)
        .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
        .slice(0, 6);

      doc.setFillColor(243, 244, 246);
      doc.rect(margin, y - 4, contentW, 20, "F");
      doc.setFontSize(9);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(75, 85, 99);
      doc.text("Risk Factor", margin + 8, y + 10);
      doc.text("SHAP Value", margin + contentW * 0.6, y + 10);
      doc.text("Direction", margin + contentW * 0.8, y + 10);
      y += 22;

      topShap.forEach(([key, val], i) => {
        if (i % 2 === 0) {
          doc.setFillColor(249, 250, 251);
          doc.rect(margin, y - 4, contentW, 18, "F");
        }
        doc.setFontSize(9);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(17, 24, 39);
        doc.text(FEATURE_LABELS[key] || key, margin + 8, y + 8);
        doc.text(val.toFixed(4), margin + contentW * 0.6, y + 8);
        doc.setTextColor(val > 0 ? 220 : 22, val > 0 ? 38 : 163, val > 0 ? 38 : 74);
        doc.text(val > 0 ? "↑ Increases risk" : "↓ Decreases risk", margin + contentW * 0.8, y + 8);
        y += 18;
      });
      y += 16;

      // ── AI Clinical Explanation ───────────────────────────────────
      if (explanation) {
        if (y > 650) { doc.addPage(); y = margin; }

        doc.setFontSize(13);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(17, 24, 39);
        doc.text("AI Clinical Explanation", margin, y);
        y += 16;
        doc.setDrawColor(229, 231, 235);
        doc.line(margin, y, W - margin, y);
        y += 14;

        doc.setFillColor(239, 246, 255);
        const lines = doc.splitTextToSize(explanation, contentW - 24);
        const boxH = lines.length * 14 + 20;
        doc.roundedRect(margin, y - 4, contentW, boxH, 6, 6, "F");
        doc.setFontSize(10);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(30, 64, 175);
        lines.forEach((line: string, i: number) => {
          doc.text(line, margin + 12, y + 10 + i * 14);
        });
        y += boxH + 16;
      }

      // ── Medication Risk Profile ───────────────────────────────────
      if (y > 560) { doc.addPage(); y = margin; }

      doc.setFontSize(13);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(17, 24, 39);
      doc.text("Medication Risk Profile", margin, y);
      y += 16;
      doc.setDrawColor(229, 231, 235);
      doc.line(margin, y, W - margin, y);
      y += 14;

      const polyLevel =
        patient.num_medications >= 10 ? "high"
        : patient.num_medications >= 5  ? "moderate"
        : "low";

      // Polypharmacy alert banner
      if (polyLevel === "high") {
        doc.setFillColor(254, 226, 226);
        doc.roundedRect(margin, y - 2, contentW, 28, 4, 4, "F");
        doc.setFontSize(9);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(185, 28, 28);
        doc.text("HIGH POLYPHARMACY RISK", margin + 10, y + 9);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.text(
          `${patient.num_medications} medications — 10+ medications significantly increases adverse drug event and readmission risk.`,
          margin + 10, y + 20,
        );
        y += 36;
      } else if (polyLevel === "moderate") {
        doc.setFillColor(254, 243, 199);
        doc.roundedRect(margin, y - 2, contentW, 28, 4, 4, "F");
        doc.setFontSize(9);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(146, 64, 14);
        doc.text("MODERATE MEDICATION BURDEN", margin + 10, y + 9);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.text(
          `${patient.num_medications} medications — regular medication review recommended, particularly at care transitions.`,
          margin + 10, y + 20,
        );
        y += 36;
      }

      // Stats row
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(107, 114, 128);
      doc.text(`Medications: `, margin, y);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(17, 24, 39);
      doc.text(String(patient.num_medications), margin + 56, y);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(107, 114, 128);
      doc.text(`  Chronic Conditions: `, margin + 72, y);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(17, 24, 39);
      doc.text(String(patient.num_chronic_conditions), margin + 176, y);
      y += 18;

      // Drug class table
      const conditionProfiles: { key: string; label: string; active: boolean; classes: string[] }[] = [
        {
          key: "diabetes", label: "Diabetes", active: !!patient.has_diabetes,
          classes: ["Biguanides (Metformin)", "GLP-1 Agonists (Semaglutide)", "SGLT-2 Inhibitors (Empagliflozin)", "DPP-4 Inhibitors (Sitagliptin)", "Insulin Analogues (Glargine)"],
        },
        {
          key: "hypertension", label: "Hypertension", active: !!patient.has_hypertension,
          classes: ["ACE Inhibitors (Lisinopril)", "ARBs (Losartan)", "Beta-blockers (Metoprolol)", "Thiazide Diuretics (HCTZ)", "Calcium Channel Blockers (Amlodipine)"],
        },
        {
          key: "heart_disease", label: "Heart Disease", active: !!patient.has_heart_disease,
          classes: ["Statins (Atorvastatin)", "Antiplatelets (Aspirin, Clopidogrel)", "Beta-blockers (Carvedilol)", "ACE Inhibitors (Enalapril)", "Anticoagulants (Apixaban)"],
        },
        {
          key: "copd", label: "COPD", active: !!patient.has_copd,
          classes: ["SABAs (Albuterol)", "LABAs (Salmeterol)", "Inhaled Corticosteroids (Budesonide)", "LAMA Bronchodilators (Tiotropium)", "PDE-4 Inhibitors (Roflumilast)"],
        },
      ];

      const activeConditions = conditionProfiles.filter((c) => c.active);

      if (activeConditions.length === 0) {
        doc.setFontSize(9);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(107, 114, 128);
        doc.text("No chronic conditions flagged — drug class associations not applicable.", margin, y);
        y += 16;
      } else {
        doc.setFontSize(9);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(75, 85, 99);
        doc.text("Commonly Associated Drug Classes", margin, y);
        y += 14;

        // Table header
        doc.setFillColor(243, 244, 246);
        doc.rect(margin, y - 4, contentW, 18, "F");
        doc.setFontSize(8);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(75, 85, 99);
        doc.text("Condition", margin + 6, y + 8);
        doc.text("Drug Classes", margin + contentW * 0.28, y + 8);
        y += 20;

        activeConditions.forEach((cond, ci) => {
          if (y > doc.internal.pageSize.getHeight() - 80) { doc.addPage(); y = margin; }
          const rowH = cond.classes.length * 12 + 10;
          if (ci % 2 === 0) {
            doc.setFillColor(249, 250, 251);
            doc.rect(margin, y - 4, contentW, rowH, "F");
          }
          doc.setFontSize(8);
          doc.setFont("helvetica", "bold");
          doc.setTextColor(17, 24, 39);
          doc.text(cond.label, margin + 6, y + 6);
          doc.setFont("helvetica", "normal");
          doc.setTextColor(55, 65, 81);
          cond.classes.forEach((cls, i) => {
            doc.text(`• ${cls}`, margin + contentW * 0.28, y + 6 + i * 12);
          });
          y += rowH + 2;
        });
        y += 6;
      }

      // Overlap notes
      const overlaps = [
        { conditions: ["heart_disease", "hypertension"], note: "Beta-blockers and ACE inhibitors treat both heart disease and hypertension — overlap is common in this profile." },
        { conditions: ["heart_disease", "diabetes"],     note: "SGLT-2 inhibitors show cardioprotective benefit in concurrent diabetes and cardiovascular disease." },
        { conditions: ["hypertension", "diabetes"],      note: "ACE inhibitors are first-line for both hypertension and diabetic nephropathy — dual benefit in this profile." },
        { conditions: ["heart_disease", "copd"],         note: "Beta-blocker use requires caution in COPD — cardioselective agents (Bisoprolol, Metoprolol) are preferred." },
      ].filter((o) => o.conditions.every((c) => activeConditions.map((a) => a.key).includes(c)));

      if (overlaps.length > 0) {
        doc.setFontSize(9);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(75, 85, 99);
        doc.text("Drug Class Overlaps", margin, y);
        y += 12;
        overlaps.forEach((o) => {
          doc.setFillColor(238, 242, 255);
          const wrapped = doc.splitTextToSize(`• ${o.note}`, contentW - 16);
          const bh = wrapped.length * 11 + 8;
          doc.roundedRect(margin, y - 2, contentW, bh, 3, 3, "F");
          doc.setFontSize(8);
          doc.setFont("helvetica", "normal");
          doc.setTextColor(55, 48, 163);
          wrapped.forEach((line: string, i: number) => doc.text(line, margin + 8, y + 6 + i * 11));
          y += bh + 4;
        });
        y += 6;
      }

      // Clinical insight
      const medsPerCond = activeConditions.length > 0
        ? (patient.num_medications / activeConditions.length).toFixed(1) : "—";
      let insightText = "";
      if (polyLevel === "high" && patient.risk_level === "HIGH") {
        insightText = `Polypharmacy burden (${patient.num_medications} medications, ${medsPerCond} per condition) combined with ${patient.num_chronic_conditions} chronic conditions places this patient in a high-complexity category. A pharmacist-led medication reconciliation is strongly recommended prior to discharge.`;
      } else if (polyLevel === "high") {
        insightText = `Polypharmacy at ${patient.num_medications} medications warrants regular medication reconciliation. Adverse drug events and drug-drug interactions are a significant readmission driver at this level.`;
      } else if (polyLevel === "moderate") {
        insightText = `Moderate medication burden (${patient.num_medications} medications across ${activeConditions.length} condition${activeConditions.length !== 1 ? "s" : ""}). Monitor for drug interactions, especially at care transitions.`;
      } else {
        insightText = `Medication burden (${patient.num_medications} medications) is within a manageable range. Standard medication reconciliation at discharge is recommended.`;
      }

      if (y > doc.internal.pageSize.getHeight() - 80) { doc.addPage(); y = margin; }
      doc.setFillColor(249, 250, 251);
      const insightLines = doc.splitTextToSize(insightText, contentW - 20);
      const insightH = insightLines.length * 13 + 16;
      doc.roundedRect(margin, y - 4, contentW, insightH, 4, 4, "F");
      doc.setFontSize(8);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(75, 85, 99);
      doc.text("Clinical Insight", margin + 10, y + 6);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(55, 65, 81);
      insightLines.forEach((line: string, i: number) => doc.text(line, margin + 10, y + 17 + i * 13));
      y += insightH + 8;

      doc.setFontSize(7);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(156, 163, 175);
      doc.text("Drug class associations are for informational context only and do not constitute a prescription or clinical recommendation.", margin, y);
      y += 18;

      // ── Risk Score History ────────────────────────────────────────
      if (y > 560) { doc.addPage(); y = margin; }

      doc.setFontSize(13);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(17, 24, 39);
      doc.text("Risk Score History", margin, y);
      y += 16;
      doc.setDrawColor(229, 231, 235);
      doc.line(margin, y, W - margin, y);
      y += 14;

      if (history.length === 0) {
        doc.setFontSize(10);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(107, 114, 128);
        doc.text("No history recorded yet.", margin, y);
        y += 24;
      } else {
        // Trend summary line
        if (history.length > 1) {
          const first  = history[0];
          const latest = history[history.length - 1];
          const firstPct  = (first.risk_score * 100).toFixed(1);
          const latestPct = (latest.risk_score * 100).toFixed(1);
          const change    = latest.risk_score - first.risk_score;
          const improved  = change < 0;
          doc.setFontSize(10);
          doc.setFont("helvetica", "normal");
          doc.setTextColor(107, 114, 128);
          doc.text("Overall trend:", margin, y);
          doc.setFont("helvetica", "bold");
          doc.setTextColor(...(improved ? [22, 163, 74] : [220, 38, 38]) as [number, number, number]);
          const trendText = improved
            ? `Risk decreased by ${Math.abs(change * 100).toFixed(1)}%  (${firstPct}% to ${latestPct}%)`
            : `Risk increased by ${Math.abs(change * 100).toFixed(1)}%  (${firstPct}% to ${latestPct}%)`;
          doc.text(trendText, margin + 84, y);
          y += 18;
        }

        // ── Mini line chart ───────────────────────────────────────
        const chartH = 110;
        const chartTop    = y;
        const chartBottom = y + chartH;

        doc.setFillColor(249, 250, 251);
        doc.rect(margin, chartTop, contentW, chartH, "F");
        doc.setDrawColor(229, 231, 235);
        doc.setLineWidth(0.5);
        doc.rect(margin, chartTop, contentW, chartH, "S");

        // Horizontal grid lines at 0, 25, 50, 75, 100%
        [0, 25, 50, 75, 100].forEach((pct) => {
          const gy = chartBottom - (pct / 100) * chartH;
          doc.setDrawColor(229, 231, 235);
          doc.setLineWidth(0.3);
          doc.line(margin, gy, margin + contentW, gy);
          doc.setFontSize(6);
          doc.setTextColor(156, 163, 175);
          doc.text(`${pct}%`, margin + 3, gy - 1);
        });

        // HIGH threshold reference line at 60% (dashed)
        const ref60Y = chartBottom - 0.6 * chartH;
        doc.setDrawColor(220, 38, 38);
        doc.setLineWidth(0.75);
        for (let rx = margin; rx < margin + contentW - 2; rx += 7) {
          doc.line(rx, ref60Y, Math.min(rx + 4, margin + contentW), ref60Y);
        }
        doc.setFontSize(6);
        doc.setTextColor(220, 38, 38);
        doc.text("HIGH 60%", margin + contentW - 38, ref60Y - 2);

        // MEDIUM threshold reference line at 30% (dashed)
        const ref30Y = chartBottom - 0.3 * chartH;
        doc.setDrawColor(217, 119, 6);
        doc.setLineWidth(0.75);
        for (let rx = margin; rx < margin + contentW - 2; rx += 7) {
          doc.line(rx, ref30Y, Math.min(rx + 4, margin + contentW), ref30Y);
        }
        doc.setFontSize(6);
        doc.setTextColor(217, 119, 6);
        doc.text("MED 30%", margin + contentW - 38, ref30Y - 2);

        // Compute point screen coordinates
        const pts = history.map((h, i) => ({
          cx: history.length === 1
            ? margin + contentW / 2
            : margin + (i / (history.length - 1)) * contentW,
          cy: chartBottom - h.risk_score * chartH,
          score: h.risk_score,
          date: new Date(h.recorded_at).toLocaleDateString("en-US", {
            month: "short", day: "numeric", year: "2-digit",
          }),
        }));

        // Connecting line
        if (pts.length > 1) {
          doc.setDrawColor(99, 102, 241);
          doc.setLineWidth(1.5);
          for (let i = 1; i < pts.length; i++) {
            doc.line(pts[i - 1].cx, pts[i - 1].cy, pts[i].cx, pts[i].cy);
          }
        }

        // Dots and score labels
        pts.forEach((pt) => {
          const dc: [number, number, number] =
            pt.score >= 0.6 ? [220, 38, 38]
            : pt.score >= 0.3 ? [217, 119, 6]
            : [22, 163, 74];
          doc.setFillColor(...dc);
          doc.setDrawColor(255, 255, 255);
          doc.setLineWidth(1);
          doc.circle(pt.cx, pt.cy, 3.5, "FD");
          doc.setFontSize(6.5);
          doc.setTextColor(17, 24, 39);
          doc.text(`${(pt.score * 100).toFixed(0)}%`, pt.cx, pt.cy - 6, { align: "center" });
        });

        // X-axis date labels (show at most ~10, always show first and last)
        const maxLabels = 10;
        const labelStep = pts.length <= maxLabels ? 1 : Math.ceil(pts.length / maxLabels);
        doc.setFontSize(6.5);
        doc.setTextColor(107, 114, 128);
        pts.forEach((pt, i) => {
          if (i === 0 || i === pts.length - 1 || i % labelStep === 0) {
            doc.text(pt.date, pt.cx, chartBottom + 10, { align: "center" });
          }
        });

        y = chartBottom + 20;

        // ── History table ─────────────────────────────────────────
        if (y > doc.internal.pageSize.getHeight() - 100) {
          doc.addPage();
          y = margin;
        }

        doc.setFillColor(243, 244, 246);
        doc.rect(margin, y - 4, contentW, 20, "F");
        doc.setFontSize(9);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(75, 85, 99);
        doc.text("#", margin + 8, y + 10);
        doc.text("Date & Time", margin + 28, y + 10);
        doc.text("Risk Score", margin + contentW * 0.55, y + 10);
        doc.text("Risk Level", margin + contentW * 0.75, y + 10);
        y += 22;

        history.forEach((h, i) => {
          if (y > doc.internal.pageSize.getHeight() - 60) {
            doc.addPage();
            y = margin;
          }
          if (i % 2 === 0) {
            doc.setFillColor(249, 250, 251);
            doc.rect(margin, y - 4, contentW, 18, "F");
          }
          const sc: [number, number, number] =
            h.risk_score >= 0.6 ? [220, 38, 38]
            : h.risk_score >= 0.3 ? [217, 119, 6]
            : [22, 163, 74];

          doc.setFontSize(9);
          doc.setFont("helvetica", "normal");
          doc.setTextColor(107, 114, 128);
          doc.text(String(i + 1), margin + 8, y + 8);
          doc.setTextColor(17, 24, 39);
          doc.text(
            new Date(h.recorded_at).toLocaleString("en-US", {
              month: "short", day: "numeric", year: "numeric",
              hour: "2-digit", minute: "2-digit",
            }),
            margin + 28,
            y + 8,
          );
          doc.setTextColor(...sc);
          doc.setFont("helvetica", "bold");
          doc.text(`${(h.risk_score * 100).toFixed(1)}%`, margin + contentW * 0.55, y + 8);
          doc.setFont("helvetica", "normal");
          doc.text(h.risk_level, margin + contentW * 0.75, y + 8);
          doc.setTextColor(17, 24, 39);
          y += 18;
        });
        y += 8;
      }

      // ── Footer on every page ──────────────────────────────────────
      const pageCount = (doc as any).getNumberOfPages();
      for (let p = 1; p <= pageCount; p++) {
        doc.setPage(p);
        const pageH = doc.internal.pageSize.getHeight();
        doc.setFillColor(243, 244, 246);
        doc.rect(0, pageH - 36, W, 36, "F");
        doc.setFontSize(8);
        doc.setTextColor(107, 114, 128);
        doc.setFont("helvetica", "normal");
        doc.text(
          "Patient Readmission Risk Predictor — Confidential Clinical Report",
          margin,
          pageH - 16,
        );
        doc.text(
          `Page ${p} of ${pageCount}  |  For clinical decision support only. Not a substitute for medical judgment.`,
          W - margin,
          pageH - 16,
          { align: "right" },
        );
      }

      doc.save(`readmission-report-${patient.patient_id.slice(0, 8)}.pdf`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleDownload}
      disabled={loading}
      className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 disabled:opacity-50 transition-colors shadow-sm"
    >
      {loading ? (
        <>
          <svg className="animate-spin w-4 h-4 text-gray-500" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
          </svg>
          Generating…
        </>
      ) : (
        <>
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          Download Report
        </>
      )}
    </button>
  );
}
