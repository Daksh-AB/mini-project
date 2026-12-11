# Human-Aware Task Allocation

## Technical stack, architecture, API guide, and presentation notes

This document explains how the project is built, how its parts communicate, how to call the API, and how to present the system clearly.

---

## 1. Project in one sentence

Human-Aware Task Allocation is a workforce operations platform that uses employee skills, availability, capacity, workload, experience, and historical performance to recommend, allocate, reallocate, and monitor work.

The system also provides reports, analytics, notifications, completion-time prediction, and project-risk prediction.

---

## 2. Overall architecture

### Production architecture

```text
User browser
    |
    v
Vercel: Next.js + React + TypeScript frontend
    |
    |  /backend/* rewrite
    v
Render: FastAPI REST API
    |
    +----------------------+
    |                      |
    v                      v
Neon PostgreSQL      Python business logic
                           |
                           +--> allocation engine
                           +--> ML models
                           +--> reports and analytics
                           +--> SMTP notifications
```

### Local architecture

```text
Next.js: http://localhost:3000
    |
    v
FastAPI: http://127.0.0.1:8000
    |
    v
SQLite: task_allocation.db
```

The original Streamlit application is still available through `app.py`. It is the original reference UI and can use the same Python modules and database, while the modern production path is Next.js plus FastAPI.

---

## 3. Technology stack

| Layer | Technology | What it does in this project |
|---|---|---|
| Original UI | Streamlit | Original dashboard and fallback/reference interface |
| Modern UI | Next.js 16 | Frontend routing, production build, and Vercel deployment |
| UI runtime | React 19 | Interactive pages and components |
| Frontend language | TypeScript | Type-safe API calls and components |
| Styling | Tailwind CSS 4 | Dark theme, responsive layouts, cards, forms, sidebar |
| Charts | Recharts | Dashboard and analytics visualizations |
| API | FastAPI | REST endpoints, validation, OpenAPI documentation |
| API server | Uvicorn | Runs the FastAPI application |
| Validation | Pydantic | Validates JSON request bodies |
| Backend language | Python | API, business rules, data processing, and ML |
| Database | PostgreSQL | Durable production storage through Neon |
| Local database | SQLite | Local development and fallback storage |
| Database drivers | Psycopg and Psycopg Pool | PostgreSQL communication and connection reuse |
| Authentication | JWT | Bearer-token API authentication |
| Password hashing | PBKDF2-HMAC-SHA256 | Passwords are not stored as plaintext |
| Data processing | Pandas and NumPy | Dataset preparation and feature engineering |
| ML | Scikit-learn | Regression and classification models |
| Model files | Joblib | Saves and loads trained models |
| Email | SMTP | Employee and manager notifications |
| Frontend hosting | Vercel | Hosts the Next.js application |
| Backend hosting | Render | Hosts the FastAPI service |
| Database hosting | Neon | Hosts PostgreSQL |
| Source control | Git/GitHub | Version history and deployment triggers |

Go and Rust are not currently implemented. They are optional future technologies, not part of the working production path.

---

## 4. Repository map

```text
app.py                         Original Streamlit application
database.py                    Database selection, schema, and migrations
api/main.py                    FastAPI application entrypoint
api/schemas.py                 Pydantic request models
api/security.py                JWT and role authorization
api/config.py                  Environment configuration
api/routers/                   HTTP endpoint definitions
modules/                       Business logic independent of the UI
models/                        ML training scripts, models, and metrics
data/                          Training datasets and generators
frontend/src/app/              Next.js pages
frontend/src/components/       Shared frontend components
frontend/src/lib/api.ts        Frontend API client and cache
tests/                         Python automated tests
render-api.yaml                Render API deployment configuration
frontend/next.config.ts        Next.js API rewrite configuration
requirements.txt               Python dependencies
frontend/package.json          JavaScript dependencies and scripts
```

---

## 5. How a page loads data

For example, the Employees page follows this sequence:

```text
1. Browser opens /employees.
2. AppShell reads the saved JWT session.
3. The page calls apiFetch("/api/v1/employees", token).
4. apiFetch adds Authorization: Bearer <token>.
5. Next.js sends /backend/api/v1/employees to Render.
6. FastAPI matches the employees router.
7. require_user validates the JWT.
8. modules.employees queries PostgreSQL or SQLite.
9. Database rows are converted to JSON.
10. JSON returns to the browser.
11. React stores the result in state and renders the table.
```

The frontend API client also caches GET requests briefly and de-duplicates simultaneous requests. That means two components requesting the same resource at the same time can share one network request.

---

## 6. How login works

```text
Login form
   |
   v
POST /api/v1/auth/login
   |
   v
Find user in users table
   |
   v
Verify PBKDF2 password hash
   |
   v
Create JWT containing username, role, and expiry
   |
   v
Frontend stores the session in sessionStorage
   |
   v
Every later request includes a Bearer token
```

The API checks the token through `require_user`.

Manager-only routes additionally use `require_manager`.

Example login request:

```powershell
$body = @{ username = "manager"; password = "YourPassword" } | ConvertTo-Json

$login = Invoke-RestMethod `
  -Method Post `
  -Uri "http://127.0.0.1:8000/api/v1/auth/login" `
  -ContentType "application/json" `
  -Body $body

$token = $login.access_token
```

---

## 7. How to call the API

The API prefix is:

```text
/api/v1
```

For local development:

```text
http://127.0.0.1:8000/api/v1
```

For production:

```text
https://human-aware-task-allocation-api.onrender.com/api/v1
```

Authenticated requests need:

```http
Authorization: Bearer <access_token>
Content-Type: application/json
```

### JavaScript example

```ts
const response = await fetch("/backend/api/v1/employees", {
  headers: {
    Authorization: `Bearer ${token}`,
  },
});

const employees = await response.json();
```

The frontend normally uses the shared helper instead:

```ts
const employees = await apiFetch<RecordItem[]>(
  "/api/v1/employees",
  session.access_token,
);
```

### PowerShell example

```powershell
$headers = @{ Authorization = "Bearer $token" }

Invoke-RestMethod `
  -Method Get `
  -Uri "http://127.0.0.1:8000/api/v1/employees" `
  -Headers $headers
```

### cURL example

```bash
curl http://127.0.0.1:8000/api/v1/employees \
  -H "Authorization: Bearer YOUR_TOKEN"
```

---

## 8. Main API endpoints

### Authentication

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/v1/auth/login` | Authenticate a user and return JWT |
| POST | `/api/v1/auth/signup` | Create a viewer account |

### Employees

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/employees` | List employees with team information |
| POST | `/api/v1/employees` | Create an employee; manager only |
| PUT | `/api/v1/employees/{id}/details` | Edit employee details; manager only |
| PATCH | `/api/v1/employees/{id}/image` | Upload/change profile photo; manager only |
| DELETE | `/api/v1/employees/{id}` | Delete an employee; manager only |

Example employee creation:

```json
{
  "name": "Daksh A B",
  "registration_number": "1MV24IS038",
  "email": "daksh@example.com",
  "skills": "python, sql, react",
  "availability": "Available",
  "max_capacity": 40
}
```

### Teams

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/teams` | List teams and workload analytics |
| GET | `/api/v1/teams/{id}` | View members and assigned tasks |
| POST | `/api/v1/teams` | Create a team |
| PUT | `/api/v1/teams/{id}` | Edit a team |
| DELETE | `/api/v1/teams/{id}` | Delete a team |
| POST | `/api/v1/teams/{id}/members` | Add an employee to a team |
| DELETE | `/api/v1/teams/{id}/members/{employee_id}` | Remove a member |
| PATCH | `/api/v1/teams/{id}/image` | Change team image |

### Tasks

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/tasks` | List tasks |
| POST | `/api/v1/tasks` | Create a task |
| PUT | `/api/v1/tasks/{id}/details` | Edit a task |
| PATCH | `/api/v1/tasks/{id}/status` | Change task status |
| DELETE | `/api/v1/tasks/{id}` | Delete a task |

### Allocation

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/allocation/recommendations/{task_id}` | Rank eligible employees |
| POST | `/api/v1/allocation/assign` | Assign a task to an employee |
| POST | `/api/v1/allocation/auto-schedule` | Automatically allocate pending tasks |

Assignment body:

```json
{
  "task_id": 12,
  "employee_id": 7
}
```

### Reallocation and disturbances

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/reallocation/affected` | Find assignments needing attention |
| GET | `/api/v1/reallocation/recommendations/{task_id}/{old_employee_id}` | Suggest replacements |
| POST | `/api/v1/reallocation/approve` | Approve a transfer |
| GET | `/api/v1/disturbances` | List disturbances |
| POST | `/api/v1/disturbances` | Report a disturbance |
| PUT | `/api/v1/disturbances/{id}` | Resolve or edit a disturbance |
| DELETE | `/api/v1/disturbances/{id}` | Delete a disturbance |

### Reports, analytics, and ML

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/reports/Weekly` | Weekly report |
| GET | `/api/v1/reports/Monthly` | Monthly report |
| GET | `/api/v1/reports/Quarterly` | Quarterly report |
| GET | `/api/v1/reports/{period}/csv` | Download report CSV |
| POST | `/api/v1/predictions` | Predict task completion time |
| GET | `/api/v1/predictions/history` | View saved predictions |
| GET | `/api/v1/model/evaluation` | Completion model metrics |
| POST | `/api/v1/model/risk/predict` | Predict project risk |
| GET | `/api/v1/model/risk/evaluation` | Kaggle risk model metrics |

### System and administration

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/health` | Check API, database, and model readiness |
| GET | `/api/v1/db-check` | Test database connectivity |
| GET | `/api/v1/users` | List users; manager only |
| POST | `/api/v1/users` | Create a user; manager only |
| DELETE | `/api/v1/users/{username}` | Delete a user; manager only |
| GET | `/api/v1/audit` | View audit events |
| POST | `/api/v1/notifications/test` | Test email configuration |

---

## 9. Database and persistence

The database layer is in `database.py`.

When `DATABASE_URL` is set:

```text
FastAPI -> Psycopg Pool -> PostgreSQL/Neon
```

When it is not set:

```text
FastAPI -> SQLite connection -> task_allocation.db
```

Important tables:

| Table | Meaning |
|---|---|
| `users` | Accounts and roles |
| `employees` | Employee identity, skills, capacity and team |
| `teams` | Team metadata |
| `tasks` | Work items |
| `assignments` | Many-to-many task/employee relationship |
| `reallocation_history` | Historical task transfers |
| `disturbances` | Operational problems |
| `prediction_history` | Prediction audit records |
| `skill_levels` | Optional per-skill levels |
| `audit_log` | Administrative activity |
| `task_dependencies` | Task dependency graph |
| `schema_meta` | Schema version |

The application performs additive startup migrations. For example, when the employee registration number feature was added, the application added the column and generated fallback values such as `REG-12` for existing employees.

PostgreSQL is the correct production system of record. SQLite is best treated as local/demo storage.

---

## 10. Allocation algorithm

The allocation engine is in `modules/allocation.py`.

### Hard filters

An employee is rejected if:

1. They are not available.
2. Their remaining capacity is lower than the task estimate.
3. They do not contain all required skills.

### Ranking score

Eligible employees are ranked using:

```text
Skill match             40%
Capacity/workload       30%
Experience              15%
Historical performance  15%
```

### Safe assignment

Assignment uses a transaction:

```text
BEGIN TRANSACTION
    read task
    read employee workload
    check capacity
    insert assignment
    update task status
    update employee workload
COMMIT
```

If an error occurs, the transaction rolls back. This prevents two simultaneous managers from over-allocating the same employee.

---

## 11. Machine-learning architecture

There are two independent models.

### Completion-time model

Purpose: estimate how many hours a task may take.

Inputs include:

- Estimated hours.
- Priority.
- Workload ratio.
- Required skill count.
- Task complexity.
- Experience.
- Skill match ratio.
- Historical performance.

Training file:

```text
models/train_model.py
```

Saved model:

```text
models/completion_time_model.pkl
```

Metrics:

- MAE: average absolute error in hours.
- RMSE: penalizes larger errors.
- R²: variance explained by the model.

### Project-risk model

Purpose: classify project risk as Low, Medium, High, or Critical.

Training file:

```text
models/train_risk_model.py
```

Dataset:

```text
data/kaggle_project_risk.csv
```

Saved model:

```text
models/project_risk_model.pkl
```

The model is intentionally separate from employee performance scoring. Its current validated accuracy is approximately 56%, so it should be described as an experimental project-risk signal rather than a guaranteed decision-maker.

Never put the target column into the features just to achieve a higher score. That would be target leakage and would make the reported accuracy invalid.

---

## 12. Notifications

FastAPI uses background tasks for email notifications so the main request can finish without waiting for the SMTP server.

Notifications can be sent for:

- New task assignment.
- Task reallocation.
- Disturbances.
- Manager test messages.

Required variables:

```text
SMTP_USER
SMTP_PASSWORD
MANAGER_EMAIL
SMTP_HOST
SMTP_PORT
```

For Gmail, use a Google App Password instead of the normal account password.

---

## 13. Deployment process

### Local backend

```powershell
.\.venv\Scripts\Activate.ps1
uvicorn api.main:app --reload
```

### Local frontend

```powershell
cd frontend
npm install
npm run dev
```

### API documentation

With the backend running, open:

```text
http://127.0.0.1:8000/docs
```

### Production deployment

1. Commit changes with Git.
2. Push to GitHub.
3. Vercel builds and deploys the frontend.
4. Render installs Python dependencies and starts FastAPI.
5. Render health-checks `/api/v1/health`.
6. The API connects to Neon using `DATABASE_URL`.

The free Render plan may sleep when inactive, which causes a slow first request after inactivity. This is a hosting cold-start limitation.

---

## 14. How to demonstrate the project

Use this order in a presentation:

1. Explain the problem: managers need to allocate work fairly while considering skills and human capacity.
2. Show the dashboard overview.
3. Add or edit an employee.
4. Show skills, registration number, availability and workload.
5. Create a team and assign employees.
6. Create a task with required skills and estimated hours.
7. Open Allocation and show ranked recommendations.
8. Assign the task and show workload changes.
9. Report a disturbance.
10. Open Reallocation and show replacement suggestions.
11. Open Predictions and explain the estimated completion time.
12. Open Reports and show weekly/monthly/quarterly summaries.
13. Explain deployment: Vercel frontend, Render API, Neon PostgreSQL.

---

## 15. Short presentation script

> Our project is a human-aware task allocation system. The frontend is built with Next.js, React, TypeScript and Tailwind CSS. It communicates with a FastAPI REST backend through authenticated HTTP requests. FastAPI validates requests using Pydantic, applies role-based authorization, and delegates business logic to Python modules. PostgreSQL on Neon is used as the production database, while SQLite is available for local development. The allocation engine filters employees using hard constraints such as availability, capacity and required skills, then ranks eligible employees using skill match, workload, experience and historical performance. The system also supports task reallocation when disturbances occur, reports operational events, sends SMTP notifications, and uses Scikit-learn models for completion-time and project-risk predictions. The frontend is deployed on Vercel and the backend is deployed on Render.

---

## 16. Important limitations to state honestly

- Render’s free service can sleep and produce cold-start delays.
- The completion-time model requires real completed-task history for production validation.
- The Kaggle project-risk model is an experimental signal, not an employee rating.
- SQLite is suitable for local use, while PostgreSQL is preferred for production.
- Profile images are currently stored as database references/data URLs; object storage would scale better.
- Current reports combine timestamped event data with current-state snapshots.

Being clear about limitations makes the presentation stronger because it demonstrates engineering judgment instead of overstating results.

---

## 17. Recommended learning order

1. Python functions, modules and exceptions.
2. SQL tables, joins, indexes and transactions.
3. FastAPI routes, Pydantic schemas and dependencies.
4. JWT authentication and password hashing.
5. React state, effects and components.
6. Next.js routing and API rewrites.
7. TypeScript types and API clients.
8. Scikit-learn training, validation and metrics.
9. Git, environment variables and deployment logs.
10. PostgreSQL migrations, pooling and production operations.

If you understand those ten areas, you can explain and maintain the entire current system.
