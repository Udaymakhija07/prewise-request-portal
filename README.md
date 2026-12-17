# Prewise Flow — Request & Approval Governance Portal

A full-stack **Next.js (App Router) + TypeScript** application for managing structured organizational requests with **backend-enforced status transitions**, **role-based access control (RBAC)**, **Zod payload validation**, **structured LLM intake extraction**, and a **SHA-256 tamper-evident audit trail**.

Designed to run **locally with zero external infrastructure** (built-in in-memory store + deterministic offline extraction fallback) while supporting **PostgreSQL / Supabase** and **OpenAI / Gemini** seamlessly via environment variables for production deployment.

---

## Key Features

- **Centralized Status Workflow Engine (`src/lib/workflow.ts`):**
  - Strictly enforces valid state transitions:
    - `Draft → Submitted` (owning **Creator** only)
    - `Draft | Submitted → Cancelled` (owning **Creator** only; never after Approval/Rejection)
    - `Submitted → Approved` (**Reviewer** only, terminal state)
    - `Submitted → Rejected` (**Reviewer** only, requires ≥10-character justification remarks, terminal state)
  - Invalid transitions or unauthorized roles return structured HTTP `400`, `403`, or `409` JSON error payloads.
- **Role-Based Access Control (RBAC):**
  - Active actor resolved server-side via `x-user-id` header or session cookie (`prewise_actor_id`).
  - Header persona switcher lets evaluators test **Creator** (`Aarav Mehta`, `Neha Kapoor`) and **Reviewer** (`Rohan Sharma`, `Priya Nair`) perspectives—including cross-Creator ownership boundaries.
- **Structured LLM Request Extraction (`POST /api/requests/extract`):**
  - Paste unstructured emails, Slack messages, or incident notes to extract Zod-validated `title`, `description`, `category`, `priority`, `estimatedCostUsd`, `dueDate`, `actionItems`, and `tags`.
  - Uses OpenAI (`OPENAI_API_KEY`) or Gemini (`GEMINI_API_KEY`) when configured, with an automatic deterministic heuristic fallback offline.
- **Tamper-Evident Audit Trail:**
  - Every creation, draft edit, submission, approval, rejection, and cancellation appends an immutable event with a **SHA-256 hash chain** (`prevHash → hash`), verified live on `/audit` and `/api/health`.
- **Responsive Enterprise UI:**
  - Executive **Governance Dashboard** (`/`) with role-aware action readiness, KPI overview cards, status pipeline, and dismissible governance banner.
  - **Requests Workspace** (`/requests`) with status tabs, search, priority/category filters, and clickable rows.
  - **Pre-Submission Checklists & Discussion Thread** (`/requests/:id`) with locked checklist enforcement once submitted, audit-logged comments, and subtle confetti confirmation on approval/submission.
  - **MIS Analytics & Verifiable A4 Reports** (`/analytics` & `/verify`) with SVG Donut/Bar visualizations, CSV export, and SHA-256 verifiable printed report codes (`PW-...`).
  - **Notification Center & Global Header Search** in the formal Indigo & Gold layered shell (`A- / A / A+`, `Classic look`, Light/Dark themes).
  - **Interactive Workflow & RBAC Lab** (`/workflow`) to fire live `x-user-id` transition requests against the backend and inspect exact HTTP error responses.

---

## Workflow State Machine

```mermaid
stateDiagram-v2
    [*] --> Draft : Creator creates request
    Draft --> Submitted : Creator submits
    Draft --> Cancelled : Creator cancels
    Submitted --> Approved : Reviewer approves
    Submitted --> Rejected : Reviewer rejects (remarks required)
    Submitted --> Cancelled : Creator cancels before decision
    Approved --> [*]
    Rejected --> [*]
    Cancelled --> [*]
```

---

## Quick Start (Zero-Infra Local Run)

Requires **Node.js ≥ 20**. No database or API keys are required to run locally.

```bash
npm install
npm run dev
```

Open **http://localhost:3000** in your browser.

### Optional Production / Database Setup (Supabase / PostgreSQL + LLM)

Copy `.env.example` to `.env.local` and set any optional variables:

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Optional | PostgreSQL / Supabase connection string. When unset, uses the built-in seeded in-memory store. When set, tables (`portal_users`, `portal_requests`) auto-initialize on first request. |
| `OPENAI_API_KEY` | Optional | Enables OpenAI JSON-mode extraction on `/api/requests/extract`. |
| `OPENAI_MODEL` | Optional | Defaults to `gpt-4o-mini`. |
| `GEMINI_API_KEY` | Optional | Enables Gemini JSON extraction if `OPENAI_API_KEY` is unset. |
| `GEMINI_MODEL` | Optional | Defaults to `gemini-2.5-flash`. |

---

## Scripts & Testing

| Command | Description |
|---|---|
| `npm run dev` | Start Next.js development server on port `3000` |
| `npm run build` | Build production bundle |
| `npm start` | Start production server |
| `npm run typecheck` | Run strict TypeScript check (`tsc --noEmit`) |
| `npm test` | Run Vitest unit & service tests (`src/lib/__tests__`) |

---

## Architecture & Separation of Concerns

```
src/
├── lib/
│   ├── types.ts            # Shared domain interfaces & enums (Role, RequestStatus, WorkflowRequest)
│   ├── schemas.ts          # Zod schemas for all API input payloads and extraction output
│   ├── workflow.ts         # Centralized status transition validator + SHA-256 audit chain verifier
│   ├── extractor.ts        # OpenAI / Gemini / heuristic structured request extractor
│   ├── store.ts            # Storage adapter (In-Memory default + PostgreSQL/Supabase auto-switch)
│   ├── seed-data.ts        # Seeded Creators, Reviewers, and 5 realistic sample requests
│   ├── request-service.ts  # Business logic layer decoupled from Next.js HTTP handlers
│   ├── auth.ts             # Actor resolution via x-user-id header or session cookie
│   └── http.ts             # Shared API error formatter & Zod error mapper
├── app/
│   ├── api/                # REST API route handlers (Next.js App Router)
│   ├── page.tsx            # Governance Dashboard
│   ├── requests/           # Requests list, New Request + AI Intake, Request Detail
│   ├── workflow/           # Workflow & RBAC Lab (live guardrail tester)
│   └── audit/              # Global SHA-256 Audit Ledger
└── components/             # Reusable UI primitives, theme/persona context, AppShell
```

---

## API Reference

| Method & Path | Description |
|---|---|
| `GET /api/health` | Health check, active storage mode, and audit integrity verification |
| `GET /api/session` / `POST /api/session` | Inspect or switch active user persona |
| `GET /api/requests` | List requests (supports `status`, `priority`, `category`, `search`, `mineOnly`) + dashboard metrics |
| `POST /api/requests` | Create a new `Draft` request (`Creator` only, Zod-validated) |
| `GET /api/requests/:id` | Fetch request details, allowed transitions for current actor, and audit chain status |
| `PATCH /api/requests/:id` | Update `Draft` fields (owning `Creator` only) |
| `POST /api/requests/:id/transition` | Execute controlled transition (`Submitted`, `Approved`, `Rejected`, `Cancelled`) |
| `POST /api/requests/extract` | Extract structured request fields from unstructured text |
| `POST /api/demo/reset` | Reset workspace back to the initial 5 seeded requests |

### Example RBAC & Transition Verification via `curl`

```bash
# 1. Creator tries to approve a Submitted request -> 403 FORBIDDEN_ROLE
curl -X POST http://localhost:3000/api/requests/req-002/transition \
  -H "Content-Type: application/json" \
  -H "x-user-id: usr-creator-1" \
  -d '{"targetStatus":"Approved"}'

# 2. Creator tries to cancel an Approved request -> 409 ALREADY_APPROVED
curl -X POST http://localhost:3000/api/requests/req-001/transition \
  -H "Content-Type: application/json" \
  -H "x-user-id: usr-creator-1" \
  -d '{"targetStatus":"Cancelled"}'
```

---

## Assumptions & Design Decisions

1. **Zero-Infrastructure Local Default + Production DB Readiness:** To satisfy both local zero-infra execution and cloud PostgreSQL/Supabase deployment, `src/lib/store.ts` selects `PostgresStore` whenever `DATABASE_URL` is configured and falls back cleanly to `MemoryStore` otherwise. Note that serverless deployments (e.g., Vercel) should configure `DATABASE_URL` so state persists across function instances.
2. **Creator Ownership Guard:** In addition to role checks (`Creator` vs `Reviewer`), `edit`, `submit`, and `cancel` transitions verify `actor.id === request.createdBy` so one Creator cannot mutate or cancel another Creator's request.
3. **Rejection Justification:** Rejecting a `Submitted` request requires ≥ 10 characters of remarks so Reviewers always leave actionable feedback in the audit log.
4. **Simulated Persona Auth:** Instead of external OAuth setup that would block local evaluators, persona switching uses a cookie (`prewise_actor_id`) plus explicit `x-user-id` header override for deterministic API/RBAC testing.
