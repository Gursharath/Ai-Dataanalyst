<div align="center">

# 📊 Vantage Data Analyst

**A client-side-first, AI-powered business intelligence workspace — runs entirely in your browser.**

Upload a CSV. Get dashboards, statistical insight mining, forecasting, data cleaning, and an autonomous ReAct analyst agent — no backend database, no data leaving your machine unless you want it to.

[![Next.js](https://img.shields.io/badge/Next.js-000000?style=flat&logo=next.js&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-61DAFB?style=flat&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-06B6D4?style=flat&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![AlaSQL](https://img.shields.io/badge/AlaSQL-In--Browser%20SQL-orange?style=flat)](https://github.com/AlaSQL/alasql)
[![Groq](https://img.shields.io/badge/Groq-Llama%203-F55036?style=flat)](https://groq.com/)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](#license)

[Features](#-feature-map) • [Architecture](#-architecture) • [The AI Agent](#-agentic-ai-copilot) • [Getting Started](#-getting-started) • [Tech Stack](#-tech-stack)

</div>

---

## ✨ Overview

**Vantage Data Analyst** is a full business-intelligence suite that runs **entirely client-side**. Drop in a CSV and an in-browser SQL engine (AlaSQL) loads it into memory — every chart, statistical scan, forecast, and cleaning operation executes locally, with no server round-trip required.

Layered on top sits an **autonomous ReAct agent** powered by Groq's Llama 3 models: ask it a question in plain English, and it reasons step-by-step, calls real tools against your live dataset (SQL queries, anomaly detection, forecasting, profiling), and returns a grounded answer — with a full visible log of every thought, action, and observation along the way.

If no API key is configured, the app gracefully falls back to a local heuristic analyst, so the core experience never hard-fails offline.

---

## 🗺️ Feature Map

| Module | What it does |
|---|---|
| 🏠 **Landing & Quick Start** | Animated entry point with pre-seeded example questions to launch straight into analysis |
| 📈 **Live Insights Dashboard** | Auto-detects schema, builds KPI cards, trend/segment/category charts in real time |
| 🔍 **AI Auto-Scout Insights** | Mines correlations, outliers, category bias, and month-over-month momentum automatically |
| 🧬 **Metadata Profiler** | Per-column stats, fill rates, a Pearson correlation heatmap, and OLS scatter regression |
| 📋 **Data Preview Grid** | Searchable, paginated, filterable table with null-highlighting and CSV export |
| 🔮 **Predictive Forecasting** | OLS, Holt's Linear, and Holt-Winters Seasonal models with confidence bands and what-if simulation |
| 🧹 **AI Data Cleaning** | One-click duplicate removal, null imputation, whitespace trimming, with dataset version history |
| 📑 **Executive Summary Report** | Auto-generated data quality narrative with print-ready PDF export |
| ⚙️ **Settings & Uploads** | Drag-and-drop CSV ingestion, API key management, model switching |
| 🤖 **Agentic AI Copilot** | ReAct-loop analyst with live tool calls, full reasoning trace, and Word doc export |

---

## 🏗️ Architecture

Vantage is built **client-side first**: the dataset never has to leave the browser tab to be queried, profiled, charted, or forecasted. The Groq layer is only invoked when the user asks a natural-language question.

```mermaid
graph TD
    User([User's Browser])

    subgraph ClientApp["Next.js Client Application"]
        ui["React / TailwindCSS Workspace UI"]
        alasql["AlaSQL In-Memory SQL Engine"]
        stats["Statistical Engine (Correlation, Z-Score, Regression)"]
        forecast["Forecasting Engine (OLS / Holt / Holt-Winters)"]
    end

    subgraph ServerProxy["Next.js API Routes"]
        proxy["Groq Proxy Endpoint"]
    end

    subgraph AIProviders["LLM Infrastructure"]
        groq["Groq API (Llama 3.3 70B / 3.1 8B)"]
    end

    subgraph CloudOptional["Optional Cloud Layer"]
        supabase["Supabase (dataset persistence)"]
    end

    User -->|Uploads CSV| ui
    ui -->|Load into memory| alasql
    ui -->|Compute| stats
    ui -->|Compute| forecast
    ui -->|"Ask AI Analyst"| proxy
    proxy -->|Orchestrated completion| groq
    groq -->|Tool calls executed locally| alasql
    ui -.->|Optional persistence| supabase
```

### Design System

A dark mode-first, glassmorphic UI: violet, fuchsia, indigo, emerald, and rose accents, ambient backdrop-blur gradients, interactive glow effects, and micro-animations throughout the workspace shell — including a global module header with live database identifiers and a responsive sidebar for switching between modules and datasets.

---

## 🤖 Agentic AI Copilot

The flagship feature. Ask a question in plain English and the agent runs a full **ReAct (Reasoning + Acting) loop** against your live dataset:

```mermaid
sequenceDiagram
    participant U as User
    participant Chat as AI Chat UI
    participant Agent as ReAct Agent (Groq)
    participant Tools as Tool Deck (Client-Executed)
    participant Data as In-Memory Dataset

    U->>Chat: Ask a question
    Chat->>Agent: Send query + context
    loop ReAct Cycle
        Agent->>Agent: Thought
        Agent->>Tools: Action (call tool)
        Tools->>Data: Execute against dataset
        Data-->>Tools: Result
        Tools-->>Agent: Observation
    end
    Agent->>Chat: Final Answer
    Chat->>U: Render answer + chart + reasoning log
```

**Tool deck available to the agent:**

| Tool | Purpose |
|---|---|
| `executeSQL` | Runs read-only AlaSQL queries against the dataset; auto-plots results as Bar/Area/Table |
| `profileDataset` | Compiles column metadata and cardinality |
| `detectAnomalies` | Runs Z-score outlier scans and rule violations |
| `runForecast` | Generates future projections for a target column |
| `generateExecutiveReport` | Retrieves structured business recommendations |

Every step — thought, tool call, observation, and rate-limit fallback — is rendered in a live **timeline log**, so the reasoning is never a black box. If no Groq key is present, a **local heuristic fallback** keeps the chat functional offline. Conversations can be exported as formatted Microsoft Word business reviews.

---

## 📐 Module Deep-Dive

<details>
<summary><strong>📈 Live Insights Dashboard</strong></summary>

- Auto-Visualizer Engine inspects schema to extract date, numeric, and categorical fields
- Analysis Sandbox: pick dimensions, metrics, and toggle SUM / AVG / COUNT aggregation live
- Glassmorphic KPI cards for row count, aggregate values, and group cardinality
- Recharts visualizations: gradient `AreaChart` (trends), `PieChart` (segment share), vertical `BarChart` (category comparison)
- One-click PNG / SVG chart export

</details>

<details>
<summary><strong>🔍 AI Auto-Scout Insights</strong></summary>

- **Correlation Mining** — flags numeric pairs with Pearson `|r| ≥ 0.5`, labeled Extremely Strong / Strong / Moderate
- **Outlier Scan** — isolates values beyond `|Z| > 2.2`, surfaces the most extreme offender
- **Bias Concentration** — warns when one category exceeds 40% of the dataset
- **Momentum Growth** — groups by `YYYY-MM`, flags MoM surges `>20%` or contractions `<-15%`
- Color-coded severity feed (High / Medium / Low) with expandable diagnostics and one-click "Ask AI Analyst" routing

</details>

<details>
<summary><strong>🧬 Advanced Metadata Profiler</strong></summary>

- Per-column Fill Rate with health bars, plus Mean / Min / Max / Std Dev for numeric fields and Mode + frequency for text fields
- Full Pearson correlation heatmap across numeric columns (color + opacity encode sign and strength)
- Click any heatmap cell to instantly load that pair into a Scatter Plot with an OLS-fitted regression line and residual variance
- PNG / SVG export on all charts

</details>

<details>
<summary><strong>🔮 AI Predictive Forecasting</strong></summary>

Three models, selectable per forecast:

1. **OLS** — straight-line trend fit (`y = mx + b`)
2. **Holt's Linear** — double exponential smoothing (level `α` + trend `β`)
3. **Holt-Winters Seasonal** — triple exponential smoothing with multiplicative seasonality (`γ`, period `L`)

Plus: 95% confidence interval shading, accuracy scorecards (R², RMSE, MAPE with auto-rating like *"Excellent Fit"* under 10% MAPE), and a **What-If Simulation Sandbox** with growth-rate sliders (−50% to +100%) rendering a comparison curve against the base forecast.

</details>

<details>
<summary><strong>🧹 AI Data Cleaning Assistant</strong></summary>

- Integrity audit: nulls, duplicate rows, whitespace bloat
- One-click recipes: Drop Duplicates, Impute Nulls (column mean for numeric, today's date for date nulls, `'Standard-N/A'` for text), Trim Whitespace
- Confetti on successful clean 🎉
- Every clean spawns a new versioned dataset snapshot (`v1.1`, `v1.2`...) that instantly propagates to all dashboards

</details>

<details>
<summary><strong>📑 Executive Summary Report</strong></summary>

- Auto-computed data completeness scorecard
- Narrative assessment of data quality, date coverage, and variable counts
- Recommendations table tailored to dataset context (e.g. Tech Store Sales, Customer Retention, Inventory Status)
- Print-optimized layout (Tailwind `print:` variants) for clean PDF export

</details>

<details>
<summary><strong>⚙️ Settings & Workspace Management</strong></summary>

- Drag-and-drop CSV uploader, parsed and typed entirely in client memory
- Dataset version log with timestamps and audit summaries
- Groq API key configuration (stored in browser `localStorage`)
- Model switch: **Llama 3.3 70B** (deep reasoning) ↔ **Llama 3.1 8B** (fast execution)
- Optional Supabase project URL / anon key for cloud persistence
- `Server Key Active` badge when `GROQ_API_KEY` is set server-side — no manual key entry needed

</details>

---

## 🛠️ Tech Stack

**Frontend**
- Next.js · React · TypeScript · TailwindCSS
- Recharts (dashboards, heatmaps, scatter/regression, forecast charts)
- Glassmorphism UI with ambient gradients and micro-animations

**Data Engine (Client-Side)**
- **AlaSQL** — in-browser SQL query engine, no server database required
- Custom statistical layer — Pearson correlation, Z-score anomaly detection, OLS regression
- Custom forecasting layer — OLS, Holt's Linear, Holt-Winters Seasonal

**AI Layer**
- Groq API — Llama 3.3 70B / Llama 3.1 8B
- ReAct agent loop with a typed tool deck executed client-side
- Local heuristic fallback analyst (fully offline-capable)

**Optional Cloud**
- Supabase — dataset persistence and version history

---

## ⚡ Getting Started

### Prerequisites
- Node.js 18+
- (Optional) A [Groq](https://groq.com/) API key for full agentic mode
- (Optional) A [Supabase](https://supabase.com/) project for cloud persistence

### 1. Clone & install
```bash
git clone https://github.com/<your-username>/vantage-data-analyst.git
cd vantage-data-analyst
npm install
```

### 2. Configure environment (optional but recommended)
Create a `.env.local` in the project root:
```env
GROQ_API_KEY=your_groq_api_key
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

> No keys? The app still works — Insights, Forecasting, Cleaning, and Profiling all run locally, and the Copilot falls back to its local heuristic analyst.

### 3. Run the dev server
```bash
npm run dev
```

Visit **http://localhost:3000**, upload a CSV, and start exploring 🎉

---

## 🗺️ Roadmap

- [ ] Multi-file joins across uploaded datasets
- [ ] Scheduled report generation
- [ ] Shareable read-only dashboard links
- [ ] Additional forecasting models (ARIMA, Prophet-style)

---

## 📄 License

This project is licensed under the [MIT License](LICENSE).

---

<div align="center">

**Built for analysts who'd rather ask a question than write a pivot table.**

⭐ Star this repo if you find it useful!

</div>
