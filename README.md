# Adaptive Learning Path Builder

A web app for building conditional, adaptive learning paths on a drag-and-drop
canvas. Built for the Full-Stack Developer Assessment.

- **Frontend:** React + TypeScript (Vite), [React Flow](https://reactflow.dev/)
  for the canvas/graph interactions, Zustand for state, Tailwind for styling.
- **Backend:** Python + Django + Django REST Framework, SQLite persistence.
- **Contract:** the API is validated at request time against the provided
  `learning-path.schema.json` and `available-content.schema.json` files
  (via the `jsonschema` library), so the backend can't drift from the
  documented contract.

## 1. Project layout

```
backend/     Django project (API, models, seed data, tests)
frontend/    React + TypeScript app (canvas builder UI)
examples/    Copies of the example payloads from the assessment brief
```

## 2. Setup & run

### Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_components  # loads example content into the left panel
python manage.py test             # run the test suite (see §5)
python manage.py runserver        # serves http://localhost:8000
```

Optional: `python manage.py createsuperuser` to inspect saved paths at
`/admin/`.

### Frontend

```bash
cd frontend
npm install
npm run dev        # serves http://localhost:5173
```

The frontend defaults to `http://localhost:8000/api` as the API base URL.
Override with a `.env` file containing `VITE_API_BASE_URL=...` if needed.

Run the frontend test suite with:

```bash
npm test
```

## 3. Functional scope covered

- **Left panel** — loads content from `GET /api/components`, shows title,
  description, type, and duration; items are draggable onto the canvas.
- **Canvas** — drag content (and Start/End system nodes) onto the canvas,
  reposition nodes freely, support any number of nodes.
- **Connections** — draw directed edges between node handles; supports
  linear and branching (one-to-many) flows.
- **Conditional logic** — selecting an edge opens a rule editor. Rules are
  scoped by source type (`assessment` vs `unit`), which filters the allowed
  metrics per the schema (`completion` / `passed` / `score` /
  `score_range` for assessments; `completion` / `time_spent_minutes` /
  `percentage_completion` for units). Multiple rules can be combined with
  AND/OR, plus `priority` and `isDefault` for tie-breaking, matching the
  edge schema.
- **Properties panel** — selecting a node shows editable label,
  description, duration, and (for assessments) max/passing score.
  Selecting an edge shows its rule editor.
- **Save & reload** — `Save Draft` / `Publish` POST the full graph to
  `POST /api/learning-paths`; `Load` fetches `GET /api/learning-paths/{id}`
  and restores nodes, positions, labels, and rules exactly.

### Bonus: evaluation endpoint

`POST /api/learning-paths/{id}/evaluate` takes a `currentNodeId` and a
`context` object (per-node learner metrics) and returns the `nextNodeId`
chosen by walking outgoing edges, evaluating their rule sets, and falling
back to the `isDefault` edge if nothing matches. This isn't required by the
UI but demonstrates the conditional-logic model is actually executable, not
just stored.

## 4. API contract

| Method | Endpoint | Notes |
|---|---|---|
| GET | `/api/components` | Matches `available-content.schema.json` |
| POST | `/api/learning-paths` | Body validated against `learning-path.schema.json`; creates or replaces (by `id`) |
| GET | `/api/learning-paths/{id}` | Returns the saved graph in the same shape |
| POST | `/api/learning-paths/{id}/evaluate` | Optional extension described above |

Invalid payloads return `400` with the offending JSON Schema path and
message rather than a generic 500, so the frontend (or a curl/Postman
request) gets an actionable error.

## 5. Testing

- **Backend** (`backend/core/tests.py`, Django `APITestCase`):
  - `GET /api/components` matches the response contract shape.
  - Save → reload round trip preserves nodes/edges/positions/rules.
  - Re-saving an existing `id` fully replaces its nodes/edges (no orphans).
  - Malformed payloads (missing required fields, edges pointing at unknown
    nodes) are rejected with `400`.
  - Loading a non-existent path returns `404`.
  - The rule engine correctly routes a low scorer to the "Easy" module and
    a passer to the "Advanced" module (mirrors the SAT example in the
    brief), plus a couple of pure unit tests on the evaluator with no DB.
- **Frontend** (`frontend/src/store.test.ts`, Vitest):
  - Building a small graph (`Start -> Assessment`) via store actions
    produces a payload that matches the schema shape.
  - Attaching a rule to an edge is reflected correctly when the store is
    serialized to the save payload.

> Note: this sandbox environment has no network access, so `pip install`
> and `npm install` could not be executed here to produce a live test run.
> All Python files were syntax-checked with `python -m py_compile` and
> pass. Run the commands in §2 locally to install dependencies and execute
> the suites — the test files above are ready to run as-is.

## 6. Data modeling notes

- `LearningPath` (draft/published, versioned) has many `Node`s and `Edge`s.
- `Node.config` and `Edge.conditions` are stored as JSON fields rather than
  further normalized tables — the condition shape (operator + variable-shape
  rules with `value` or `range` depending on `metric`) is exactly what
  JSON Schema's `oneOf`/`allOf` conditionals are for, and normalizing it
  into relational tables would add join complexity without adding
  correctness (the API layer still validates every write against the
  schema, so the "looseness" of JSON storage doesn't weaken the contract).
- Saving a path replaces its full node/edge set in one transaction rather
  than diffing individual rows. This matches how the canvas actually
  works (the whole graph is serialized and sent on every save) and avoids
  a class of partial-update bugs, at the cost of not preserving
  server-side history of individual node edits (acceptable for this scope).

## 7. Assumptions & tradeoffs

- `start` and `end` nodes don't reference a real `Component`; their
  `componentId` is a fixed sentinel (`system-start` / `system-end`) as
  shown in the provided example payload.
- Rule authoring assumes the common case where a rule's `sourceNodeId` is
  the edge's own source node (as in the SAT example) — the UI defaults new
  rules to that, though the schema (and backend) technically allow a rule
  to reference any earlier node's metrics.
- Auth/roles are out of scope per the brief; there's no login.
- CORS is fully open and `DEBUG=True` for local development ease; not
  production settings.

## 8. Submission checklist

1. **Repository link:** _add your repo URL here after pushing_
2. **Time spent:** _fill in_
3. **Assumptions or tradeoffs:** see §7 above
4. **Setup instructions:** see §2 above
5. **Test execution evidence:** run `python manage.py test` and
   `npm test`, then paste/screenshot the output here
