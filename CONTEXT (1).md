# Patient Readmission Risk Predictor — Full Context

## Project Overview
Full-stack healthcare ML platform that predicts 30-day hospital readmission risk, explains predictions using SHAP values, and generates AI clinical summaries. Includes medication tracking, clinical notes, intervention logging, unified activity timeline, and AI trajectory summaries.

## Live URLs
- **Frontend (Vercel):** https://frontend-kappa-six-17.vercel.app
- **Backend (Render):** https://patient-readmission-predictor.onrender.com
- **API Docs:** https://patient-readmission-predictor.onrender.com/docs
- **GitHub:** https://github.com/MeshwaNpatel/patient-readmission-predictor

## Architecture
```
Synthea (22,993 patients) → Local Pipeline → XGBoost Model
                                    ↓
                            FastAPI Backend (Render)
                                    ↓
                            Next.js Frontend (Vercel)
                                    ↓
                            Supabase PostgreSQL DB
```

## Tech Stack
| Layer | Technologies |
|-------|-------------|
| Data Pipeline | Synthea EHR, pandas (Bronze→Silver→Gold) |
| Machine Learning | XGBoost (AUC 0.9617), SHAP, scikit-learn |
| Backend | FastAPI, SQLAlchemy, Pydantic v2 |
| Database | Supabase (PostgreSQL, pgBouncer pooler) |
| GenAI | Resend (email alerts) + Groq (llama3-8b-8192) + rule-based fallback |
| Frontend | Next.js 16.2.7, TypeScript, Tailwind CSS |
| Charts | Recharts |
| Auth | Supabase Auth |
| Deployment | Render (Docker backend) + Vercel (frontend) |

## Project Structure
```
patient-readmission-predictor/
├── README.md
├── render.yaml
├── synthea/
│   └── output/csv/
├── databricks/
│   ├── 01_bronze_ingestion.ipynb
│   ├── 02_silver_cleaning.ipynb
│   ├── 03_gold_features.ipynb
│   └── 04_model_training.ipynb
├── backend/
│   ├── main.py                     ← FastAPI app, CORS, lifespan
│   ├── database.py                 ← SQLAlchemy models
│   ├── seed_db.py                  ← Seeds DB from gold_data.csv
│   ├── synthea_pipeline.py
│   ├── reseed_supabase.py
│   ├── generate_sample_data.py     ← Local synthetic data (bypasses Databricks)
│   ├── requirements.txt
│   ├── Dockerfile
│   ├── startup.sh
│   ├── .env / .env.example
│   ├── routers/
│   │   ├── patients.py             ← CRUD + search + date filter
│   │   ├── predict.py              ← POST /predict
│   │   ├── explain.py              ← POST /explain (LLM)
│   │   ├── analytics.py            ← GET /analytics/summary
│   │   ├── notes.py                ← Clinical notes CRUD
│   │   ├── bulk_import.py          ← CSV bulk import
│   │   ├── admin.py                ← /retrain, /backfill-dates, /generate-names
│   │   ├── interventions.py        ← Intervention tracker
│   │   ├── medications.py          ← Medication history CRUD
│   │   └── timeline.py             ← Unified timeline + trajectory
│   ├── models/
│   │   └── schemas.py
│   ├── services/
│   │   ├── ml_service.py           ← XGBoost inference + SHAP singleton
│   │   ├── llm_service.py          ← Groq / Ollama / rule-based fallback
│   │   └── email_service.py        ← Resend email alerts for HIGH risk
│   └── data/
│       ├── model.pkl
│       ├── gold_data.csv
│       └── feature_names.json
└── frontend/
    ├── vercel.json
    ├── middleware.ts
    ├── app/
    │   ├── layout.tsx              ← Root layout + Sidebar
    │   ├── page.tsx                ← Dashboard
    │   ├── login/page.tsx
    │   ├── patients/
    │   │   ├── page.tsx
    │   │   ├── new/page.tsx        ← Add Patient form
    │   │   ├── import/page.tsx     ← Bulk CSV Import
    │   │   └── [id]/
    │   │       ├── page.tsx        ← Patient detail
    │   │       └── edit/page.tsx
    │   ├── predict/page.tsx
    │   ├── watch/page.tsx          ← Patients to Watch (risk escalations)
    │   └── analytics/page.tsx
    ├── components/
    │   ├── layout/
    │   │   ├── Sidebar.tsx         ← Fixed left sidebar, hidden on /login
    │   │   ├── AppShell.tsx        ← Conditional sidebar offset, skips /login
    │   │   └── Navbar.tsx          ← (legacy, replaced by Sidebar)
    │   ├── dashboard/
    │   │   ├── AlertBanner.tsx
    │   │   ├── RetrainCard.tsx
    │   │   ├── RiskDistributionChart.tsx  ← (legacy bar chart, replaced by RiskPieChart)
    │   │   ├── RiskPieChart.tsx    ← Donut chart, total in center, 2-col legend
    │   │   ├── AgeRiskChart.tsx
    │   │   ├── CohortChart.tsx
    │   │   └── FeatureImportanceChart.tsx
    │   ├── patients/
    │   │   ├── RiskBadge.tsx
    │   │   ├── RiskGauge.tsx
    │   │   ├── RiskTrendChart.tsx
    │   │   ├── NotesTimeline.tsx
    │   │   ├── DownloadReportButton.tsx
    │   │   ├── MedicationTracker.tsx   ← Table: Medication|Dosage|Status|Interactions, Polypharmacy Alert
    │   │   ├── TrajectoryCard.tsx      ← Auto-loads on mount, Regenerate only
    │   │   └── UnifiedTimeline.tsx
    │   └── prediction/
    │       ├── ShapChart.tsx
    │       └── ExplainCard.tsx         ← Auto-loads on mount, Regenerate only
    └── lib/
        ├── api.ts
        ├── types.ts
        └── supabase/
            ├── client.ts
            └── server.ts
```

## Database Tables (Supabase)
- **patients** — 8,039 patients with 14 ML features + risk_score + risk_level + name + dob + insurance + location + phone + created_at
- **patient_risk_history** — Risk snapshots over time per patient
- **patient_notes** — Clinical notes with author + timestamp
- **patient_interventions** — Intervention actions with status + resolved_at
- **patient_medications** — Medication history (drug_name, dose, status, reason, started_at, stopped_at, added_by)

## API Endpoints (22+)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Health check |
| GET | `/patients` | Paginated list (search, risk filter, date filter) |
| POST | `/patients` | Add single patient (triggers email if HIGH risk) |
| GET | `/patients/{id}` | Patient detail |
| PUT | `/patients/{id}` | Update patient |
| DELETE | `/patients/{id}` | Delete patient |
| GET | `/patients/{id}/shap` | SHAP values |
| GET | `/patients/{id}/history` | Risk history over time |
| GET | `/patients/{id}/notes` | Clinical notes |
| POST | `/patients/{id}/notes` | Add note |
| DELETE | `/patients/{id}/notes/{note_id}` | Delete note |
| GET | `/patients/{id}/medications` | Medication history |
| POST | `/patients/{id}/medications` | Add medication |
| PATCH | `/patients/{id}/medications/{id}/stop` | Stop medication |
| DELETE | `/patients/{id}/medications/{id}` | Delete medication |
| GET | `/patients/{id}/timeline` | Unified activity timeline |
| POST | `/patients/{id}/trajectory` | AI clinical trajectory summary |
| POST | `/patients/bulk-import` | CSV bulk import |
| GET | `/patients/import-template` | Download CSV template |
| POST | `/predict` | Predict risk for new patient |
| POST | `/explain` | Generate AI clinical explanation |
| GET | `/analytics/summary` | Live stats from DB |
| GET | `/analytics/escalations` | Patients whose risk increased |
| GET | `/analytics/cohorts` | Cohort risk analysis |
| POST | `/admin/retrain` | Retrain XGBoost on all DB patients |
| POST | `/admin/backfill-dates` | Spread seeded patient dates |
| POST | `/admin/generate-names` | Generate names for unnamed patients |
| POST | `/admin/backfill-demographics` | Generate DOB, insurance, location, phone for all patients |

## ML Features (14 total)
age, gender_encoded, num_total_visits, num_emergency_visits, num_inpatient_visits, avg_visit_duration_hrs, days_since_last_visit, num_chronic_conditions, num_medications, had_emergency_visit, has_diabetes, has_hypertension, has_heart_disease, has_copd

**Target:** readmitted_30days (1 = readmitted within 30 days)
**Model:** XGBoost with scale_pos_weight for class imbalance
**AUC-ROC:** 0.9617 (trained on 8,032 real Synthea inpatient patients)

## Environment Variables
### Backend (.env)
```
LLM_MODE=ollama (or groq for production)
OLLAMA_BASE_URL=http://localhost:11434
GROQ_API_KEY=<your_groq_key>
GROQ_MODEL=llama3-8b-8192
OLLAMA_MODEL=llama3.2
DATA_DIR=./data
DATABASE_URL=postgresql://postgres.vwmnkhsjjczgvychvyjm:<PASSWORD>@aws-1-us-east-2.pooler.supabase.com:6543/postgres
RESEND_API_KEY=re_U8HztSwh_94voy5Y9GygM7JWK5LvwJkZg
ALERT_EMAIL=meshwapatel0013@gmail.com
FRONTEND_URL=https://frontend-kappa-six-17.vercel.app
```
### Frontend (.env.local)
```
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_SUPABASE_URL=https://vwmnkhsjjczgvychvyjm.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGci...
```

## Render Environment Variables (Production)
- DATABASE_URL (Supabase pooler URL with %40 encoded password)
- LLM_MODE=groq
- GROQ_MODEL=llama3-8b-8192
- DATA_DIR=./data
- RESEND_API_KEY
- ALERT_EMAIL=meshwapatel0013@gmail.com
- FRONTEND_URL=https://frontend-kappa-six-17.vercel.app

## How to Run Locally
```bash
# Backend
cd backend
source venv/bin/activate
cp .env.example .env  # fill in values
uvicorn main:app --reload --port 8000

# Frontend (new terminal)
cd frontend
npm run dev
# → http://localhost:3000
```

## Key Decisions Made
- Supabase used for PostgreSQL (free, pooler URL on port 6543)
- Synthea inpatient-only filter kept (clinically correct)
- Rule-based explanation fallback when no LLM available
- Resend free tier sends only to registered email
- model.pkl + gold_data.csv + feature_names.json committed to GitHub (force-added)
- Dashboard uses client-side fetching for live counts
- Date filters backfilled via /admin/backfill-dates endpoint
- Patients list: newest-first on All Time, highest-risk-first on date filters
- @ in Supabase password URL-encoded as %40
- Dockerfile: RUN python generate_sample_data.py to bake artifacts into image
- requirements.txt uses >= versions (not frozen) for Docker compatibility
- Next.js 16: use `window.location.href` for auth redirects (login + logout) — router.push+refresh causes navigation collision crash
- AppShell client component wraps children in layout to conditionally apply sidebar offset (skipped on /login)
- AI Clinical Explanation + Clinical Trajectory both auto-fetch on mount via useEffect; Regenerate button only
- Patient stat cards use semantic colors + thresholds (e.g. days > 90 = red "overdue follow-up")
- MedicationCreate schema accepts status field; status=stopped sets stopped_at at creation time
- /admin/backfill-demographics run 2026-06-10: populated 8,039 patients with fake DOB, insurance, location, phone

## Design System (Current — Stitch-based)
- Brand: "ReadmitIQ | Clinical Intelligence" (rebranded from "Indigo RX" in Session 15)
- Layout: Fixed left sidebar (260px) + sticky TopAppBar (h-16) per page
- Icons: Material Symbols Outlined (Google Fonts, FILL/wght variation)
- Background: bg-gray-50
- Cards: bg-white rounded-xl border border-gray-200 shadow-sm
- Primary: bg-indigo-600 hover:bg-indigo-700
- Active nav: bg-indigo-50 text-indigo-800 border-l-4 border-indigo-600
- Stat cards: border-t-2 colored accents + Material Symbol icon badge + sub-label
- Risk colors: RED (#dc2626) HIGH ≥60% · AMBER (#d97706) MEDIUM 30–59% · INDIGO (#4f46e5) LOW <30%
- TopAppBar pattern: sticky top-0 z-40 bg-white border-b border-gray-200 shadow-sm h-16 px-6
- Font: Inter
- Sidebar hidden on /login; AppShell skips md:ml-[260px] offset on /login

---

# Build Log (Sessions 1–8)

## Session 1 — Project Setup (Phase 1)
- Created patient-readmission-predictor/ on Desktop
- Git repo initialized with full folder structure
- .gitignore, README.md, render.yaml
- Python venv (39 packages installed)
- Next.js 14 + TypeScript + Tailwind + shadcn/ui + Recharts + SWR initialized

## Session 2 — Databricks Notebooks (Phases 2–3)
### 01_bronze_ingestion.ipynb
- Reads 5 Synthea CSVs from DBFS to Delta Bronze tables
- Adds _ingested_at, _source_file metadata columns

### 02_silver_cleaning.ipynb
- patients_clean: age, gender_encoded, is_deceased
- encounters_clean: duration_hrs, is_emergency, is_inpatient
- inpatient_with_next: Window function for next admission, 30-day readmission label
- conditions_clean

## Session 3 — Gold + Model Training (Phases 4–5) + FastAPI Start (Phase 6)
### 03_gold_features.ipynb
- visit_features: aggregates per patient (num_total_visits, num_emergency_visits, etc.)
- chronic_conditions: flags has_diabetes, has_hypertension, has_heart_disease, has_copd
- med_features: num_medications
- gold: joins all, filters inpatient-only, selects 14 features + target

### 04_model_training.ipynb
- XGBClassifier (n_estimators=300, max_depth=5, lr=0.05, scale_pos_weight)
- AUC-ROC evaluation + ROC curve + feature importance
- SHAP TreeExplainer

### FastAPI backend files created:
- schemas.py: PatientSummary, PatientDetail, PredictRequest/Response, ExplainRequest/Response
- ml_service.py: MLService class with load(), predict(), get_shap_for_patient()
- llm_service.py: Groq/Ollama/rule-based fallback

## Session 4 — FastAPI Complete + Next.js Start (Phases 6–7)
### FastAPI routers:
- patients.py: GET /patients, GET /patients/{id}, GET /patients/{id}/shap
- predict.py: POST /predict
- explain.py: POST /explain
- analytics.py: GET /analytics/summary

### main.py: lifespan loading ml_service, CORS, all routers registered
### Dockerfile: python:3.11-slim

### Next.js files:
- lib/types.ts: Patient, AnalyticsSummary interfaces
- lib/api.ts: fetchPatients, fetchPatientById, fetchShapValues, predict, getExplanation, fetchAnalyticsSummary
- components/patients/RiskBadge.tsx: HIGH/MEDIUM/LOW colored badge
- components/patients/RiskGauge.tsx: SVG circular gauge
- components/prediction/ShapChart.tsx: Recharts horizontal bar
- components/prediction/ExplainCard.tsx: AI explanation with button

## Session 5 — Frontend Complete (Phase 7)
### Dashboard charts:
- RiskDistributionChart: Recharts BarChart (red/amber/green)
- AgeRiskChart: Recharts BarChart (blue bars)
- RiskPieChart: Recharts PieChart with legend
- FeatureImportanceChart: Recharts horizontal BarChart (indigo)

### Pages:
- app/page.tsx: Dashboard — stat cards, charts, top patients table
- app/patients/page.tsx: Patient list with SWR, search, risk filter, pagination
- app/patients/[id]/page.tsx: Detail — RiskGauge, stats, flags, ShapChart, ExplainCard
- app/predict/page.tsx: Manual form (8 numeric + 6 toggle fields) + inline result
- app/analytics/page.tsx: Readmission rate hero + charts

### TypeScript fixes: Recharts Tooltip formatter type errors resolved
### app/layout.tsx: Inter font, Navbar, bg-gray-50

## Session 6 — Deployment (Phases 8–9) + Supabase Integration
### Phase 8:
- render.yaml: Docker web service config
- frontend/vercel.json
- backend/startup.sh: checks artifacts before launch

### Phase 9:
- README.md: 5-step setup guide, deployment instructions, API reference, ML features table, resume bullets

### Local run:
- generate_sample_data.py: 2,000 synthetic patients + XGBoost trained locally
- Backend + Frontend running at localhost:8000 / localhost:3000
- AUC ~0.70 (synthetic data, expected)

### GitHub + Deployment:
- gh auth login → Logged in as MeshwaNpatel
- 62 files pushed to GitHub
- Render: Docker deployment, shap==0.52.0 fix (requirements.txt → >= versions, Dockerfile → python:3.13-slim), generate_sample_data.py baked in
- Vercel: vercel deploy --prod --yes, NEXT_PUBLIC_API_URL set
- Live: frontend-kappa-six-17.vercel.app / patient-readmission-predictor.onrender.com

### Supabase setup:
- database.py: PatientRecord model, SessionLocal, init_db(), get_db()
- seed_db.py: imports 2,000 patients into DB on startup
- Connection: postgresql://postgres.vwmnkhsjjczgvychvyjm:%40123@aws-1-us-east-2.pooler.supabase.com:6543/postgres
- requirements.txt: added sqlalchemy, asyncpg, psycopg2-binary

## Session 7 — Add Patient + Medication/Timeline Features
### routers/patients.py (rewritten):
- GET /patients → SQLAlchemy queries with filter/sort/pagination
- POST /patients: UUID patient_id, ml_service.predict(), saves to DB
- DELETE /patients/{id}
- GET /patients/{id}/shap: fetches from DB, computes SHAP

### frontend/app/patients/new/page.tsx: Add Patient form
### frontend/app/patients/page.tsx: + Add Patient button added

### Medication History:
- database.py: PatientMedication model (drug_name, dose, status, reason, started_at, stopped_at, added_by)
- routers/medications.py: GET/POST /medications, PATCH .../stop, DELETE
- frontend: MedicationTracker.tsx (259 lines) — add/stop/delete with inline stop form

### Clinical Trajectory:
- llm_service.py: _rule_based_trajectory(), _build_trajectory_prompt(), get_trajectory_summary()
- routers/timeline.py: POST /patients/{id}/trajectory
- frontend: TrajectoryCard.tsx (86 lines) — AI bullet points with Generate button

### Unified Timeline:
- routers/timeline.py: GET /patients/{id}/timeline — merges risk_change, note, intervention_created/completed, medication_started/stopped
- frontend: UnifiedTimeline.tsx (227 lines) — chronological feed with icons and colors per event type

### Vercel + GitHub: deployed and pushed (aae43a9)
### Bug fix: cutoff=None initialized before date_filter block (fixed 500 on /patients)

## Session 8 — UI Polish + Stitch-based Redesign
### Clean clinical white design:
- Removed all gradient headers from all pages
- Page headers: pb-5 border-b border-gray-200
- Stat cards: border-t-2 per-metric accents
- Cards normalized: rounded-xl border-gray-200
- ExplainCard: blue-600 → indigo-600, spinner, indigo-50 box

### Login page redesign:
- Radial gradient background + blur orbs
- Material Symbols psychology icon
- "Indigo RX" branding
- Icon-prefixed inputs (mail, lock)
- "Access Dashboard →" with arrow + spinner

### Cold-start UX:
- waking state with indigo spinner
- "Backend is starting up" + "30–60 seconds on free tier"
- Bouncing dots + auto-retry every 5s on /health

### Stitch-based redesign (in progress at session end):
- Sidebar.tsx (181 lines): fixed 260px left sidebar, Material Symbols icons, "Indigo RX" brand, "New Prediction" button, mobile top bar + hamburger
- layout.tsx: replaced Navbar with Sidebar, Material Symbols Google Font link, md:ml-[260px] layout offset
- login/page.tsx: fully redesigned to match stitch

### Git commits (key):
- a29aa0e: Remove gradients, clean clinical white
- a235578: Stat card accents, page dividers, consistent cards, login redesign
- 37ee654: Cold-start UX wakeup screen
- 2ab26a9: Fix NameError cutoff=None
- b32e73d: Dashboard rename to Most Recent Patients
- 18adf7b: Patients list sort newest-first
- aae43a9: Medication history, clinical trajectory, unified timeline

---

## Session 9 — Full Stitch UI Redesign + Deploy

### Stitch designs read and applied:
- `stitch_preview/stitch_patient_readmission_risk_predictor/` — 4 HTML designs + DESIGN.md
  - `dashboard_indigo_rx/code.html`
  - `login_indigo_rx/code.html`
  - `patients_indigo_rx/code.html`
  - `patient_detail_indigo_rx/code.html`
  - `clinical_precision_interface/DESIGN.md` — full design token spec (colors, typography, spacing, components)

### Design system applied (from DESIGN.md):
- Primary Indigo: #4F46E5 (indigo-600)
- Risk semantics: Red (HIGH ≥60%), Orange/Amber (MEDIUM 30–59%), Indigo (LOW <30%)
- Cards: `rounded-xl border-gray-200 shadow-sm bg-white`
- Sidebar active: `bg-indigo-50 border-l-4 border-indigo-600`
- TopAppBar: `h-16 sticky top-0 z-30 bg-white border-b border-gray-200 shadow-sm` on every page

### Files updated:

#### `components/patients/RiskBadge.tsx`
- Colors updated to stitch spec: HIGH = red-100/red-900, MEDIUM = orange-100/orange-800, LOW = indigo-100/indigo-700
- Label changed from "HIGH" → "HIGH RISK" format

#### `app/page.tsx` (Dashboard)
- Added sticky **TopAppBar** (h-16) with title, subtitle, search input, notification bell with red dot
- Stat cards now use **Material Symbols icons** with colored icon backgrounds (no SVGs)
- New **bento grid layout**: left col = "Attention Required" / "All Stable" card + model confidence bar; right = charts
- Recent patients table: progress bar risk scores, clinical flag chips (HEART/DIABETES/HTN/COPD), arrow action buttons

#### `app/patients/page.tsx` (Patients List)
- New **TopAppBar**: "Patients" title + total count badge + Import CSV + Add Patient buttons
- Search bar redesigned: icon inside field, inline Clear/Search buttons (no external button)
- Filter row: **colored dot risk tabs** (ALL/HIGH●/MEDIUM●/LOW●) + bordered date segment tabs
- Table columns: Name/ID (with initials avatar), Demographics (age/gender combined), **circular ring risk score**, Status badge, ER Visits, Chronic Conditions (chip tags), Readmitted, Date Added, Actions
- **Numbered pagination** with ellipsis (replaces simple Prev/Next)

#### `app/patients/[id]/page.tsx` (Patient Detail)
- New **TopAppBar**: back button + "Patient Detail #ID" + Download Report + Edit + Delete (icon-only)
- Hero: **12-col grid** — gauge + demographics on left (8 cols), 2×3 mini-stat cards on right (4 cols)
- Risk Trend + SHAP chart **side by side** (2-col)
- AI Explanation + Clinical Trajectory **side by side** (2-col)
- Medications (2-col) + Interventions (1-col) in **3-col grid**
- Notes + Unified Timeline **side by side** (2-col)

### Git commit:
- `056fe9e`: Stitch-based UI redesign: sidebar, dashboard, patients, patient detail (18 files, +3406/-753 lines)

### Vercel production deploy:
- Deployment URL: https://frontend-ewg4j21vk-meshwa-s-projects.vercel.app
- Production alias: https://frontend-kappa-six-17.vercel.app
- Status: READY, no post-deploy runtime errors
- Deployment ID: dpl_6y34SifTAnczPfinxEMD18jZEAPr

---

## Session 10 — Stitch UI Redesign: Predict, Watch, Analytics (2026-06-10)

### Pages redesigned:

#### `app/predict/page.tsx`
- New **TopAppBar**: labs icon + "New Prediction" title + subtitle + "Reset Form" button (clears form and result)
- Form split into two cards: **Patient Data** (person_search icon) and **Clinical Flags** (flag icon)
- Each numeric field now has a **Material Symbols icon** label prefix
- Toggle buttons redesigned: icon inside each toggle, filled icon when active, `rounded-xl` with shadow
- Submit button: spinner + `troubleshoot` icon, full-width with `h-12`
- **Two-column desktop layout** when result is shown: form (left col) + result (right col)
- Result panel: hero card with gauge + score + badge; SHAP card with section header; ExplainCard below

#### `app/watch/page.tsx`
- New **TopAppBar**: `notifications_active` icon + "Patients to Watch" + red escalation count badge + threshold filter tabs
- Subtitle moved below header
- **Stat cards** redesigned to match Dashboard pattern: h-28, Material Symbols icons with colored backgrounds
- Table: added **initials avatar** (red-100/red-700) per patient row
- Replaced bare link with **"View →" action button** (indigo-50, small)
- SVG arrows replaced with `material-symbols-outlined arrow_forward`
- Loading state uses spinner; empty state uses `check_circle` filled icon

#### `app/analytics/page.tsx`
- New **TopAppBar**: analytics icon + "Analytics" title + subtitle + "Refresh" button (re-fetches data)
- **4-col KPI cards** (Total Patients, Readmission Rate, High Risk, Avg Risk Score) — matches Dashboard pattern with h-28 and Material Symbols icons
- New **Risk Distribution Overview** hero: 3-col tier breakdown (High/Medium/Low) with dot indicators + percentage of total
- Chart cards: section headers with Material Symbols icons (pie_chart, bar_chart, stacked_bar_chart)
- Cohort Analysis card: section header with `group_work` icon
- Error state: `cloud_off` icon + Retry button
- Loading state: indigo spinner

### Git commit:
- `6d1cd74`: Stitch UI redesign: Predict, Watch, and Analytics pages (3 files, +537/-333 lines)

---

## Session 10 (continued) — Hide Sidebar on Login Page

### Problem
Sidebar was rendering on the `/login` route, overlapping the login form.

### Fix
- `components/layout/Sidebar.tsx`: added `if (pathname === "/login") return null;` early return (Sidebar is already a client component with `usePathname`)
- `components/layout/AppShell.tsx` (new): client component that conditionally applies `md:ml-[260px] pt-14 md:pt-0 pb-16 md:pb-0` offset — skipped on `/login` so the page is full-width
- `app/layout.tsx`: replaced bare `<div className="md:ml-[260px]...">` with `<AppShell>`

### Git commits:
- `4384a19`: Hide sidebar and layout offset on login page (3 files, +16/-3 lines)

### Vercel deploys:
- `frontend-d8p9ipour` → READY
- `frontend-n88ywknus` → READY, aliased to https://frontend-kappa-six-17.vercel.app

---

## Session 10 (continued) — Login Page Verification

- Verified live at https://frontend-kappa-six-17.vercel.app/login via Playwright screenshot
- Sidebar confirmed gone, login form full-width and centered, gradient background renders correctly across full viewport
- All elements present: logo, email/password inputs, "Access Dashboard →" button, model metrics footer

---

## Session 10 (continued) — Fix Post-Login Black Screen

### Problem
After login, Chrome showed a black "This page couldn't load" screen. Root cause: `router.push("/"); router.refresh()` in `login/page.tsx` fires both navigation calls simultaneously in Next.js 16, causing a navigation collision and renderer crash.

### Fix
- `app/login/page.tsx`: replaced `router.push("/"); router.refresh()` with `window.location.href = "/"` (full hard reload)
- Removed now-unused `useRouter` import
- `window.location.href` ensures fresh auth cookies reach the middleware and clears stale cached JS chunks from old deployments

### Git commit:
- `1a9d6e4`: Fix post-login crash: use window.location.href instead of router.push+refresh

### Live URL:
- https://frontend-kappa-six-17.vercel.app

---

## Session 10 (continued) — Fix Sign-Out Black Screen

### Problem
Same "This page couldn't load" black screen appeared on sign-out. Root cause: `handleLogout` in `Sidebar.tsx` also used `router.push("/login"); router.refresh()` — same Next.js 16 navigation collision as the login fix.

### Fix
- `components/layout/Sidebar.tsx`: replaced `router.push("/login"); router.refresh()` with `window.location.href = "/login"`
- Removed now-unused `useRouter` import and declaration

### Git commit:
- `bcfcc84`: Fix sign-out crash: use window.location.href instead of router.push+refresh

### Summary of all navigation fixes (Session 10)
Both auth transitions now use `window.location.href` for a hard full-page reload:
- Login success: `window.location.href = "/"`
- Sign-out: `window.location.href = "/login"`

This ensures fresh cookies reach the middleware and avoids Next.js 16 router collision.

---

## Session 11 — Dashboard Risk Distribution: Bar Chart → Donut Pie Chart (2026-06-10)

### Change
- `components/dashboard/RiskPieChart.tsx`: redesigned to match stitch design — Recharts donut (innerRadius 52, outerRadius 76), total patient count + "Total" label in center, 2-col legend below with colored squares + percentage per tier
- `app/page.tsx`: replaced `RiskDistributionChart` (bar chart) import and usage with `RiskPieChart`
- Colors updated to stitch spec: red (#dc2626 HIGH), amber (#d97706 MEDIUM), indigo (#4f46e5 LOW)

### Git commits:
- `57df6d1`: Replace bar chart with donut pie chart for Risk Distribution on Dashboard
- `62dab20`: Pie chart legend: percentage in brackets, inline with label (removed ml-auto, added parentheses)

---

## Session 11 (continued) — Pie Chart Legend Fix + Verification

- User confirmed pie chart looks correct on live site
- Legend format updated: percentage in brackets inline with label e.g. "High Risk (15%)" — removed ml-auto pushback

---

## Session 12 — Patient Detail: Add DOB, Insurance, Location, Phone (2026-06-10)

### Changes
New fields added end-to-end: `dob` (VARCHAR), `insurance` (VARCHAR), `location` (VARCHAR), `phone` (VARCHAR) — all nullable.

- `backend/database.py`: 4 new columns on `PatientRecord` + `init_db()` migrations (ALTER TABLE ADD COLUMN IF NOT EXISTS)
- `backend/models/schemas.py`: `AddPatientRequest` accepts the 4 new optional fields
- `backend/routers/patients.py`: `_to_dict()` returns new fields; `add_patient()` saves them (excluded from ML features set)
- `frontend/lib/types.ts`: `Patient` interface updated with `dob`, `insurance`, `location`, `phone` (all nullable)
- `frontend/app/patients/[id]/page.tsx`: Demographics section redesigned to match stitch:
  - Row 1: Name | DOB / Age (formatted "Jun 10, 1952 (71y)" if dob set, else just "71y")
  - Row 2: Gender | Insurance
  - Row 3 (border-t): location_on icon + location · call icon + phone

### Notes
- Existing 8,000+ patients in DB will show "—" for the new fields (nullable)
- New patients added via the Add Patient form can supply these fields
- Backend needs redeploy on Render to run `init_db()` migrations

### Git commit:
- `ed4ed69`: Add DOB, insurance, location, phone to patient demographics

---

## Session 12 (continued) — Add Patient Form: New Fields + Stitch Redesign

### Changes
- `frontend/app/patients/new/page.tsx`: full rewrite with Stitch design system
  - **TopAppBar**: back arrow + person_add icon + "Add New Patient" title
  - **Patient Info card**: Full Name, DOB (date picker with cake icon), Insurance (dropdown with 10 options), Location (text, location_on icon), Phone (tel input, call icon)
  - **Clinical Data card**: same numeric fields with Material Symbols icons (matches Predict page style)
  - **Clinical Flags card**: gender toggle + condition toggles (matches Predict page style)
  - Error state with red banner, submit button with spinner

### Git commit:
- `85165e0`: Add DOB, insurance, location, phone to Add Patient form + Stitch redesign

---

## Session 12 (continued) — Backfill Demographics + Edit Form + PUT Fix

### Changes
- `backend/routers/admin.py`: new `/admin/backfill-demographics` endpoint — generates DOB, insurance (10 options), location (32 US cities), phone for all patients with null dob. **Ran on 2026-06-10: backfilled 8,039 patients.**
- `backend/routers/patients.py`: PUT endpoint now excludes dob/insurance/location/phone from ML features dict and saves them explicitly
- `frontend/app/patients/[id]/edit/page.tsx`: full rewrite with Stitch design system — TopAppBar with current risk badge, Patient Info card (name, DOB, insurance, location, phone), Clinical Data card, Clinical Flags card. Uses `window.location.href` for post-save navigation.

### Git commit:
- `dbbda71`: Add demographics to edit form; backfill endpoint; fix PUT extra fields

---

## Session 12 (continued) — Patient Detail Stat Cards Upgrade

### Changes
- `frontend/app/patients/[id]/page.tsx`: statsGrid upgraded with icons, accent borders, semantic colors, sub-labels
  - Each card: `border-t-2` colored accent + Material Symbols icon badge (filled) + contextual sub-label
  - Annual Visits: indigo, calendar_month, "total recorded"
  - Emergency Visits: red if > 0, "requires attention" / green if 0, "none recorded"
  - Inpatient Visits: amber, hotel, "inpatient stays"
  - Medications: violet, medication, "active Rx"
  - Days Since Last Visit: red if > 90 ("overdue follow-up"), amber if > 30, green if ≤ 30
  - Chronic Conditions: orange if ≥ 3 ("high burden"), indigo otherwise

### Git commit:
- `af52b4b`: Upgrade patient detail stat cards with icons, accent borders, semantic colors

---

## Session 12 (continued) — AI Clinical Explanation Auto-loads on Page Open

### Change
- `components/prediction/ExplainCard.tsx`: added `useEffect` that calls `fetchExplanation()` on mount — explanation loads automatically when patient detail page opens
- Button changed from "Generate / Regenerate" to always "Regenerate" (secondary style: border/gray, not filled indigo)
- Loading state shows inline spinner with "Generating clinical explanation…" text while first fetch is in progress

### Git commit:
- `d276c16`: Auto-load AI clinical explanation on patient detail page open

---

## Session 12 (continued) — Clinical Trajectory Auto-loads on Page Open

### Change
- `components/patients/TrajectoryCard.tsx`: added `useEffect` that calls `fetchTrajectory()` on mount — trajectory loads automatically when patient detail page opens
- Button always shows "Regenerate" with refresh icon (secondary style: border/gray)
- Loading state shows inline spinner with "Generating clinical trajectory…" text
- Removed empty state placeholder (no longer needed since auto-fetch runs immediately)

### Git commit:
- `c2e68ac`: Auto-load Clinical Trajectory on patient detail page open

---

## Session 12 (continued) — Auto-regeneration Behavior Clarified

### How AI summaries update after patient edits
Both AI Clinical Explanation and Clinical Trajectory **auto-regenerate after every edit** — no manual click needed.

**Reason:** The edit form uses `window.location.href = /patients/${id}` on save, which triggers a full page reload. Both cards remount and their `useEffect` fires immediately, fetching fresh summaries with the updated risk score / SHAP values / patient data.

**Only use Regenerate when:** LLM gave a poor phrasing and you want a different output for the same data, or the backend was temporarily unavailable during the initial load.

---

## Session 12 (continued) — Medications in Add Patient Form + Status Badges

### Add Patient Form (`new/page.tsx`)
- New **Medications** card (violet icon) between Clinical Flags and Submit
- Input row: Drug Name, Dose, Reason, Current/Past toggle, Add button
- Added medications shown as chips with status badge (green = Current, gray = Past), removable with × button
- On submit: patient created first, then all medications POSTed to `/patients/{id}/medications` in parallel with `added_by: "Intake Form"`

### MedicationTracker (`MedicationTracker.tsx`)
- **Active** rows: green border/bg, `medication` icon (filled green), **Active** green pill badge, delete icon button, Stop button with `stop_circle` icon
- **Discontinued** rows: gray border/bg, gray medication icon, **Discontinued** gray pill badge, strikethrough drug name
- Both sections now use `rounded-xl` cards with icon-based delete instead of text link

### Git commit:
- `7de5c1f`: Add medications to Add Patient form; status badges in MedicationTracker

---

## Session 12 (continued) — MedicationTracker Table Redesign (Stitch layout)

### Change
- `components/patients/MedicationTracker.tsx`: full rewrite as a professional table matching stitch design
  - **Columns:** Medication | Dosage | Status | Interactions | Actions
  - **Active badge:** indigo pill with dot indicator
  - **Past badge:** gray pill with dot, strikethrough name, "Discontinued" in dosage column
  - **Interactions column:** orange warning icon when polypharmacy (≥5 active meds), green check_circle otherwise, "—" for discontinued
  - **Polypharmacy Alert** badge in header when active meds ≥ 5 (matches stitch)
  - **Add Medication** toggles inline form above table (collapsed by default)
  - Start dates shown in footer row below table
  - Stop form rendered below table when triggered

### Git commit:
- `1f17063`: Redesign MedicationTracker as stitch table layout

---

## Session 12 (continued) — Fix Past Medications Saved as Stopped

### Problem
Medications marked as "Past" in the Add Patient form were saving as `status=active` because `MedicationCreate` schema didn't accept a `status` field.

### Fix
- `backend/routers/medications.py`: added `status: Optional[str] = "active"` to `MedicationCreate`; when `status="stopped"`, sets `stopped_at=now()` at creation

### Git commit:
- `d49e277`: Fix: medications created with status=stopped saved correctly

---

## Session 12 (continued) — Hotfix: Past Medication for PT-6E4A8A17

### Problem
Patient PT-6E4A8A17 was added before Render finished redeploying the `status` fix, so the "Past" medication was saved as `status=active`.

### Fix
- Manually patched medication ID 9 via `PATCH /patients/PT-6E4A8A17/medications/9/stop` → now `status=stopped`
- Confirmed new Render backend is live: `status: "stopped"` accepted on POST /medications
- All future patients added with Past medications will save correctly as Discontinued

---

## Session 12 (continued) — Phone Number Formatting

### Change
- `app/patients/[id]/page.tsx`: `formatPhone()` normalises any stored value → `(XXX) XXX-XXXX` for display
- `app/patients/new/page.tsx`: `formatPhoneInput()` auto-formats digits as user types
- `app/patients/[id]/edit/page.tsx`: same `formatPhoneInput()` on the phone field

### Git commit:
- `bd3f789`: Format phone numbers as (XXX) XXX-XXXX across display and inputs

---

## Session 12 (continued) — Intervention Tracker: Latest 2 + View All Modal

### Change
- `components/patients/InterventionTracker.tsx`: compact card shows latest 2 interventions (open first, then done to fill)
- **"View all (N)"** link in header opens full modal
- **"+ N more interventions — View all"** dashed button at bottom of preview when there are more than 2
- Modal: backdrop + centered panel with Open/Completed sections, full toggle+delete, dismiss on backdrop click or ✕
- Add form stays in the main card (presets + custom input + Log button)

### Git commit:
- `6693f69`: Intervention tracker: show latest 2 + View All modal

---

## Session 12 (continued) — Activity Timeline: Latest 2 + View All Modal

### Change
- `components/patients/UnifiedTimeline.tsx`: extracted `TimelineList` sub-component (reused by both card and modal)
- Card shows latest 2 events + "View all (N)" header link + "+ N more" dashed button
- Modal: same backdrop/panel pattern as Interventions — full scrollable timeline, all events, dismiss on backdrop or ✕

### Git commit:
- `8174f6b`: Activity Timeline: show latest 2 + View All modal

---

## Session 12 (continued) — SHAP Chart → Ranked Text List

### Change
- `components/prediction/ShapChart.tsx`: replaced Recharts horizontal bar chart with a clean ranked list
  - Row: rank number · feature name · inline proportional bar · signed value
  - Red bar/value = risk-increasing (positive SHAP), green = risk-reducing (negative SHAP)
  - Top 8 features sorted by absolute SHAP impact
  - Bar width proportional to max absolute value in the set
  - Legend: "Red increases risk · Green decreases risk"
  - Applies to both Patient Detail and Predict pages (shared component)

### Git commit:
- `dcfffb2`: Replace SHAP bar chart with ranked text list

---

## Session 12 (continued) — Remove Search Bar from Dashboard

- `app/page.tsx`: removed search input from TopAppBar (only notification bell remains)
- Commit: `d570e86`

---

## Session 13 — Admitting Note + Auto Intake Note on Patient Creation (2026-06-11)

### Changes
- `frontend/app/patients/new/page.tsx`:
  - New **Admitting Note** card (blue clinical_notes icon) — optional textarea for physician's intake observation, signed as "Admitting Physician"
  - On patient creation: **auto intake note** always posted as "System (Intake)" summarising: risk level + score, age, gender, conditions, emergency visits, medications count
  - Both notes + all medications posted in parallel after patient is created

### Auto intake note format:
`Patient intake registered. Age: 65, Gender: Female. Risk level: HIGH (72.3%). Conditions: Diabetes, Heart Disease. Emergency visits: 2, Medications: 5.`

### Git commit:
- `2bfbde0`: Add admitting note to Add Patient form + auto intake note on creation

---

## Session 13 (continued) — Fix Patient Detail Layout Empty Space

- `app/patients/[id]/page.tsx`: added `items-start` to all 4 grid sections (Risk Trend+SHAP, AI Insights, Medications+Interventions, Notes+Timeline)
- `items-start` prevents grid rows from stretching cards to fill the taller sibling's height — each card is now only as tall as its content
- Commit: `34e9093`

---

## Session 13 (continued) — Backfill Notes for Existing Patients (PENDING)

### Change
- `backend/routers/admin.py`: added `/admin/backfill-notes` endpoint — generates auto intake notes for all patients with no existing notes, same format as new-patient intake note
- `PatientNote` imported into admin.py
- Render deploy in progress as of 2026-06-11 — run `POST /admin/backfill-notes` once live to populate 8,000+ patients

### Git commit:
- `a275455`: Add /admin/backfill-notes endpoint for existing patients

### Backfill run: 2026-06-11 15:35 UTC
- `POST /admin/backfill-notes` executed successfully
- All 8,039 existing patients now have a `System (Intake)` note
- Second call returned 0 (all already backfilled — confirmed correct)

---

## Session 13 (continued) — Patient Detail Stat Cards: Stitch Redesign

### Changes
- `app/patients/[id]/page.tsx`:
  - **Stat grid**: 6 complex cards → 4 clean stitch-style cards (Annual Visits, Medications, Admissions, Risk Tier)
  - Each card: label + large number + sub-text. No colored top borders or icon badges.
  - Risk Tier derived from risk_level: HIGH = "Tier 1 / Critical Care Path", MEDIUM = "Tier 2 / Proactive Follow-up", LOW = "Tier 3 / Routine Monitoring"
  - Removed `MedicationRiskPanel` component (redundant, caused empty space)
  - Notes + Timeline wrapped in `max-h-[480px] overflow-y-auto` containers — scrollable, no infinite growth

### Git commit:
- `77462c6`: Patient detail: stitch-style stat cards, remove MedicationRiskPanel, scroll notes/timeline

---

## Session 13 (continued) — Fix Uneven Cards on Patient Detail

- Notes + Timeline: changed `max-h-[480px]` → `h-[480px]` — both cards now fixed equal height, content scrolls inside
- Medications + Interventions: changed `items-start` → `items-stretch` — both cards stretch to same height
- Commit: `b6460ff`

---

## Session 13 (continued) — Patients List: Even Row Heights

- `app/patients/page.tsx`: Chronic Conditions column capped at 2 chips + "+N" badge (indigo pill) for overflow — prevents rows from varying in height due to wrapped chips
- Commit: `a592116`

---

## Session 13 (continued) — Risk Score Trend Chart Size Fixes

### Changes
- `components/patients/RiskTrendChart.tsx`: chart container changed `h-56` → `h-[350px]` to match SHAP card's natural height (8 items)
- `app/patients/[id]/page.tsx`: Analysis row uses `items-stretch` so both cards match height; Risk Trend card uses `h-full flex flex-col`
- Note: Recharts `ResponsiveContainer height="100%"` requires explicit pixel height on parent — flex-1 collapses it, so fixed height approach used

### Commits:
- `5b4cfe2`: Risk Score Trend card matches SHAP card height (items-stretch)
- `788878f`: Fix: restore Risk Score Trend chart visibility (revert flex-1)
- `5030de0`: Increase chart height to h-[350px] to match SHAP card size

---

## Session 13 (continued) — Match AI Explanation + Clinical Trajectory Card Heights

- AI Insights row: `items-start` → `items-stretch`
- `ExplainCard.tsx` + `TrajectoryCard.tsx`: added `h-full` to root div
- Commit: `13f9ed7`

---

## Session 13 (continued) — Intervention Tracker: Show 1 Preview Item

- `InterventionTracker.tsx`: preview reduced from 2 → 1 item; overflow button shows "+ N more interventions — View all"
- Commit: `2c71bee`

---

## Session 13 (continued) — Intervention Card Matches Medication Card Height

- `InterventionTracker.tsx` + `MedicationTracker.tsx`: added `h-full` to root divs
- `app/patients/[id]/page.tsx`: wrapper divs for both get `h-full`; grid already uses `items-stretch`
- Commit: `78b1dba`

---

## Session 13 (continued) — Activity Timeline Matches Clinical Notes Card Height

- `UnifiedTimeline.tsx` + `NotesTimeline.tsx`: added `h-full` to root divs
- Both wrapped in `h-[480px] overflow-y-auto` containers in the page, so they always match exactly
- Commit: `1b306e1`

---

## Session 13 (continued) — Clinical Notes: 2 Preview + View All Modal

- `NotesTimeline.tsx`: full rewrite matching Interventions/Timeline pattern
  - Header: note count badge + "View all (N)" link
  - Add note form: rows reduced to 2, rounded-xl styling
  - Shows latest 2 notes; "+ N more notes — View all" dashed button for overflow
  - Modal: backdrop + panel with all notes, delete works in modal too
  - `NoteItem` extracted as sub-component (reused in card and modal)
- Commit: `27ef646`

---

## Session 13 (continued) — Clinical Notes: 1 Preview Note

- `NotesTimeline.tsx`: preview reduced from 2 → 1 note; overflow shows "+ N more notes — View all"
- Commit: `a2bd317`

---

## Session 13 (continued) — Clinical Notes + Timeline: items-stretch for Equal Height

- `app/patients/[id]/page.tsx`: removed fixed `h-[480px]` wrappers; grid now uses `items-stretch` so both cards match each other's natural height
- Commit: `6abace7`

---

## Session 13 Summary — Dashboard + Patient Tabs Confirmed Working ✓

User confirmed: "Dashboard and patient tabs look perfect."

### Final patient detail card layout (all grids use items-stretch + h-full):
| Row | Left card | Right card |
|-----|-----------|------------|
| Hero | Gauge + Demographics (8 cols) | 4 stat cards (4 cols) |
| Analysis | Risk Score Trend (h-[350px] chart) | SHAP Ranked List |
| AI Insights | AI Clinical Explanation | Clinical Trajectory |
| Clinical | Medication & Risk Profile (col-span-2) | Interventions |
| Notes | Clinical Notes | Activity Timeline |

### Preview limits (all use View All modal):
- Interventions: 1 item
- Activity Timeline: 2 events
- Clinical Notes: 1 note
- All modals: backdrop + scrollable panel + dismiss on click/✕

---

## Session 13 (continued) — Predict Page: Default Form Values All 0

- `app/predict/page.tsx`: `DEFAULT_FORM` all numeric fields set to 0 (was 65, 5, 1, 24, 30, 2, 3)
- Reset Form button now clears everything to 0
- Predict page kept in sidebar but noted as low priority for clinical use (useful for demos/what-if analysis)
- Commit: `65fda1d`

---

## Session 14 — Fix Watch Tab: /admin/backfill-history (2026-06-11)

### Problem
Watch tab showed "No patients to watch" for all 8,039 seeded patients. Root cause: `seed_db.py` only fills the `patients` table. The escalations SQL (`GET /analytics/escalations`) requires ≥2 rows in `patient_risk_history` per patient. Seeded patients had 0 history rows → no escalations.

### Fix
- `backend/routers/admin.py`: added `POST /admin/backfill-history` endpoint
  - Patients with 0 entries → 3–5 ascending history points spread over 60–120 days (base score 40–68% of current, interpolated up to current)
  - Patients with 1 entry → 2 older entries inserted before the existing one
  - Patients with 2+ entries → skipped
  - Added `timedelta` to datetime import; added `PatientRiskHistory` to database import

### Git commit:
- `eb812b7`: Add /admin/backfill-history endpoint to populate Watch tab (initial 2-point version)
- `13f4824`: Updated to 3–5 ascending points for richer Risk Trend chart

### Status: COMPLETE ✓
- Render manually deployed (2026-06-11) — triggered from dashboard after auto-deploy webhook wasn't firing
- `POST /admin/backfill-history` returned `entries_added: 0` — all patients already had 2+ history entries from prior deploys
- Verified: `GET /analytics/escalations` returns 500 escalating patients (API cap), Watch tab fully populated
- Sample: Jeffrey Collins MEDIUM→HIGH +44.8%, Sarah Evans MEDIUM→HIGH +44.6%

---

## Session 15 — Polish Pass + Rebrand (2026-06-11)

### Bug fixes
- **`Sidebar.tsx`**: Fixed React Rules of Hooks violation — `if (pathname === "/login") return null` was before `useEffect`, skipping the hook conditionally. Moved early return to after all hooks. Commit `13f4824`

### Cold-start UX (all pages now handled)
- **`WakingScreen.tsx`** (new component): shared backend cold-start spinner + bouncing dots + "Retrying every 5s" — reused across 3 pages
- **`patients/page.tsx`**: SWR `onError` → sets `waking=true` → health retry every 5s → `mutate()` when backend comes back
- **`watch/page.tsx`**: same pattern
- **`analytics/page.tsx`**: same pattern
- Previously only Dashboard had cold-start handling. Commit `13f4824`

### Predict page
- **`predict/page.tsx`**: Added **"Load Sample"** button (indigo, `person_search` icon) in TopAppBar — pre-fills all 14 fields with a realistic HIGH-risk patient profile (age 68, 3 ER visits, diabetes + hypertension + heart disease, 7 meds). Commit `13f4824`

### Rebrand: Indigo RX → ReadmitIQ
- `app/layout.tsx`: browser tab title → `ReadmitIQ | Clinical Intelligence`
- `components/layout/Sidebar.tsx`: sidebar logo + mobile top bar → `ReadmitIQ`
- `app/login/page.tsx`: login heading → `ReadmitIQ`
- Commit `88a3d04`

### Login page cleanup
- Removed Demo Access card (email/password pre-fill)
- Removed Model Validation Metrics footer (AUC, patient count, XGBoost+SHAP)
- Login page now shows only the clean email/password form
- Commit `f9d3641`

### Vercel production deploys
| Commit | Deploy ID | Notes |
|--------|-----------|-------|
| `88a3d04` | `dpl_2jR3C5xLbiCKpsaWPVq8rcMTSi9Y` | ReadmitIQ rebrand live |
| `f9d3641` | `dpl_3aE3db9axeTAZx4V2gNb4cW2xQ5p` | Login cleanup live |

**Live URL:** https://frontend-kappa-six-17.vercel.app

---

## Design System (updated — Session 15)
- Brand name: **ReadmitIQ** (was: Indigo RX)
- Subtitle: **Clinical Intelligence** (unchanged)
- All other design tokens unchanged (indigo-600, Material Symbols, Stitch layout)

---

## Remaining Work (as of Session 15)
- README screenshots
- Note: Render auto-deploy webhook not firing from GitHub pushes — must use Manual Deploy in Render dashboard for future backend changes
