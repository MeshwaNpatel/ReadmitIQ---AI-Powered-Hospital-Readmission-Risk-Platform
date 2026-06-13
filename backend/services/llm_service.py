import os
import httpx
from typing import Dict

LLM_MODE        = os.getenv("LLM_MODE", "ollama")
OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
OLLAMA_MODEL    = os.getenv("OLLAMA_MODEL", "llama3.2")
GROQ_API_KEY    = os.getenv("GROQ_API_KEY", "")
GROQ_MODEL      = os.getenv("GROQ_MODEL", "llama3-8b-8192")
GROQ_API_URL    = "https://api.groq.com/openai/v1/chat/completions"

FEATURE_LABELS = {
    "age":                    "patient age",
    "num_emergency_visits":   "number of emergency visits",
    "num_inpatient_visits":   "number of inpatient admissions",
    "num_total_visits":       "total visit frequency",
    "avg_visit_duration_hrs": "average visit duration",
    "days_since_last_visit":  "time since last visit",
    "num_chronic_conditions": "number of chronic conditions",
    "num_medications":        "number of active medications",
    "had_emergency_visit":    "history of emergency visits",
    "has_diabetes":           "diabetes diagnosis",
    "has_hypertension":       "hypertension diagnosis",
    "has_heart_disease":      "cardiac condition",
    "has_copd":               "COPD diagnosis",
    "gender_encoded":         "patient gender",
}


def _rule_based_explanation(risk_score: float, shap_values: Dict[str, float],
                             age: int, num_emergency_visits: int,
                             num_chronic_conditions: int) -> str:
    """Generate a clinical explanation from rules when no LLM is available."""
    pct = round(risk_score * 100, 1)
    level = "high" if risk_score >= 0.6 else "moderate" if risk_score >= 0.3 else "low"

    # Top 2 risk-increasing factors
    top = sorted(
        [(k, v) for k, v in shap_values.items() if v > 0],
        key=lambda x: x[1], reverse=True
    )[:2]
    top_labels = [FEATURE_LABELS.get(k, k.replace("_", " ")) for k, _ in top]

    # Sentence 1 — risk level
    s1 = f"This patient has a {level} 30-day readmission risk score of {pct}%, indicating {'close monitoring and structured discharge planning are strongly recommended' if level == 'high' else 'proactive follow-up is advisable' if level == 'moderate' else 'standard discharge protocols are appropriate'}."

    # Sentence 2 — top factors
    if len(top_labels) >= 2:
        s2 = f"The primary drivers of this risk assessment are {top_labels[0]} and {top_labels[1]}, both of which are significantly elevating the predicted likelihood of readmission."
    elif len(top_labels) == 1:
        s2 = f"The primary driver of this risk assessment is {top_labels[0]}, which is significantly elevating the predicted likelihood of readmission."
    else:
        s2 = f"The patient's clinical profile, including {num_chronic_conditions} chronic condition(s) and {num_emergency_visits} emergency visit(s), contributes to this risk level."

    # Sentence 3 — recommendation based on risk level
    if risk_score >= 0.6:
        s3 = "Recommend scheduling a follow-up appointment within 7 days of discharge, arranging home health services if applicable, and ensuring medication reconciliation is completed before the patient leaves the facility."
    elif risk_score >= 0.3:
        s3 = "Recommend scheduling a follow-up appointment within 14 days of discharge and providing the patient with clear instructions on warning signs that warrant an emergency visit."
    else:
        s3 = "Standard discharge planning is appropriate; ensure the patient has a scheduled primary care follow-up within 30 days and understands their medication regimen."

    return f"{s1} {s2} {s3}"


def build_prompt(risk_score: float, shap_values: Dict[str, float],
                 age: int, num_emergency_visits: int,
                 num_chronic_conditions: int) -> str:
    top_factors = sorted(shap_values.items(), key=lambda x: abs(x[1]), reverse=True)[:3]
    factors_text = "\n".join(
        f"  - {name.replace('_', ' ')}: contribution = {val:+.3f}"
        for name, val in top_factors
    )
    return f"""You are a clinical decision support assistant. A machine learning model has analyzed a patient's medical history and produced a 30-day hospital readmission risk score.

Patient profile:
- Age: {age} years old
- Emergency visits in past year: {num_emergency_visits}
- Number of chronic conditions: {num_chronic_conditions}
- Predicted readmission risk score: {risk_score:.0%}

Top contributing risk factors (SHAP values):
{factors_text}

Write a plain-English clinical summary of exactly 3 sentences. Sentence 1: state the risk level and score. Sentence 2: explain the top 2 contributing factors in clinical language. Sentence 3: give one specific discharge planning recommendation. Be direct and professional. Do not include disclaimers."""


async def get_explanation(risk_score: float, shap_values: Dict[str, float],
                          age: int, num_emergency_visits: int,
                          num_chronic_conditions: int) -> str:
    try:
        if LLM_MODE == "groq" and GROQ_API_KEY:
            return await _call_groq(
                build_prompt(risk_score, shap_values, age,
                             num_emergency_visits, num_chronic_conditions)
            )
        elif LLM_MODE == "ollama":
            return await _call_ollama(
                build_prompt(risk_score, shap_values, age,
                             num_emergency_visits, num_chronic_conditions)
            )
    except Exception:
        pass

    # Fallback: rule-based explanation (always works, no API key needed)
    return _rule_based_explanation(risk_score, shap_values, age,
                                   num_emergency_visits, num_chronic_conditions)


def _rule_based_trajectory(data: dict) -> str:
    risk_score  = data["risk_score"]
    risk_level  = data["risk_level"]
    conditions  = data.get("conditions", [])
    num_meds    = data.get("num_medications", 0)
    history     = data.get("risk_history_scores", [])

    bullets = []

    pct = round(risk_score * 100, 1)
    if risk_level == "HIGH":
        bullets.append(f"Current readmission risk is HIGH at {pct}%, requiring immediate clinical attention and structured discharge planning.")
    elif risk_level == "MEDIUM":
        bullets.append(f"Current readmission risk is MEDIUM at {pct}%, indicating proactive follow-up and care coordination are advisable.")
    else:
        bullets.append(f"Current readmission risk is LOW at {pct}%, suggesting standard discharge protocols are appropriate.")

    if conditions:
        bullets.append(f"Patient has {len(conditions)} chronic condition(s): {', '.join(conditions)}. These diagnoses are key contributors to readmission risk.")

    if num_meds >= 10:
        bullets.append(f"Polypharmacy alert: {num_meds} medications active. A pharmacist-led medication reconciliation is strongly recommended prior to discharge.")
    elif num_meds >= 5:
        bullets.append(f"Moderate medication burden ({num_meds} medications). Medication review at care transitions is advised.")
    else:
        bullets.append(f"Medication burden is manageable ({num_meds} medications). Standard reconciliation at discharge is appropriate.")

    if len(history) >= 2:
        change = history[0] - history[-1]
        if change > 0.05:
            bullets.append(f"Risk trend is worsening (+{abs(change):.0%} since first assessment). Escalating clinical attention is warranted.")
        elif change < -0.05:
            bullets.append(f"Risk trend is improving ({change:.0%} since first assessment). Continue and reinforce current care approach.")
        else:
            bullets.append("Risk score has remained relatively stable across assessments — monitor for any clinical changes at discharge.")

    active_meds = data.get("active_medications", [])
    if active_meds:
        bullets.append(f"Currently on {len(active_meds)} tracked medication(s): {', '.join(active_meds[:3])}{'...' if len(active_meds) > 3 else ''}. Ensure all are reconciled and patient understands dosing instructions.")

    return "\n".join(f"- {b}" for b in bullets)


def _build_trajectory_prompt(data: dict) -> str:
    conditions_str   = ", ".join(data.get("conditions", [])) or "none documented"
    history_str      = "\n".join(
        f"  {i+1}. {round(s*100,1)}%" for i, s in enumerate(data.get("risk_history_scores", []))
    ) or "  No history recorded"
    meds_str         = "\n".join(f"  - {m}" for m in data.get("active_medications", [])) or "  None tracked"
    interventions_str = "\n".join(f"  - {v}" for v in data.get("recent_interventions", [])) or "  None recorded"
    notes_str        = "\n".join(f"  - {n}" for n in data.get("recent_notes", [])) or "  None recorded"

    return f"""You are a clinical decision support assistant. Summarize this patient's clinical trajectory in 4-6 concise bullet points for a clinician.

Patient profile:
- Age: {data['age']}yo {'Male' if data['gender_encoded'] == 1 else 'Female'}
- Current risk: {data['risk_score']:.0%} ({data['risk_level']})
- Chronic conditions: {conditions_str}
- Total medications tracked: {data.get('num_medications', 0)}

Risk score history (newest first):
{history_str}

Current active medications:
{meds_str}

Recent interventions:
{interventions_str}

Recent clinical notes:
{notes_str}

Provide exactly 4-6 bullet points covering: risk trend, key clinical factors, medication situation, and recommended next steps.
Format: start each bullet with a dash (-). Be specific, clinical, and concise (1-2 sentences each). Do not include disclaimers."""


async def get_trajectory_summary(data: dict) -> str:
    prompt = _build_trajectory_prompt(data)
    try:
        if LLM_MODE == "groq" and GROQ_API_KEY:
            headers = {"Authorization": f"Bearer {GROQ_API_KEY}", "Content-Type": "application/json"}
            payload = {
                "model":       GROQ_MODEL,
                "messages":    [{"role": "user", "content": prompt}],
                "max_tokens":  600,
                "temperature": 0.3,
            }
            async with httpx.AsyncClient(timeout=60.0) as client:
                resp = await client.post(GROQ_API_URL, json=payload, headers=headers)
                resp.raise_for_status()
                return resp.json()["choices"][0]["message"]["content"].strip()
        elif LLM_MODE == "ollama":
            return await _call_ollama(prompt)
    except Exception:
        pass
    return _rule_based_trajectory(data)


async def _call_ollama(prompt: str) -> str:
    payload = {"model": OLLAMA_MODEL, "prompt": prompt, "stream": False}
    async with httpx.AsyncClient(timeout=60.0) as client:
        resp = await client.post(f"{OLLAMA_BASE_URL}/api/generate", json=payload)
        resp.raise_for_status()
        return resp.json()["response"].strip()


async def _call_groq(prompt: str) -> str:
    headers = {
        "Authorization": f"Bearer {GROQ_API_KEY}",
        "Content-Type": "application/json"
    }
    payload = {
        "model": GROQ_MODEL,
        "messages": [{"role": "user", "content": prompt}],
        "max_tokens": 300,
        "temperature": 0.3
    }
    async with httpx.AsyncClient(timeout=60.0) as client:
        resp = await client.post(GROQ_API_URL, json=payload, headers=headers)
        resp.raise_for_status()
        return resp.json()["choices"][0]["message"]["content"].strip()
