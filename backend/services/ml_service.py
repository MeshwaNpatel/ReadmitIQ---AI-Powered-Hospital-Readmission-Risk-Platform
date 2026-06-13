import os
import json
import joblib
import shap
import numpy as np
import pandas as pd
from typing import Dict, Tuple


class MLService:
    def __init__(self):
        self.model = None
        self.feature_names = None
        self.explainer = None
        self.patients_df = None
        self._loaded = False

    def load(self, data_dir: str):
        model_path    = os.path.join(data_dir, "model.pkl")
        features_path = os.path.join(data_dir, "feature_names.json")
        data_path     = os.path.join(data_dir, "gold_data.csv")

        if not os.path.exists(model_path):
            raise FileNotFoundError(
                f"model.pkl not found at {model_path}. "
                "Run Databricks notebooks first and place artifacts in backend/data/."
            )
        if not os.path.exists(data_path):
            raise FileNotFoundError(
                f"gold_data.csv not found at {data_path}. "
                "Run Databricks notebooks first and place artifacts in backend/data/."
            )
        if not os.path.exists(features_path):
            raise FileNotFoundError(
                f"feature_names.json not found at {features_path}. "
                "Run Databricks notebooks first and place artifacts in backend/data/."
            )

        self.model = joblib.load(model_path)

        with open(features_path) as f:
            self.feature_names = json.load(f)

        self.explainer = shap.TreeExplainer(self.model)

        self.patients_df = pd.read_csv(data_path)
        self.patients_df = self._score_all_patients(self.patients_df)

        self._loaded = True
        print(f"MLService loaded: {len(self.patients_df):,} patients scored")

    def _score_all_patients(self, df: pd.DataFrame) -> pd.DataFrame:
        X = df[self.feature_names]
        df = df.copy()
        df["risk_score"] = self.model.predict_proba(X)[:, 1].round(4)
        df["risk_level"] = df["risk_score"].apply(self._score_to_level)
        return df

    @staticmethod
    def _score_to_level(score: float) -> str:
        if score >= 0.6:
            return "HIGH"
        if score >= 0.3:
            return "MEDIUM"
        return "LOW"

    def get_all_patients(self, page: int = 1, page_size: int = 50,
                         risk_filter: str = None, search: str = None):
        df = self.patients_df.copy()

        if risk_filter and risk_filter.upper() in ["HIGH", "MEDIUM", "LOW"]:
            df = df[df["risk_level"] == risk_filter.upper()]

        if search:
            df = df[df["patient_id"].str.lower().str.contains(search.lower())]

        total = len(df)
        df = df.sort_values("risk_score", ascending=False)
        start = (page - 1) * page_size
        df = df.iloc[start: start + page_size]

        return df.to_dict("records"), total

    def get_patient_by_id(self, patient_id: str):
        row = self.patients_df[self.patients_df["patient_id"] == patient_id]
        if row.empty:
            return None
        return row.iloc[0].to_dict()

    def predict(self, features: Dict) -> Tuple[float, str, Dict[str, float]]:
        X = pd.DataFrame([features])[self.feature_names]
        score = float(self.model.predict_proba(X)[0, 1])
        level = self._score_to_level(score)
        shap_vals = self.explainer.shap_values(X)[0]
        shap_dict = {name: round(float(val), 4)
                     for name, val in zip(self.feature_names, shap_vals)}
        return round(score, 4), level, shap_dict

    def get_shap_for_patient(self, patient_id: str) -> Dict[str, float]:
        row = self.patients_df[self.patients_df["patient_id"] == patient_id]
        if row.empty:
            return {}
        X = row[self.feature_names]
        shap_vals = self.explainer.shap_values(X)[0]
        return {name: round(float(val), 4)
                for name, val in zip(self.feature_names, shap_vals)}

    def get_shap_for_patient_data(self, features: Dict) -> Dict[str, float]:
        X = pd.DataFrame([features])[self.feature_names]
        shap_vals = self.explainer.shap_values(X)[0]
        return {name: round(float(val), 4)
                for name, val in zip(self.feature_names, shap_vals)}

    def get_analytics_summary(self):
        df = self.patients_df.copy()

        df["age_group"] = pd.cut(
            df["age"],
            bins=[0, 30, 45, 60, 75, 100],
            labels=["<30", "30-44", "45-59", "60-74", "75+"]
        )
        age_risk = (df.groupby("age_group", observed=True)["risk_score"]
                      .mean().round(4).reset_index())
        age_risk.columns = ["age_group", "avg_risk_score"]

        importances = self.model.feature_importances_
        top_factors = sorted(
            [{"feature": n, "importance": round(float(v), 4)}
             for n, v in zip(self.feature_names, importances)],
            key=lambda x: x["importance"], reverse=True
        )[:5]

        return {
            "total_patients": len(df),
            "high_risk_count": int((df["risk_level"] == "HIGH").sum()),
            "medium_risk_count": int((df["risk_level"] == "MEDIUM").sum()),
            "low_risk_count": int((df["risk_level"] == "LOW").sum()),
            "readmission_rate": round(float(df["readmitted_30days"].mean()), 4),
            "avg_risk_score": round(float(df["risk_score"].mean()), 4),
            "risk_by_age_group": age_risk.to_dict("records"),
            "top_risk_factors": top_factors,
        }


# Singleton instance
ml_service = MLService()
