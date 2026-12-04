# Human-Aware Task Allocation — Product Roadmap

## Where we are now

- Working Streamlit manager/viewer dashboard
- Human-aware allocation scoring with concurrency protection
- Completion-time ML model and prediction history
- Analytics plus weekly/monthly/quarterly reports with CSV export
- Authentication, audit logging, validation, backups, and health checks
- GitHub repository and Streamlit deployment
- PostgreSQL support code prepared, but SQLite remains the active deployment

The next goal is not to add languages for decoration. Each technology below
owns a real boundary and must be justified by a testable product capability.

## Target architecture

```text
Next.js + TypeScript web client
              |
        REST/OpenAPI API
              |
Python FastAPI application  ---- PostgreSQL
              |
        ML / allocation engine
              |
      optional Go optimizer worker
```

## Phase 0 — Product foundation

Deliverables:

- Define manager, team-lead, and viewer workflows.
- Freeze the domain model: users, employees, tasks, assignments, disturbances,
  reports, predictions, and audit events.
- Write API contracts before moving UI code.
- Add a local Docker Compose profile for the application and PostgreSQL.
- Keep the Streamlit app as the reference implementation during migration.

Exit criteria: a new contributor can run the project, understand the data
model, and see the planned API boundaries.

## Phase 1 — Extract a real backend (Python + FastAPI)

Python remains the right home for the ML and allocation rules. Extract them
from the Streamlit entrypoint into a typed API service.

Deliverables:

- FastAPI service with OpenAPI documentation.
- Endpoints for authentication, employees, tasks, allocation, reallocation,
  reports, predictions, health, and audit history.
- Pydantic request/response schemas and consistent error responses.
- Service and repository layers so SQL is not embedded in UI code.
- API tests and contract tests.

Exit criteria: the core workflows can run through HTTP without importing
Streamlit.

## Phase 2 — Build the product UI (TypeScript + Next.js)

Use TypeScript for the user-facing application: typed API clients, predictable
components, responsive layouts, and a professional visual system. Next.js App
Router is the recommended foundation; its official setup supports TypeScript,
ESLint, Tailwind, and modern routing conventions. [Next.js App Router docs](https://nextjs.org/docs/app)

Deliverables:

- Login and role-aware navigation.
- Dashboard with workload, allocation, and risk cards.
- Employee and task management screens.
- Allocation review screen showing score breakdowns and explanations.
- Reports screen with period filters, charts, CSV export, and later PDF export.
- Accessible responsive layout for desktop and tablet.

Exit criteria: a manager can complete the main workflow in the web client,
with the Streamlit app still available as a fallback.

## Phase 4 — Real-time operations and background work

Deliverables:

- Redis-backed job queue for report generation, retraining, and notifications.
- WebSocket or server-sent event updates for assignment/reallocation changes.
- Idempotent jobs, retries, dead-letter handling, and job status UI.
- Optional email or in-app notifications for delays and overloads.

Exit criteria: slow work no longer blocks a web request and two users see
important assignment changes without manual refresh.

## Phase 5 — Add Go only where benchmarks justify it

Go is not needed for the first rewrite. Introduce it for a focused optimizer
worker only if allocation simulations or constraint solving become a measured
bottleneck.

Deliverables:

- A small Go service with a versioned input/output contract.
- Benchmark comparison against the Python allocator.
- Shadow mode that compares Go recommendations with Python recommendations.
- Feature flag and safe fallback to Python.

Exit criteria: Go is measurably faster or more reliable for a defined workload;
otherwise the Python implementation remains the production path.

## Phase 6 — Production ML

Deliverables:

- Real completed-task data collection and data-quality checks.
- Versioned features, models, and evaluation reports.
- Drift monitoring and retraining approval workflow.
- Prediction explanations and confidence/uncertainty ranges.
- Human override feedback captured as training evidence.

Exit criteria: model performance is evaluated on real historical data and every
deployment records which model version made each prediction.

## Phase 7 — Make PostgreSQL the final system-of-record cutover (SQL)

PostgreSQL becomes the durable source of truth; SQLite remains only as an
optional local/demo mode. [PostgreSQL documentation](https://www.postgresql.org/docs/)

Deliverables:

- Alembic migrations and versioned schema changes.
- Safe SQLite-to-PostgreSQL import with row counts and checksums.
- Constraints and indexes for assignments, timestamps, statuses, and audit
  history.
- Transaction boundaries for allocation and reallocation.
- Automated backup and restore test.

Exit criteria: a clean deployment can create the schema from zero, migrate
existing data, and survive a restart without losing application records.

## Phase 8 — Security, reliability, and launch readiness

Deliverables:

- OIDC or managed identity login instead of app-level shared passwords.
- Role-based permissions enforced in the API, not only hidden in the UI.
- Secret rotation, rate limits, CSRF/CORS policy, and security headers.
- Structured logs, error tracking, uptime checks, and deployment rollback.
- CI pipeline: formatting, type checking, unit tests, API tests, frontend tests,
  migration checks, and build checks.

Exit criteria: a failed deploy can be rolled back, privileged actions are
audited, and the system has a documented recovery procedure.

## Language and technology policy

- Python: ML, allocation rules, API service, and data workflows.
- TypeScript: web UI and typed API client.
- SQL: schema, migrations, constraints, and reporting queries.
- Go: optional measured optimization worker only after Phase 4.
- Rust: not planned until profiling identifies a systems-level need.

## Immediate next milestone

Do not start Go or a visual rewrite yet. The next build milestone is:

1. Extract the first FastAPI endpoint for health and authentication.
2. Add the FastAPI project skeleton and API tests.
3. Move one vertical slice—employees—from Streamlit to API plus a small typed
   frontend screen.
4. Keep SQLite active while the new API and frontend are proven.
5. Perform the PostgreSQL migration and cutover last.

That gives the project a real product architecture while preserving the
working Streamlit version throughout the transition.
