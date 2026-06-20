# Pipeline Builder

A visual node-based pipeline editor built with **React Flow** and **FastAPI**, inspired by VectorShift's workflow builder. Drag, drop, and connect nodes to build computational pipelines, then submit them to a backend that validates the graph structure.

![Built with React Flow](https://img.shields.io/badge/React_Flow-v11-9F7AEA) ![Backend FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688) ![License MIT](https://img.shields.io/badge/License-MIT-blue)

---

## What It Does

- **Drag-and-drop node editor** — 9 node types across 4 categories (Input, Processing, Control, Output)
- **Smart connections** — bezier curves, hover-to-connect, edge splicing (drop a node onto an existing edge to auto-insert it inline)
- **Dynamic text variables** — type `{{variable}}` in a Text node and it grows an input handle automatically
- **Auto-resize text fields** with `ResizeObserver` based sizing
- **Backend DAG validation** — Kahn's algorithm topological sort detects cycles
- **Undo / Redo** — Ctrl+Z / Ctrl+Shift+Z (snapshots structural changes only)
- **Auto-arrange** — Dagre-powered layout that respects existing spatial intent
- **Minimap with live tooltips**, theme toggle, lock/unlock canvas, fitView controls, custom stepper inputs, modern Radix-UI dropdowns

---

## Getting Started

### Prerequisites
- Node.js 18+
- Python 3.9+

### Frontend
```bash
cd frontend
npm install
npm start
```
App runs on **http://localhost:3000**

### Backend
```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload
```
API runs on **http://localhost:8000**

Both servers must run simultaneously.

---

## Architecture

### High-Level Diagram

```
┌──────────────────────────────────────────────────────────────────┐
│                         FRONTEND (React)                          │
│                                                                   │
│  ┌─────────────┐    ┌──────────────────┐    ┌────────────────┐  │
│  │   Toolbar   │───▶│  Pipeline Canvas │───▶│  Submit Button │  │
│  │  (Draggable │    │   (React Flow)   │    │   (POST API)   │  │
│  │   Nodes)    │    │                  │    │                │  │
│  └─────────────┘    └────────┬─────────┘    └────────┬───────┘  │
│                              │                       │           │
│                              ▼                       │           │
│                     ┌─────────────────┐              │           │
│                     │  Zustand Store  │              │           │
│                     │  (nodes, edges, │              │           │
│                     │  history, IDs)  │              │           │
│                     └────────┬────────┘              │           │
│                              │                       │           │
│                              ▼                       │           │
│                     ┌─────────────────┐              │           │
│                     │   BaseNode      │              │           │
│                     │   (Factory)     │              │           │
│                     │   + Registry    │              │           │
│                     └─────────────────┘              │           │
│                                                      │           │
└──────────────────────────────────────────────────────┼───────────┘
                                                       │ JSON
                                                       ▼
┌──────────────────────────────────────────────────────────────────┐
│                       BACKEND (FastAPI)                           │
│                                                                   │
│   POST /pipelines/parse                                           │
│   ┌────────────────────────────────────────────────────────┐     │
│   │ 1. Validate payload (Pydantic)                         │     │
│   │ 2. Count nodes & edges                                 │     │
│   │ 3. Run Kahn's algorithm (topological sort)             │     │
│   │ 4. Return { num_nodes, num_edges, is_dag }             │     │
│   └────────────────────────────────────────────────────────┘     │
└──────────────────────────────────────────────────────────────────┘
```

### Core Abstractions

**`BaseNode.jsx`** — universal node component. Reads configuration from the registry and renders headers, fields (text/number/select/textarea/display), and handles (input/output) dynamically. Every node type is a 1-line wrapper:

```js
export const InputNode = (props) => <BaseNode {...props} />;
```

**`registerAllNodes.js`** — single source of truth. To add a new node, register a config object:
```js
registerNode({
  type: 'myNode',
  label: 'My Node',
  icon: SomeIcon,
  inputs: [{ id: 'in', label: 'Input' }],
  outputs: [{ id: 'out', label: 'Output' }],
  fields: [...],
  component: MyNode,
});
```

**`store.js`** (Zustand) — manages nodes, edges, ID counters, undo/redo history (snapshot-based, max 50 entries), connection drag state, and the dagre-based arrange algorithm.

**`PipelineEdge.jsx`** — custom bezier edge with per-node accent colors.

**Backend** — pure FastAPI with three Pydantic models (`Node`, `Edge`, `Pipeline`) and Kahn's topological sort for O(V+E) DAG detection.

---

## Project Structure

```
frontend_technical_assessment/
├── frontend/
│   └── src/
│       ├── components/         # BaseNode, PipelineEdge, MiniMap, Toast
│       ├── nodes/              # Thin wrappers over BaseNode
│       ├── registry/           # Node registration & lookup
│       ├── hooks/              # useDebounce, etc.
│       ├── utils/              # Color helpers
│       ├── store.js            # Zustand state + undo/redo
│       ├── ui.js               # React Flow canvas
│       ├── toolbar.js          # Draggable node palette
│       └── submit.js           # Backend POST + result dialog
└── backend/
    ├── main.py                 # FastAPI app + DAG detection
    └── requirements.txt
```

---

## Keyboard Shortcuts

| Action | Shortcut |
|--------|----------|
| Undo | `Ctrl+Z` |
| Redo | `Ctrl+Shift+Z` or `Ctrl+Y` |
| Delete selected | `Delete` or `Backspace` |

---

## Available Node Types

| Category | Node | Purpose |
|----------|------|---------|
| Input | Input | Pipeline entry point (Text/File type) |
| Processing | Text | Templated text with `{{variable}}` handles |
| Processing | LLM | LLM call with System + Prompt inputs |
| Processing | API Fetch | REST endpoint config (URL, method, headers, body) |
| Processing | Aggregator | Combines N inputs into array/object |
| Processing | Transformer | Map / Filter / Reduce data |
| Control | If / Else | Branches on a condition |
| Control | Debounce | Time-delayed pass-through |
| Output | Output | Pipeline endpoint |

---

## Tech Stack

- **React 18** + Create React App
- **React Flow 11** — canvas, handles, controls
- **Zustand** — state management
- **Framer Motion** — node entry animations (opacity + y only; never scale)
- **Radix UI** — accessible select dropdowns
- **lucide-react** — icon set
- **dagre** — auto-layout algorithm
- **FastAPI + Uvicorn** — backend
- **Pydantic** — request validation
