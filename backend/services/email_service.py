import os
import resend
from typing import Dict

resend.api_key = os.getenv("RESEND_API_KEY", "")
ALERT_EMAIL    = os.getenv("ALERT_EMAIL", "")
FRONTEND_URL   = os.getenv("FRONTEND_URL", "https://frontend-kappa-six-17.vercel.app")

FEATURE_LABELS = {
    "age":                    "Patient Age",
    "num_emergency_visits":   "Emergency Visits",
    "num_inpatient_visits":   "Inpatient Visits",
    "num_total_visits":       "Total Visits",
    "avg_visit_duration_hrs": "Avg Visit Duration",
    "days_since_last_visit":  "Days Since Last Visit",
    "num_chronic_conditions": "Chronic Conditions",
    "num_medications":        "Medications",
    "had_emergency_visit":    "Had Emergency Visit",
    "has_diabetes":           "Diabetes",
    "has_hypertension":       "Hypertension",
    "has_heart_disease":      "Heart Disease",
    "has_copd":               "COPD",
    "gender_encoded":         "Gender",
}


def _build_email_html(patient_name: str, patient_id: str,
                       risk_score: float, risk_level: str,
                       shap_values: Dict[str, float]) -> str:

    pct = round(risk_score * 100, 1)
    patient_url = f"{FRONTEND_URL}/patients/{patient_id}"

    # Top 3 risk-increasing SHAP factors
    top_factors = sorted(
        [(k, v) for k, v in shap_values.items() if v > 0],
        key=lambda x: x[1], reverse=True
    )[:3]

    factors_html = "".join([
        f"""
        <tr>
          <td style="padding:8px 12px;border-bottom:1px solid #fee2e2;color:#374151;font-size:14px;">
            {FEATURE_LABELS.get(k, k.replace('_',' ').title())}
          </td>
          <td style="padding:8px 12px;border-bottom:1px solid #fee2e2;color:#dc2626;
                     font-weight:600;font-size:14px;text-align:right;">
            ↑ +{v:.3f}
          </td>
        </tr>
        """
        for k, v in top_factors
    ])

    return f"""
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f9fafb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <div style="max-width:560px;margin:40px auto;background:#fff;border-radius:12px;
              border:1px solid #e5e7eb;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.1);">

    <!-- Header -->
    <div style="background:#dc2626;padding:24px 32px;">
      <div style="display:flex;align-items:center;gap:12px;">
        <div style="background:rgba(255,255,255,0.2);border-radius:8px;
                    width:36px;height:36px;display:flex;align-items:center;
                    justify-content:center;font-weight:700;color:#fff;font-size:14px;">
          RX
        </div>
        <div>
          <p style="margin:0;color:rgba(255,255,255,0.8);font-size:12px;
                    text-transform:uppercase;letter-spacing:1px;">High Risk Alert</p>
          <h1 style="margin:2px 0 0;color:#fff;font-size:20px;font-weight:700;">
            Readmission Risk Predictor
          </h1>
        </div>
      </div>
    </div>

    <!-- Body -->
    <div style="padding:32px;">

      <!-- Risk score -->
      <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:10px;
                  padding:20px;margin-bottom:24px;text-align:center;">
        <p style="margin:0 0 4px;color:#9f1239;font-size:12px;
                  text-transform:uppercase;letter-spacing:1px;font-weight:600;">
          Predicted 30-Day Readmission Risk
        </p>
        <p style="margin:0;font-size:48px;font-weight:800;color:#dc2626;line-height:1;">
          {pct}%
        </p>
        <span style="display:inline-block;margin-top:8px;background:#dc2626;color:#fff;
                     padding:3px 12px;border-radius:20px;font-size:12px;font-weight:600;">
          {risk_level} RISK
        </span>
      </div>

      <!-- Patient info -->
      <h2 style="margin:0 0 4px;font-size:18px;color:#111827;">{patient_name}</h2>
      <p style="margin:0 0 24px;color:#9ca3af;font-family:monospace;font-size:13px;">
        {patient_id}
      </p>

      <!-- Top risk factors -->
      <p style="margin:0 0 10px;font-size:13px;font-weight:600;color:#374151;
                text-transform:uppercase;letter-spacing:0.5px;">
        Top Contributing Risk Factors
      </p>
      <table style="width:100%;border-collapse:collapse;background:#fef2f2;
                    border-radius:8px;overflow:hidden;margin-bottom:24px;">
        <tbody>{factors_html}</tbody>
      </table>

      <!-- CTA -->
      <a href="{patient_url}"
         style="display:block;background:#dc2626;color:#fff;text-decoration:none;
                text-align:center;padding:14px;border-radius:8px;font-weight:600;
                font-size:15px;">
        View Patient →
      </a>

      <p style="margin:20px 0 0;font-size:12px;color:#9ca3af;text-align:center;">
        This is an automated alert from the Patient Readmission Risk Predictor.<br>
        For clinical decision support only — not a substitute for medical judgment.
      </p>
    </div>
  </div>
</body>
</html>
"""


def send_high_risk_alert(patient_name: str, patient_id: str,
                          risk_score: float, risk_level: str,
                          shap_values: Dict[str, float]) -> bool:
    if not resend.api_key or not ALERT_EMAIL:
        return False

    try:
        resend.Emails.send({
            "from":    "onboarding@resend.dev",
            "to":      [ALERT_EMAIL],
            "subject": f"🚨 High Risk Alert — {patient_name} ({round(risk_score * 100, 1)}% readmission risk)",
            "html":    _build_email_html(patient_name, patient_id,
                                          risk_score, risk_level, shap_values),
        })
        return True
    except Exception as e:
        print(f"Email alert failed: {e}")
        return False
