# adaptive-learning-path-builder
Adaptive Learning Path Builder - Create conditional quiz flows with adaptive sections
1. Project Overview

The Adaptive Learning Path Builder provides a visual interface for designing conditional learning journeys.

A typical learning path can look like:

                    ┌──> Easy Module ──> Complete
Start ──> Assessment
                    └──> Advanced Module ──> Complete

For example:

A learner scores below the passing score → route to the Easy module.
A learner passes the assessment → route to the Advanced module.
Multiple conditions can be combined using AND / OR.
Edges can have priorities and default-routing behavior.
2. Technology Stack
Frontend
React 18
TypeScript
Vite
React Flow
Zustand
Tailwind CSS
Lucide React
Vitest
Backend
Python
Django 5.0.6
Django REST Framework
SQLite
JSON Schema
django-cors-headers
Architecture
┌───────────────────────────────────────────────┐
│                 React Frontend                │
│                                               │
│  Sidebar → Canvas → Properties Panel         │
│             ↓                                 │
│          Zustand Store                        │
│             ↓                                 │
│          REST API                             │
└─────────────────────┬─────────────────────────┘
                      │
                      │ HTTP / JSON
                      ▼
┌───────────────────────────────────────────────┐
│              Django Backend                   │
│                                               │
│  API Views                                    │
│      ↓                                        │
│  Validation / Rules Engine                   │
│      ↓                                        │
│  Django Models                                │
│      ↓                                        │
│  SQLite Database                              │
└───────────────────────────────────────────────┘
3. Project Structure
adaptive-learning-path-builder/
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── CanvasBuilder.tsx
│   │   │   ├── PropertiesPanel.tsx
│   │   │   ├── Sidebar.tsx
│   │   │   ├── Toolbar.tsx
│   │   │   └── nodes/
│   │   │       └── CustomNodes.tsx
│   │   │
│   │   ├── utils/
│   │   │   └── grouping.ts
│   │   │
│   │   ├── App.tsx
│   │   ├── api.ts
│   │   ├── index.css
│   │   ├── main.tsx
│   │   ├── store.ts
│   │   ├── store.test.ts
│   │   └── types.ts
│   │
│   ├── package.json
│   ├── tailwind.config.js
│   ├── vite.config.ts
│   └── tsconfig.json
│
├── backend/
│   ├── alpb/
│   │   ├── settings.py
│   │   ├── urls.py
│   │   └── ...
│   │
│   ├── core/
│   │   ├── models.py
│   │   ├── views.py
│   │   ├── urls.py
│   │   ├── validators.py
│   │   ├── rules_engine.py
│   │   ├── tests.py
│   │   └── management/
│   │       └── commands/
│   │           └── seed_components.py
│   │
│   ├── schemas/
│   │   ├── available-content.schema.json
│   │   └── learning-path.schema.json
│   │
│   ├── manage.py
│   └── requirements.txt
│
└── README.md
4. Frontend

The frontend is responsible for the visual learning-path builder.

Main Components
CanvasBuilder.tsx

Provides the main React Flow canvas.

Responsibilities include:

Displaying nodes
Displaying edges
Dragging nodes
Connecting nodes
Selecting nodes and edges
Zooming and panning
Handling canvas interactions
Sidebar.tsx

Displays available learning components obtained from:

GET /api/components

Users can drag available components from the sidebar onto the canvas.

PropertiesPanel.tsx

Displays editable properties for the currently selected object.

For nodes:

Label
Description
Duration
Assessment maximum score
Assessment passing score

For edges:

Conditions
Operators
Priority
Default route
Toolbar.tsx

Provides high-level actions such as:

New learning path
Save Draft
Publish
Load
Preview
CustomNodes.tsx

Contains custom React Flow node rendering for:

Start
Unit
Assessment
End
Group/section authoring nodes
5. State Management

The application uses Zustand for centralized state management.

The main store is:

frontend/src/store.ts

The store manages:

Learning path metadata
Canvas nodes
Canvas edges
Selected node/edge
Available components
Save/load state
Preview mode
API errors
Node editing
Edge editing

The store also converts between the React Flow representation and the backend API schema.

6. Group Handling

The UI supports canvas-only group nodes.

Groups are useful while designing branching paths, but groups are not part of the official learning-path JSON schema.

Before saving, the application calls:

flattenGroups()

This removes the temporary group node and rewires its connections directly to the real learning nodes.

Therefore:

Assessment
     ↓
   Group
   ↙   ↘
 Easy  Advanced

is converted before saving to:

Assessment
   ↙   ↘
 Easy  Advanced

This keeps the persisted API payload compatible with the provided schema.

7. Backend

The backend is implemented using Django and Django REST Framework.

Django Application

The main application is:

backend/core/

The API is exposed under:

/api/
8. Database Models

The application uses three main database models.

Component

Represents reusable learning content shown in the sidebar.

Important fields:

id
title
short_description
type
approximate_duration_minutes
metadata

Supported component types:

unit
assessment
LearningPath

Represents a complete saved learning path.

Important fields:

id
name
description
status
version
canvas_zoom
canvas_offset_x
canvas_offset_y
created_at
updated_at

Supported statuses:

draft
published
Node

Represents a node placed on a learning path.

Supported node types:

start
unit
assessment
end

A node contains:

external_id
component_id
type
label
description
position
config
Edge

Represents a directed connection between two nodes.

An edge contains:

source_node_id
target_node_id
label
priority
is_default
conditions

Conditions are stored as JSON because their structure varies according to the selected metric and operator.

9. API Endpoints
Get Available Components
GET /api/components

Returns components displayed in the left sidebar.

Example:

{
  "items": [
    {
      "id": "cmp-assess-math-1",
      "title": "Math Module 1",
      "shortDescription": "Baseline math diagnostic used to route learners.",
      "type": "assessment",
      "approximateDurationMinutes": 35
    }
  ],
  "totalCount": 1
}
Create / Save Learning Path
POST /api/learning-paths

Creates a new learning path or replaces an existing learning path when the same ID is supplied.

The complete graph is saved atomically.

Get Saved Learning Path
GET /api/learning-paths/<id>

Returns a saved learning path including:

Nodes
Edges
Node positions
Conditions
Metadata
Canvas information
Evaluate Learning Path
POST /api/learning-paths/<id>/evaluate

This optional endpoint evaluates learner context and determines the next node.

Request example:

{
  "currentNodeId": "assessment-1",
  "context": {
    "assessment-1": {
      "score": 42,
      "passed": false
    }
  }
}

Possible response:

{
  "currentNodeId": "assessment-1",
  "nextNodeId": "easy-module"
}
10. Conditional Logic

The rules engine is implemented in:

backend/core/rules_engine.py

Supported comparison operators include:

eq
ne
gt
gte
lt
lte
between

Conditions can use:

AND
OR

Example:

{
  "operator": "AND",
  "rules": [
    {
      "sourceNodeId": "assessment-1",
      "metric": "score",
      "operator": "lt",
      "value": 50
    }
  ]
}

The rules engine:

Finds outgoing edges from the current node.
Evaluates each edge's conditions.
Selects matching edges.
Uses priority when multiple edges match.
Falls back to an isDefault edge.
Returns the selected target node.
11. JSON Schema Validation

The backend validates learning-path payloads against:

backend/schemas/learning-path.schema.json

Available content is validated against:

backend/schemas/available-content.schema.json

The validation is performed using the jsonschema Python package.

Invalid requests return HTTP 400 with useful validation information.

This prevents the API from accepting malformed learning-path structures.

12. Seed Data

Example learning components are provided through a Django management command:

python manage.py seed_components

The seed data includes:

Mathematics
Math Module 1
Math Module 2 - Easy
Math Module 2 - Advanced
Reading & Comprehension
Reading & Comp Module 1
R&C Module 2 - Easy
R&C Module 2 - Advanced

The command uses update_or_create, so it can safely be executed again without creating duplicate components.

13. Local Installation
Prerequisites

Install:

Python 3.10+
Node.js 18+
npm
14. Backend Setup

Open a terminal in the project root.

cd backend

Create a virtual environment:

Windows
python -m venv .venv
.venv\Scripts\activate
macOS / Linux
python3 -m venv .venv
source .venv/bin/activate

Install dependencies:

pip install -r requirements.txt

Run database migrations:

python manage.py makemigrations
python manage.py migrate

Load example components:

python manage.py seed_components

Start the backend:

python manage.py runserver

The API will be available at:

http://localhost:8000
15. Frontend Setup

Open another terminal:

cd frontend

Install dependencies:

npm install

Start the development server:

npm run dev

The frontend will normally be available at:

http://localhost:5173

The frontend uses:

http://localhost:8000/api

as the default backend API URL.

To change it, create:

frontend/.env

and add:

VITE_API_BASE_URL=http://localhost:8000/api
16. Database Initialization

If the following error occurs:

django.db.utils.OperationalError:
no such table: core_component

the database migrations have not been applied.

Run:

cd backend
python manage.py makemigrations
python manage.py migrate
python manage.py seed_components

Then restart the Django server.

17. Verification Steps

After starting both servers:

Step 1 — Open the application

Open:

http://localhost:5173
Step 2 — Verify the sidebar

Confirm that the available components are displayed.

Expected examples:

Math Module 1
Math Module 2 - Easy
Math Module 2 - Advanced
Reading & Comp Module 1
R&C Module 2 - Easy
R&C Module 2 - Advanced
Step 3 — Create a learning path

Drag:

Start

onto the canvas.

Add:

Math Module 1

Add:

Math Module 2 - Easy
Math Module 2 - Advanced
Complete
Step 4 — Create connections

Connect:

Start → Math Module 1

Then:

Math Module 1 → Math Module 2 - Easy
Math Module 1 → Math Module 2 - Advanced

Finally:

Easy → Complete
Advanced → Complete
Step 5 — Configure conditions

Configure the Easy branch:

score < 50

Configure the Advanced branch:

score >= 50
Step 6 — Save

Click:

Save Draft

Verify that the save request succeeds.

Step 7 — Reload

Load the saved learning path.

Verify that:

Nodes are restored.
Positions are preserved.
Edges are preserved.
Conditions are preserved.
Labels are preserved.
Step 8 — Test evaluation

Use the evaluation endpoint with different scores.

For example:

score = 40

should route to:

Math Module 2 - Easy

while:

score = 80

should route to:

Math Module 2 - Advanced
18. Testing
Backend Tests

Run:

cd backend
python manage.py test

The backend tests cover:

Components API
Learning-path creation
Learning-path retrieval
Save/reload behavior
Node and edge persistence
Invalid payload handling
Duplicate node IDs
Invalid edge references
Rule-engine behavior
Default edge routing
Frontend Tests

Run:

cd frontend
npm test

The frontend tests cover the Zustand store and learning-path payload generation.

19. Production Build

To create a production frontend build:

cd frontend
npm run build

The generated production files are placed in:

frontend/dist/

To preview the production build locally:

npm run preview
20. UI Implementation

The interface is designed to closely follow the provided assessment reference image.

The main layout consists of:

┌─────────────────────────────────────────────────────────┐
│                       Toolbar                           │
├───────────────┬───────────────────────────┬─────────────┤
│               │                           │             │
│   Sidebar     │       Canvas              │ Properties  │
│               │                           │   Panel     │
│ Components    │   React Flow Graph        │             │
│               │                           │             │
│               │                           │             │
└───────────────┴───────────────────────────┴─────────────┘

The canvas supports interactive graph editing while the side panels provide content and configuration controls.

21. Design Decisions
React Flow

React Flow was selected because the core requirement is a visual graph editor with draggable nodes, connections, zooming, and canvas interactions.

Zustand

Zustand provides lightweight centralized state management without the boilerplate of a larger state-management framework.

JSON Fields

Node configuration and edge conditions are stored as JSON fields because their structures vary depending on node type and rule metric.

The API schema remains the source of truth and validates the payload before persistence.

Atomic Save

Saving replaces the node and edge collection inside a database transaction.

This ensures that a learning path is not left partially updated if an error occurs during persistence.

22. Error Handling

The frontend displays API failures rather than silently ignoring them.

The backend returns appropriate HTTP status codes.

For example:

400 Bad Request

for invalid learning-path payloads.

404 Not Found

when a requested learning path does not exist.

500 Internal Server Error

indicates an unexpected server-side problem.

25. API Verification with Browser / Postman

The components endpoint can be verified directly:

GET http://localhost:8000/api/components

Expected response:

{
  "items": [],
  "totalCount": 0
}

After running:

python manage.py seed_components

the response should contain the seeded components.

The learning-path API can also be tested using Postman or another REST client.

23. Important Commands Summary
Backend
cd backend

python -m venv .venv

# Windows
.venv\Scripts\activate

pip install -r requirements.txt

python manage.py makemigrations
python manage.py migrate
python manage.py seed_components

python manage.py test
python manage.py runserver
Frontend
cd frontend

npm install
npm run dev

Testing:

npm test

Production build:

npm run build
24. Conclusion

The Adaptive Learning Path Builder combines a React-based visual graph editor with a Django REST backend to provide a complete workflow for designing and persisting conditional learning paths.

The implementation focuses on:

Clean separation between frontend and backend
Schema-driven API contracts
Reusable learning components
Visual graph editing
Conditional progression logic
Reliable persistence
Automated verification
Clear developer setup instructions
