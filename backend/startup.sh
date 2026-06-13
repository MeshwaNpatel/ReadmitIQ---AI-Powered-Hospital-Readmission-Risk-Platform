#!/usr/bin/env bash
# Local dev startup script for the FastAPI backend.
# Checks that required ML artifacts exist before launching.

set -euo pipefail

DATA_DIR="${DATA_DIR:-./data}"

required_files=("model.pkl" "gold_data.csv" "feature_names.json")
missing=()

for f in "${required_files[@]}"; do
  if [ ! -f "$DATA_DIR/$f" ]; then
    missing+=("$f")
  fi
done

if [ ${#missing[@]} -gt 0 ]; then
  echo ""
  echo "ERROR: Missing required artifacts in $DATA_DIR/:"
  for f in "${missing[@]}"; do
    echo "  - $f"
  done
  echo ""
  echo "Run the Databricks notebooks first (in order):"
  echo "  1. databricks/01_bronze_ingestion.ipynb"
  echo "  2. databricks/02_silver_cleaning.ipynb"
  echo "  3. databricks/03_gold_features.ipynb"
  echo "  4. databricks/04_model_training.ipynb"
  echo ""
  echo "Then download the exports from Databricks FileStore:"
  echo "  /FileStore/exports/model.pkl          -> backend/data/model.pkl"
  echo "  /FileStore/exports/gold_data/*.csv    -> backend/data/gold_data.csv"
  echo "  /FileStore/exports/feature_names.json -> backend/data/feature_names.json"
  echo ""
  exit 1
fi

echo "All artifacts found. Starting FastAPI..."
exec uvicorn main:app --reload --host 0.0.0.0 --port 8000
