"""
Local Synthea data pipeline — replaces Databricks notebooks.
Bronze → Silver → Gold feature engineering using pandas.
Trains XGBoost on real Synthea clinical data.
Exports model.pkl, gold_data.csv, feature_names.json to data/.
"""
import os
import json
import warnings
import numpy as np
import pandas as pd
import joblib
import xgboost as xgb
from sklearn.model_selection import train_test_split
from sklearn.metrics import roc_auc_score, classification_report

warnings.filterwarnings("ignore")

SYNTHEA_PATH = os.path.join(os.path.dirname(__file__), "../synthea/output/csv")
OUTPUT_PATH  = os.path.join(os.path.dirname(__file__), "data")
os.makedirs(OUTPUT_PATH, exist_ok=True)

print("=" * 55)
print("  Patient Readmission Pipeline — Real Synthea Data")
print("=" * 55)

# ── BRONZE: Load raw CSVs ─────────────────────────────────
print("\n[1/5] Bronze — loading raw Synthea CSVs...")
patients_raw    = pd.read_csv(f"{SYNTHEA_PATH}/patients.csv",    low_memory=False)
encounters_raw  = pd.read_csv(f"{SYNTHEA_PATH}/encounters.csv",  low_memory=False)
conditions_raw  = pd.read_csv(f"{SYNTHEA_PATH}/conditions.csv",  low_memory=False)
medications_raw = pd.read_csv(f"{SYNTHEA_PATH}/medications.csv", low_memory=False)
print(f"  patients:    {len(patients_raw):,}")
print(f"  encounters:  {len(encounters_raw):,}")
print(f"  conditions:  {len(conditions_raw):,}")
print(f"  medications: {len(medications_raw):,}")

# ── SILVER: Clean & join ──────────────────────────────────
print("\n[2/5] Silver — cleaning and joining...")

# Clean patients
patients = (patients_raw
    .rename(columns={"Id": "patient_id", "BIRTHDATE": "birthdate",
                     "DEATHDATE": "deathdate", "GENDER": "gender"})
    .dropna(subset=["patient_id", "birthdate"])
    .drop_duplicates("patient_id")
    .assign(
        birthdate=lambda d: pd.to_datetime(d["birthdate"], errors="coerce"),
        age=lambda d: ((pd.Timestamp.now() - d["birthdate"]).dt.days / 365.25).astype(int),
        gender_encoded=lambda d: (d["gender"] == "M").astype(int),
        is_deceased=lambda d: d["deathdate"].notna().astype(int),
    )
    [["patient_id", "age", "gender_encoded", "is_deceased"]]
)

# Clean encounters
encounters = (encounters_raw
    .rename(columns={"Id": "encounter_id", "PATIENT": "patient_id",
                     "START": "start", "STOP": "stop",
                     "ENCOUNTERCLASS": "enc_class"})
    .dropna(subset=["patient_id", "start"])
    .assign(
        start_dt=lambda d: pd.to_datetime(d["start"], errors="coerce"),
        stop_dt=lambda d: pd.to_datetime(d["stop"], errors="coerce"),
        is_inpatient=lambda d: (d["enc_class"] == "inpatient").astype(int),
        is_emergency=lambda d: d["enc_class"].isin(["emergency", "urgentcare"]).astype(int),
        duration_hrs=lambda d: ((d["stop_dt"] - d["start_dt"])
                                .dt.total_seconds() / 3600).clip(0, 720).round(2),
    )
    [["encounter_id", "patient_id", "start_dt", "stop_dt",
      "enc_class", "is_inpatient", "is_emergency", "duration_hrs"]]
    .dropna(subset=["start_dt"])
)

# 30-day readmission label on inpatient stays
inpatient = (encounters[encounters["is_inpatient"] == 1]
    .sort_values(["patient_id", "start_dt"]))
inpatient["next_admit"] = inpatient.groupby("patient_id")["start_dt"].shift(-1)
inpatient["days_to_readmit"] = (
    (inpatient["next_admit"] - inpatient["stop_dt"]).dt.days
)
inpatient["readmitted_30days"] = (
    (inpatient["days_to_readmit"] >= 0) &
    (inpatient["days_to_readmit"] <= 30)
).astype(int)
print(f"  Inpatient encounters: {len(inpatient):,}")
print(f"  Readmission rate:     {inpatient['readmitted_30days'].mean():.1%}")

# ── GOLD: Feature engineering ─────────────────────────────
print("\n[3/5] Gold — engineering 14 ML features...")

# Visit features
visit_feats = (encounters.groupby("patient_id").agg(
    num_total_visits       = ("encounter_id", "count"),
    num_emergency_visits   = ("is_emergency",  "sum"),
    num_inpatient_visits   = ("is_inpatient",  "sum"),
    avg_visit_duration_hrs = ("duration_hrs",  "mean"),
    last_visit_dt          = ("start_dt",      "max"),
).reset_index()
.assign(
    avg_visit_duration_hrs=lambda d: d["avg_visit_duration_hrs"].round(2),
    had_emergency_visit=lambda d: (d["num_emergency_visits"] > 0).astype(int),
    days_since_last_visit=lambda d: (
        (pd.Timestamp.now(tz="UTC") - d["last_visit_dt"].dt.tz_convert("UTC"))
        .dt.days.clip(0, 3650)
    ),
))

# Condition features
conditions = conditions_raw.rename(columns={"PATIENT": "patient_id",
                                             "DESCRIPTION": "condition"})
cond_feats = (conditions.assign(
    has_diabetes=     lambda d: d["condition"].str.lower().str.contains("diabetes",     na=False).astype(int),
    has_hypertension= lambda d: d["condition"].str.lower().str.contains("hypertension|high blood pressure", na=False).astype(int),
    has_heart_disease=lambda d: d["condition"].str.lower().str.contains("heart|cardiac|coronary|myocardial", na=False).astype(int),
    has_copd=         lambda d: d["condition"].str.lower().str.contains("copd|emphysema|chronic obstructive", na=False).astype(int),
).groupby("patient_id").agg(
    num_chronic_conditions = ("condition",      "count"),
    has_diabetes           = ("has_diabetes",      "max"),
    has_hypertension       = ("has_hypertension",  "max"),
    has_heart_disease      = ("has_heart_disease", "max"),
    has_copd               = ("has_copd",           "max"),
).reset_index())

# Medication features
medications = medications_raw.rename(columns={"PATIENT": "patient_id",
                                               "DESCRIPTION": "medication"})
med_feats = (medications.groupby("patient_id")
    .agg(num_medications=("medication", "nunique"))
    .reset_index())

# Readmission label: 1 if the patient had ANY stay followed by readmission within 30 days
latest_label = (inpatient
    .groupby("patient_id")["readmitted_30days"]
    .max()
    .reset_index())

# Join all features
gold = (patients
    .merge(visit_feats,  on="patient_id", how="left")
    .merge(cond_feats,   on="patient_id", how="left")
    .merge(med_feats,    on="patient_id", how="left")
    .merge(latest_label, on="patient_id", how="left")
    .fillna({
        "num_total_visits": 0, "num_emergency_visits": 0,
        "num_inpatient_visits": 0, "num_medications": 0,
        "num_chronic_conditions": 0, "had_emergency_visit": 0,
        "has_diabetes": 0, "has_hypertension": 0,
        "has_heart_disease": 0, "has_copd": 0,
        "avg_visit_duration_hrs": 0.0, "days_since_last_visit": 365,
        "readmitted_30days": 0,
    })
    .query("num_inpatient_visits > 0")
    [["patient_id", "age", "gender_encoded",
      "num_total_visits", "num_emergency_visits", "num_inpatient_visits",
      "avg_visit_duration_hrs", "days_since_last_visit",
      "num_chronic_conditions", "num_medications", "had_emergency_visit",
      "has_diabetes", "has_hypertension", "has_heart_disease", "has_copd",
      "readmitted_30days"]]
)

print(f"  Gold patients (inpatient history): {len(gold):,}")
print(f"  Readmission rate: {gold['readmitted_30days'].mean():.1%}")

FEATURE_COLUMNS = [
    "age", "gender_encoded", "num_total_visits", "num_emergency_visits",
    "num_inpatient_visits", "avg_visit_duration_hrs", "days_since_last_visit",
    "num_chronic_conditions", "num_medications", "had_emergency_visit",
    "has_diabetes", "has_hypertension", "has_heart_disease", "has_copd",
]

# ── MODEL TRAINING ────────────────────────────────────────
print("\n[4/5] Training XGBoost on real Synthea data...")
X = gold[FEATURE_COLUMNS]
y = gold["readmitted_30days"]

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42, stratify=y
)

neg, pos = (y_train == 0).sum(), (y_train == 1).sum()
scale_pos_weight = neg / pos if pos > 0 else 1

model = xgb.XGBClassifier(
    n_estimators=300,
    max_depth=5,
    learning_rate=0.05,
    subsample=0.8,
    colsample_bytree=0.8,
    scale_pos_weight=scale_pos_weight,
    eval_metric="auc",
    random_state=42,
    n_jobs=-1,
    verbosity=0,
)
model.fit(X_train, y_train,
          eval_set=[(X_test, y_test)],
          verbose=False)

y_prob = model.predict_proba(X_test)[:, 1]
auc = roc_auc_score(y_test, y_prob)
print(f"  AUC-ROC: {auc:.4f}")
print(classification_report(y_test, (y_prob >= 0.5).astype(int)))

# ── EXPORT ARTIFACTS ──────────────────────────────────────
print("\n[5/5] Exporting artifacts...")
joblib.dump(model, f"{OUTPUT_PATH}/model.pkl")
print(f"  ✓ model.pkl")

gold.to_csv(f"{OUTPUT_PATH}/gold_data.csv", index=False)
print(f"  ✓ gold_data.csv  ({len(gold):,} patients)")

with open(f"{OUTPUT_PATH}/feature_names.json", "w") as f:
    json.dump(FEATURE_COLUMNS, f)
print(f"  ✓ feature_names.json")

print("\n✅ Pipeline complete. Real Synthea data ready in backend/data/")
print("   Next step: run reseed_supabase.py to replace DB with real patients.")
