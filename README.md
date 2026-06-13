# ReadmitIQ — Clinical Intelligence Platform

> AI-powered 30-day hospital readmission risk prediction with SHAP explanations, LLM clinical summaries, medication tracking, intervention logging, and escalation monitoring — built end-to-end from raw EHR data to a deployed production web application.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-frontend--kappa--six--17.vercel.app-6366f1?style=flat-square&logo=vercel)](https://frontend-kappa-six-17.vercel.app)
[![API Docs](https://img.shields.io/badge/API%20Docs-onrender.com%2Fdocs-10b981?style=flat-square&logo=fastapi)](https://patient-readmission-predictor.onrender.com/docs)
[![AUC-ROC](https://img.shields.io/badge/AUC--ROC-0.9617-6366f1?style=flat-square)](https://patient-readmission-predictor.onrender.com/docs)
[![XGBoost](https://img.shields.io/badge/Model-XGBoost%20%2B%20SHAP-f97316?style=flat-square)](https://xgboost.readthedocs.io)

---

## Overview

ReadmitIQ is a full-stack healthcare ML platform that predicts the probability a patient will be readmitted to hospital within 30 days of discharge. It combines:

- A **production XGBoost model** (AUC-ROC 0.9617) trained on 8,032 real Synthea inpatient patients via a Databricks Medallion pipeline
- A **FastAPI backend** serving live predictions, SHAP explanations, and Groq LLM clinical summaries
- A **Next.js clinical dashboard** with patient management, risk escalation monitoring, medication tracking, intervention logging, and PDF report export
- **Supabase PostgreSQL** as the database with auth

---

## Features

### Machine Learning
- XGBoost classifier trained on 8,032 Synthea inpatient patients — **AUC-ROC 0.9617**
- 14 engineered clinical features (visits, chronic conditions, medications, demographics)
- SHAP TreeExplainer for per-patient feature attribution — ranked list with proportional bars
- Groq LLM (llama3-8b-8192) generates AI clinical explanations and trajectory summaries with rule-based fallback
- One-click model retraining from the Analytics page

### Dashboard
- Live stat cards: total patients, high-risk count, readmission rate, avg risk score
- Risk Distribution donut chart with total-in-center + 2-col legend
- Risk by Age Group bar chart
- Attention Required card — surfaces escalating patients the moment you log in
- Model confidence bar (AUC 96.2%)
- Most Recent Patients table with risk progress bars, clinical flag chips, and one-click drill-down

### Patient Management
- Full CRUD — add, edit, delete patients with demographics (DOB, insurance, location, phone)
- Bulk CSV import with preview table and per-row validation
- Search by name or ID, filter by risk level, filter by date range (today / week / month / all time)
- Auto-intake note on patient creation; admitting physician note support
- HIGH-risk patient email alert via Resend on admission

### Patient Detail
- SVG circular risk gauge + HIGH / MEDIUM / LOW badge
- Demographics: Name, DOB/Age, Gender, Insurance, Location, Phone
- 4 stat cards: Annual Visits, Medications, Admissions, Risk Tier
- Risk Score Trend line chart with HIGH/MEDIUM reference lines and color-coded dots
- SHAP ranked list — red bars increase risk, green bars decrease it
- AI Clinical Explanation (auto-loads on page open, Regenerate on demand)
- Clinical Trajectory summary (auto-loads on page open, Regenerate on demand)
- Medication tracker — add/stop/delete, polypharmacy alert (≥5 active), interaction column
- Intervention tracker — preset action chips + custom input, toggle open ↔ done, View All modal
- Clinical Notes — add/delete, View All modal
- Unified Activity Timeline — chronological feed of risk changes, notes, interventions, medications

### Patients to Watch
- Dedicated escalation dashboard — patients whose risk score rose between their two most recent assessments
- Threshold filter tabs: Any / >5% / >10% / >20%
- Stat cards: escalating count, now HIGH risk, largest single increase
- Table: initials avatar, delta badge, previous/current score bars, level-change display (MEDIUM → HIGH)

### Analytics
- KPI cards: total patients, readmission rate, high-risk count, avg risk score
- Risk Distribution Overview — 3-col breakdown (High/Medium/Low) with percentages
- Risk Distribution donut + Age Risk bar + Top Risk Factors bar charts
- Cohort Risk Analysis — avg risk and HIGH-risk rate by condition group (Diabetes, Hypertension, Heart Disease, COPD, Multi-Condition)
- Model Retraining card — 2-step confirmation, live AUC result after retraining

### PDF Report Export
- One-click clinical report per patient (jsPDF, fully client-side)
- Sections: demographics, clinical stats, SHAP factor table, AI clinical explanation, medication risk profile (polypharmacy alerts, drug class context, overlap notes), risk score history (mini line chart + full table)
- Multi-page with page numbers and confidentiality footer on every page

### Infrastructure
- Supabase Auth (JWT, email/password) — all routes protected, sidebar hidden on `/login`
- Backend cold-start detection on every page — animated wakeup screen with 5s auto-retry
- Fixed 260px sidebar with mobile hamburger menu + bottom nav
- Sticky TopAppBar per page

---

## Architecture

```
Synthea EHR (22,993 patients)
        │
        ▼
┌──────────────────────────────────────┐
│         DATABRICKS (offline)         │
│  Bronze  → raw CSVs to Delta Lake    │
│  Silver  → joined, cleaned, labeled  │
│  Gold    → 14 ML features            │
│  XGBoost → model.pkl (AUC 0.9617)   │
└────────────────┬─────────────────────┘
                 │  model.pkl + gold_data.csv
                 ▼
┌──────────────────────────────────────┐
│      FASTAPI BACKEND (Render)        │
│  XGBoost inference + SHAP            │
│  Groq LLM clinical summaries         │
│  Resend email alerts                 │
│  SQLAlchemy → Supabase PostgreSQL    │
└────────────────┬─────────────────────┘
                 │  REST API
                 ▼
┌──────────────────────────────────────┐
│     NEXT.JS 16 FRONTEND (Vercel)     │
│  Supabase Auth · Recharts · jsPDF   │
│  6 pages: Dashboard · Patients ·    │
│  Patient Detail · Watch · Predict · │
│  Analytics                           │
└────────────────┬─────────────────────┘
                 │
                 ▼
         Supabase PostgreSQL
  patients · patient_risk_history
  patient_notes · patient_interventions
  patient_medications
```

---

## Tech Stack

| Layer | Technologies |
|-------|-------------|
| Data Pipeline | Synthea EHR, Databricks, PySpark, Delta Lake (Medallion Architecture) |
| Machine Learning | XGBoost 2.0, scikit-learn, SHAP TreeExplainer, joblib |
| Backend | FastAPI, SQLAlchemy, Pydantic v2, Python 3.11, Docker |
| Database | Supabase (PostgreSQL + pgBouncer pooler) |
| Auth | Supabase Auth (JWT, email/password) |
| GenAI | Groq (llama3-8b-8192) + rule-based fallback |
| Email | Resend |
| Frontend | Next.js 16, TypeScript, Tailwind CSS, SWR |
| Charts | Recharts |
| PDF Export | jsPDF (client-side) |
| Icons | Material Symbols Outlined (Google Fonts) |
| Deployment | Render (Docker) · Vercel |

---

## ML Pipeline

The model is trained on a Bronze → Silver → Gold Medallion Architecture on Databricks:

| Stage | Notebook | What happens |
|-------|----------|-------------|
| Bronze | `01_bronze_ingestion.ipynb` | Raw Synthea CSVs → Delta Lake tables |
| Silver | `02_silver_cleaning.ipynb` | Join patients + encounters + conditions + medications, create 30-day readmission label using window functions |
| Gold | `03_gold_features.ipynb` | Engineer 14 features, filter to inpatient-only encounters |
| Model | `04_model_training.ipynb` | Train XGBoost with `scale_pos_weight` for class imbalance, evaluate AUC-ROC, export SHAP explainer |

### 14 Clinical Features

| Feature | Description |
|---------|-------------|
| `age` | Patient age |
| `gender_encoded` | 1 = Male, 0 = Female |
| `num_total_visits` | Total encounter count |
| `num_emergency_visits` | Emergency / urgent care visits |
| `num_inpatient_visits` | Inpatient hospitalizations |
| `avg_visit_duration_hrs` | Average encounter duration (hrs) |
| `days_since_last_visit` | Days since most recent encounter |
| `num_chronic_conditions` | Total coded chronic conditions |
| `num_medications` | Distinct active medications |
| `had_emergency_visit` | Binary: any emergency visit |
| `has_diabetes` | Binary: diabetes diagnosis |
| `has_hypertension` | Binary: hypertension diagnosis |
| `has_heart_disease` | Binary: cardiac condition |
| `has_copd` | Binary: COPD / emphysema |

**Target:** `readmitted_30days` — 1 if re-admitted as inpatient within 30 days of discharge.  
**Result:** AUC-ROC **0.9617** on held-out test set (8,032 Synthea inpatient patients).

---

## Database Schema

| Table | Description |
|-------|-------------|
| `patients` | 8,039 patients — 14 ML features + risk score + demographics (DOB, insurance, location, phone) |
| `patient_risk_history` | Risk snapshots over time per patient — powers the escalation detection and trend chart |
| `patient_notes` | Clinical notes with author + timestamp |
| `patient_interventions` | Clinical actions with status (open/done) + resolved_at |
| `patient_medications` | Medication history — drug name, dose, status (active/stopped), reason, started_at, stopped_at |

---

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/health` | Health check + model status |
| `GET` | `/patients` | Paginated list (search, risk filter, date filter) |
| `POST` | `/patients` | Add patient — triggers email if HIGH risk |
| `GET` | `/patients/{id}` | Patient detail |
| `PUT` | `/patients/{id}` | Update — recalculates risk, saves history snapshot |
| `DELETE` | `/patients/{id}` | Delete patient |
| `GET` | `/patients/{id}/shap` | SHAP values |
| `GET` | `/patients/{id}/history` | Risk score history |
| `GET` | `/patients/{id}/notes` | Clinical notes |
| `POST` | `/patients/{id}/notes` | Add note |
| `DELETE` | `/patients/{id}/notes/{note_id}` | Delete note |
| `GET` | `/patients/{id}/medications` | Medication history |
| `POST` | `/patients/{id}/medications` | Add medication |
| `PATCH` | `/patients/{id}/medications/{id}/stop` | Stop medication |
| `DELETE` | `/patients/{id}/medications/{id}` | Delete medication |
| `GET` | `/patients/{id}/interventions` | Intervention list |
| `POST` | `/patients/{id}/interventions` | Log intervention |
| `PATCH` | `/patients/{id}/interventions/{id}` | Toggle open ↔ done |
| `DELETE` | `/patients/{id}/interventions/{id}` | Delete intervention |
| `GET` | `/patients/{id}/timeline` | Unified activity timeline |
| `POST` | `/patients/{id}/trajectory` | AI clinical trajectory summary |
| `POST` | `/patients/bulk-import` | CSV bulk import |
| `GET` | `/patients/import-template` | Download CSV template |
| `POST` | `/predict` | Predict risk for ad-hoc patient |
| `POST` | `/explain` | Generate AI clinical explanation |
| `GET` | `/analytics/summary` | Live population statistics |
| `GET` | `/analytics/escalations` | Patients with rising risk scores |
| `GET` | `/analytics/cohorts` | Risk breakdown by condition cohort |
| `POST` | `/admin/retrain` | Retrain XGBoost on all DB patients |

Full interactive docs: https://patient-readmission-predictor.onrender.com/docs

---

## Local Setup

### Prerequisites

- Python 3.10+
- Node.js 18+
- [Supabase](https://supabase.com) project (free tier)
- [Groq](https://groq.com) API key (free — 14,400 req/day)
- [Resend](https://resend.com) API key (free tier)

### 1. Clone

```bash
git clone https://github.com/MeshwaNpatel/readmitiq.git
cd patient-readmission-predictor
```

### 2. Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env
# Fill in: DATABASE_URL, GROQ_API_KEY, RESEND_API_KEY, ALERT_EMAIL, FRONTEND_URL

uvicorn main:app --reload --port 8000
# → http://localhost:8000/docs
```

The `data/` folder contains `model.pkl`, `gold_data.csv`, and `feature_names.json` committed directly — no external storage needed.

### 3. Frontend

```bash
cd frontend
npm install

# Create frontend/.env.local:
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key

npm run dev
# → http://localhost:3000
```

### Environment Variables

**Backend (`backend/.env`)**
```env
DATABASE_URL=postgresql://postgres.<ref>:<password>@aws-1-us-east-2.pooler.supabase.com:6543/postgres
LLM_MODE=groq
GROQ_API_KEY=gsk_...
GROQ_MODEL=llama3-8b-8192
RESEND_API_KEY=re_...
ALERT_EMAIL=your@email.com
FRONTEND_URL=http://localhost:3000
DATA_DIR=./data
```

**Frontend (`frontend/.env.local`)**
```env
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
```

---

## Deployment

### Backend → Render

The `render.yaml` at the repo root configures the service automatically.

1. Push to GitHub
2. Render → New Web Service → connect repo → `render.yaml` is auto-detected
3. Set env vars in Render dashboard: `DATABASE_URL`, `LLM_MODE=groq`, `GROQ_API_KEY`, `GROQ_MODEL`, `RESEND_API_KEY`, `ALERT_EMAIL`, `FRONTEND_URL`, `DATA_DIR=./data`
4. Deploy — `model.pkl` and `gold_data.csv` are committed, no external model storage needed

### Frontend → Vercel

1. Vercel → New Project → import repo
2. Set Root Directory to `frontend`
3. Add env vars: `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Deploy

---

## Project Structure

```
patient-readmission-predictor/
├── render.yaml
├── databricks/                          ← PySpark notebooks (Bronze→Silver→Gold→Model)
├── backend/
│   ├── main.py                          ← FastAPI app, CORS, lifespan
│   ├── database.py                      ← SQLAlchemy models (5 tables)
│   ├── Dockerfile
│   ├── routers/
│   │   ├── patients.py                  ← CRUD + search + date filter
│   │   ├── predict.py                   ← POST /predict
│   │   ├── explain.py                   ← POST /explain (LLM)
│   │   ├── analytics.py                 ← Summary stats + escalations CTE
│   │   ├── notes.py                     ← Clinical notes CRUD
│   │   ├── medications.py               ← Medication history CRUD
│   │   ├── interventions.py             ← Intervention tracker CRUD
│   │   ├── timeline.py                  ← Unified timeline + trajectory
│   │   ├── bulk_import.py               ← CSV bulk import
│   │   └── admin.py                     ← Retrain + backfill utilities
│   ├── services/
│   │   ├── ml_service.py                ← XGBoost + SHAP singleton
│   │   ├── llm_service.py               ← Groq / rule-based fallback
│   │   └── email_service.py             ← Resend HIGH-risk alerts
│   └── data/
│       ├── model.pkl
│       ├── gold_data.csv
│       └── feature_names.json
└── frontend/
    ├── app/
    │   ├── page.tsx                     ← Dashboard
    │   ├── patients/page.tsx            ← Patient list
    │   ├── patients/[id]/page.tsx       ← Patient detail
    │   ├── patients/new/page.tsx        ← Add patient
    │   ├── patients/[id]/edit/page.tsx  ← Edit patient
    │   ├── patients/import/page.tsx     ← Bulk CSV import
    │   ├── watch/page.tsx               ← Patients to Watch
    │   ├── predict/page.tsx             ← Manual prediction
    │   ├── analytics/page.tsx           ← Analytics + retraining
    │   └── login/page.tsx               ← Supabase Auth
    ├── components/
    │   ├── layout/
    │   │   ├── Sidebar.tsx              ← Fixed 260px sidebar + mobile nav
    │   │   ├── AppShell.tsx             ← Conditional sidebar offset
    │   │   └── WakingScreen.tsx         ← Backend cold-start UI
    │   ├── dashboard/                   ← Chart components (Pie, Age, Cohort, Feature)
    │   └── patients/
    │       ├── RiskGauge.tsx            ← SVG circular gauge
    │       ├── RiskBadge.tsx
    │       ├── RiskTrendChart.tsx
    │       ├── MedicationTracker.tsx    ← Table with polypharmacy alert
    │       ├── InterventionTracker.tsx  ← Action logging + modal
    │       ├── NotesTimeline.tsx        ← Clinical notes + modal
    │       ├── UnifiedTimeline.tsx      ← Activity feed + modal
    │       ├── TrajectoryCard.tsx       ← AI trajectory summary
    │       └── DownloadReportButton.tsx ← jsPDF multi-section report
    └── lib/
        ├── api.ts                       ← All fetch functions
        └── types.ts                     ← TypeScript interfaces
```

---

## Resume Bullets

- Engineered a **Bronze → Silver → Gold Medallion pipeline** on Databricks using PySpark and Delta Lake across 5 Synthea EHR tables (22,993 patients), producing 14 clinical ML features filtered to inpatient-only encounters with a 30-day readmission label
- Trained an **XGBoost classifier (AUC-ROC 0.9617)** with SHAP TreeExplainer for per-patient feature attribution and deployed it as a FastAPI singleton service on Render via Docker, handling inference, SHAP computation, and LLM explanation generation via Groq
- Built a **Next.js 16 clinical intelligence platform** (ReadmitIQ) with Supabase Auth, risk stratification across 8,039 patients, real-time escalation detection using a CTE window-function query, medication/intervention/notes tracking, and jsPDF multi-section report export
- Implemented a **full clinical workflow**: risk trend history, SHAP ranked explanations, AI trajectory summaries (Groq + rule-based fallback), polypharmacy alerts, unified activity timeline, bulk CSV import, and Resend email alerts on HIGH-risk patient admission

---

## Screenshots

### Dashboard
![Dashboard — stat cards, risk distribution, age chart, attention card](docs/screenshots/dashboard-1.png)
![Dashboard — most recent patients table with risk scores and clinical flags](docs/screenshots/dashboard-2.png)

### Patient List
![Patients — search, risk filter, paginated table with ring scores](docs/screenshots/patients.png)

### Patient Detail
![Patient Detail — risk gauge, demographics, stat cards](docs/screenshots/patient-detail-1.png)
![Patient Detail — SHAP ranked list, AI clinical explanation, clinical trajectory](docs/screenshots/patient-detail-2.png)
![Patient Detail — medication tracker, interventions, notes, unified timeline](docs/screenshots/patient-detail-3.png)

### Patients to Watch
![Watch — escalation table with delta badges and level changes](docs/screenshots/watch.png)

### Analytics
![Analytics — KPI cards, risk distribution overview, charts](docs/screenshots/analytics-1.png)
![Analytics — cohort risk analysis and model retraining card](docs/screenshots/analytics-2.png)

---


