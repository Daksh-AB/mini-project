# Human-Aware Task Allocation

A Streamlit workspace for assigning tasks using employee skills, availability,
workload, experience, and historical performance. It also includes disturbance
reporting, dynamic task reallocation, analytics, and completion-time prediction.

## Requirements

- Python 3.12 or newer
- Windows PowerShell, macOS, or Linux

## Setup

Create and activate a virtual environment:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

Install the pinned dependencies:

```powershell
python -m pip install -r requirements.txt
```

## Configure authentication

The first manager account is created automatically when the app starts. You
can set its username and initial password before the first launch:

```powershell
$env:TASK_APP_USERNAME = "manager"
$env:TASK_APP_PASSWORD = "choose-a-strong-initial-password"
```

If these variables are not set, the development defaults are used. The first
login is required to choose a new password. Passwords are stored as PBKDF2
hashes, not plaintext values.

## Run the app

```powershell
streamlit run app.py
```

The first backend API slice can be run separately with:

```powershell
uvicorn api.main:app --reload
```

API documentation is available at `http://127.0.0.1:8000/docs`. Streamlit
remains the primary UI while the web client migration is in progress.

After starting the API, run a deployment-style smoke check from the project
root:

```powershell
python scripts/smoke_test_api.py
```

For a deployed API, pass its base URL:

```powershell
python scripts/smoke_test_api.py --base-url https://api.example.com
```

To test the Vercel same-origin proxy as well:

```powershell
python scripts/smoke_test_api.py --base-url https://api.example.com --frontend-url https://your-app.vercel.app
```

The smoke test retries by default to allow a free hosting instance time to
wake from sleep. Use `--attempts 1 --delay 0` for a single immediate check.

The TypeScript frontend is in `frontend/`. After installing Node.js, run it
from a new terminal with:

```powershell
cd frontend
npm install
npm run dev
```

It expects the API at `http://127.0.0.1:8000` by default. Copy
`frontend/.env.example` to `frontend/.env.local` to point it at another API.
In production, the Next.js frontend proxies `/backend/*` to the deployed API,
so browser requests stay same-origin and do not depend on CORS configuration.

The sidebar shows a runtime status check for the SQLite database and trained
model artifact. A missing model is expected until the training command has been
run; the rest of the workspace remains usable.

The app creates or upgrades `task_allocation.db` on startup. Keep this file
private and back it up before making schema changes.

## Use PostgreSQL in deployment

Set `DATABASE_URL` to a PostgreSQL connection string (for example, a Neon
pooled URL) in the deployment platform's secrets. When `DATABASE_URL` is set,
the app uses PostgreSQL; otherwise it keeps using local SQLite. To copy an
existing local database into the PostgreSQL database, set `DATABASE_URL` in
PowerShell and run:

```powershell
python scripts/migrate_sqlite_to_postgres.py
```

The migration validates that the SQLite source exists, clears PostgreSQL child
tables before parent tables, and verifies row counts after the import. To use a
specific SQLite file, pass its path as the first argument.

Never commit the connection string or place it in `.env` files tracked by Git.

## Train the completion-time model

Generate the included synthetic training data when needed:

```powershell
python data/generate_dataset.py
```

Train and save the model:

```powershell
python models/train_model.py
```

The training pipeline combines every `data/training_data*.csv` file (excluding
backups). Run `python data/generate_extended_dataset.py` before training to add
15,000 mixed operational scenarios. Training engineers workload pressure,
capacity strain, skill gaps and non-linear experience/performance features,
compares five regressors with cross-validation, and saves a weighted ensemble
of the strongest three models. The generated data is synthetic augmentation for
demonstration; evaluate on real completed-task history before making accuracy
or productivity claims.

The model is saved to `models/completion_time_model.pkl` and its evaluation is
written to `models/model_evaluation.json`.

The included dataset is synthetic and is useful for demonstrating the flow. Its
metrics should not be treated as evidence of real-world prediction accuracy.

### Public project-risk model

The repository also includes a separate project-level risk classifier trained
from the public Kaggle dataset `ka66ledata/project-management-risk-raw` (4,000
records). It predicts `Low`, `Medium`, `High`, or `Critical` project risk from
timeline, complexity, dependencies, resourcing, delivery history, and team
context. It is intentionally separate from the employee/task completion-time
model and must not be interpreted as an employee rating. Retrain it with:

```powershell
.venv\Scripts\python.exe models/train_risk_model.py
```

The API exposes `POST /api/v1/model/risk/predict` and
`GET /api/v1/model/risk/evaluation` for this signal.

To evaluate predictions on observed work, edit a task after it is completed and
enter its `Actual Hours`. The Analytics page then compares model MAE with the
original estimate MAE using only tasks that have both a recorded prediction and
an actual duration.

The Reports page provides Weekly, Monthly, and Quarterly views. Event counts
use stored assignment, reallocation, disturbance, and prediction timestamps.
Current task completion and employee utilization are labeled snapshots because
older records do not include historical state timestamps. Each report section
can be downloaded as CSV.

## Run tests

```powershell
python -m unittest discover -s tests -v
```

## Back up the database

Create a consistent SQLite backup while the app is running:

```powershell
python scripts/backup_database.py
```

Backups are written to `backups/`. To choose a path explicitly:

```powershell
python scripts/backup_database.py backups\before-migration.db
```

## Deploy on Render with persistent storage

The repository includes `render.yaml` for a free Render deployment. Create the
service from the repository, set `TASK_APP_USERNAME` and `TASK_APP_PASSWORD` as
secret environment variables, and deploy. The free instance may sleep and its
local SQLite data is ephemeral, so use PostgreSQL before treating it as a
durable production system.

### Deploy the FastAPI service separately

The optional `render-api.yaml` blueprint deploys the new API as a separate
free web service. In Render, choose **New > Blueprint**, select this repository,
and set the blueprint file to `render-api.yaml`. Configure `WEB_ORIGIN` to the
URL of the frontend that will call the API. Set the initial manager credentials
as secret environment variables. The API currently uses the same SQLite
fallback as local development; move it to PostgreSQL before treating a
multi-instance deployment as production-ready.

### Email notifications

The API sends assignment, reallocation, disturbance, and test notifications
from the configured SMTP account. For Gmail, use a Google App Password rather
than the normal account password. Configure these Render environment variables:

```text
SMTP_USER=sender@gmail.com
SMTP_PASSWORD=16-character-Google-App-Password
MANAGER_EMAIL=manager-recipient@example.com
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
```

`MANAGER_EMAIL` receives system/manager alerts. If omitted, `SMTP_USER` is used.
After saving the variables, redeploy the API and call the manager-only
`POST /api/v1/notifications/test` endpoint; its response includes the SMTP
error when delivery fails.

## Main project areas

| Path | Purpose |
| --- | --- |
| `app.py` | Streamlit UI and page routing |
| `database.py` | SQLite connection and core schema |
| `modules/` | Employees, tasks, allocation, disturbances, reallocation, auth |
| `data/` | Synthetic dataset generation and training data |
| `models/` | Model training, saved model, and evaluation report |
| `tests/` | Automated tests |

## Current limitations

- The model is trained on synthetic data until real completed-task history is
  available.
- SQLite is intended for a small deployment or local prototype.
- Allocation quality should be evaluated against a real baseline before making
  productivity or fairness claims.

## Launch checklist

- GitHub Actions runs Python tests, frontend type-checking, and a production
  Next.js build on every push to `main`.
- The deployed frontend is available at
  `https://mini-project-six-orcin.vercel.app`.
- The deployed API is available at
  `https://human-aware-task-allocation-api.onrender.com`.
- Verify both deployments with:

  ```powershell
  python scripts/smoke_test_api.py `
    --base-url https://human-aware-task-allocation-api.onrender.com `
    --frontend-url https://mini-project-six-orcin.vercel.app
  ```

- Keep `TASK_APP_API_SECRET`, `TASK_APP_USERNAME`, `TASK_APP_PASSWORD`, and
  `WEB_ORIGIN` configured as deployment secrets. Never commit their values.
- PostgreSQL is the remaining production cutover. SQLite remains the local and
  fallback mode until the migration is deliberately run and verified.
