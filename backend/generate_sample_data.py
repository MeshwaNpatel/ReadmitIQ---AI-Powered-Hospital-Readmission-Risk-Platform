"""
Local data generation + model training script.
Replaces Databricks for local development/testing.
Generates synthetic patient data, trains XGBoost, exports artifacts to data/.
"""
import os
import json
import numpy as np
import pandas as pd
import joblib
import xgboost as xgb
from sklearn.model_selection import train_test_split
from sklearn.metrics import roc_auc_score, classification_report

np.random.seed(42)
N = 2000  # number of synthetic patients

os.makedirs("data", exist_ok=True)

# ── Generate synthetic patient features ──────────────────────────────────────
age = np.random.randint(18, 95, N)
gender_encoded = np.random.randint(0, 2, N)
num_total_visits = np.random.poisson(8, N).clip(1, 80)
num_inpatient_visits = np.random.poisson(2, N).clip(1, 20)
num_emergency_visits = np.random.poisson(1, N).clip(0, 15)
avg_visit_duration_hrs = np.random.exponential(24, N).clip(1, 200).round(2)
days_since_last_visit = np.random.exponential(90, N).clip(1, 730).astype(int)
num_chronic_conditions = np.random.poisson(2, N).clip(0, 12)
num_medications = np.random.poisson(3, N).clip(0, 20)
had_emergency_visit = (num_emergency_visits > 0).astype(int)

# Disease flags — more likely with age and conditions
has_diabetes     = ((np.random.rand(N) < (0.05 + age / 400 + num_chronic_conditions * 0.05)).clip(0, 1)).astype(int)
has_hypertension = ((np.random.rand(N) < (0.08 + age / 300 + num_chronic_conditions * 0.04)).clip(0, 1)).astype(int)
has_heart_disease= ((np.random.rand(N) < (0.03 + age / 500 + num_chronic_conditions * 0.06)).clip(0, 1)).astype(int)
has_copd         = ((np.random.rand(N) < (0.02 + age / 600 + num_chronic_conditions * 0.03)).clip(0, 1)).astype(int)

# ── Create readmission label (logistic relationship to features) ──────────────
log_odds = (
    -3.5
    + 0.03  * (age - 50)
    + 0.4   * had_emergency_visit
    + 0.15  * num_emergency_visits
    + 0.1   * num_inpatient_visits
    + 0.12  * num_chronic_conditions
    + 0.08  * num_medications
    + 0.3   * has_heart_disease
    + 0.25  * has_copd
    + 0.15  * has_diabetes
    + 0.1   * has_hypertension
    - 0.003 * days_since_last_visit
    + np.random.normal(0, 0.5, N)  # noise
)
prob = 1 / (1 + np.exp(-log_odds))
readmitted_30days = (np.random.rand(N) < prob).astype(int)

# ── Build DataFrame ───────────────────────────────────────────────────────────
patient_ids = [f"PT-{str(i).zfill(6)}" for i in range(1, N + 1)]

df = pd.DataFrame({
    "patient_id":             patient_ids,
    "age":                    age,
    "gender_encoded":         gender_encoded,
    "num_total_visits":       num_total_visits,
    "num_emergency_visits":   num_emergency_visits,
    "num_inpatient_visits":   num_inpatient_visits,
    "avg_visit_duration_hrs": avg_visit_duration_hrs,
    "days_since_last_visit":  days_since_last_visit,
    "num_chronic_conditions": num_chronic_conditions,
    "num_medications":        num_medications,
    "had_emergency_visit":    had_emergency_visit,
    "has_diabetes":           has_diabetes,
    "has_hypertension":       has_hypertension,
    "has_heart_disease":      has_heart_disease,
    "has_copd":               has_copd,
    "readmitted_30days":      readmitted_30days,
})

print(f"Generated {N} synthetic patients")
print(f"Readmission rate: {readmitted_30days.mean():.1%}")
print(f"Age range: {age.min()} – {age.max()}")

FEATURE_COLUMNS = [
    "age", "gender_encoded", "num_total_visits", "num_emergency_visits",
    "num_inpatient_visits", "avg_visit_duration_hrs", "days_since_last_visit",
    "num_chronic_conditions", "num_medications", "had_emergency_visit",
    "has_diabetes", "has_hypertension", "has_heart_disease", "has_copd",
]

# ── Train XGBoost ─────────────────────────────────────────────────────────────
X = df[FEATURE_COLUMNS]
y = df["readmitted_30days"]

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42, stratify=y
)

neg, pos = (y_train == 0).sum(), (y_train == 1).sum()
scale_pos_weight = neg / pos if pos > 0 else 1

model = xgb.XGBClassifier(
    n_estimators=200,
    max_depth=4,
    learning_rate=0.05,
    subsample=0.8,
    colsample_bytree=0.8,
    scale_pos_weight=scale_pos_weight,
    eval_metric="auc",
    random_state=42,
    n_jobs=-1,
    verbosity=0,
)
model.fit(X_train, y_train, eval_set=[(X_test, y_test)], verbose=False)

y_pred_proba = model.predict_proba(X_test)[:, 1]
auc = roc_auc_score(y_test, y_pred_proba)
print(f"\nModel trained  —  AUC-ROC: {auc:.4f}")
print(classification_report(y_test, (y_pred_proba >= 0.5).astype(int)))

# ── Export artifacts ──────────────────────────────────────────────────────────
joblib.dump(model, "data/model.pkl")
print("✓ Saved data/model.pkl")

df.to_csv("data/gold_data.csv", index=False)
print("✓ Saved data/gold_data.csv")

with open("data/feature_names.json", "w") as f:
    json.dump(FEATURE_COLUMNS, f)
print("✓ Saved data/feature_names.json")

print("\nAll artifacts ready. You can now start the backend:")
print("  uvicorn main:app --reload --port 8000")
