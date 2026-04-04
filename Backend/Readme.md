# ⚙️ FinArmor Backend — AI Financial Intelligence Engine

> **Backend System Manual (Developer-Focused)**
> Designed for scalability, modularity, and AI integration.

---

## 🧠 Purpose

The backend is the **core intelligence layer** of FinArmor.

It is responsible for:

* Processing structured financial data
* Enforcing financial decision rules
* Integrating AI (Gemini) for reasoning
* Generating actionable financial insights

---

## 🏗️ Architecture Overview

```text
Client (React / Flutter)
        ↓
FastAPI (API Layer)
        ↓
-----------------------------------------
| Preprocessing | Rule Engine | AI Layer |
-----------------------------------------
        ↓
Response (JSON for UI/Analytics)
```

---

## 📂 Project Structure

```text
backend/
│
├── app/
│   ├── main.py                  ← Entry point
│
│   ├── routes/                 ← API layer
│   │   └── ai_routes.py
│
│   ├── services/               ← Core logic
│   │   ├── preprocessing.py
│   │   ├── rule_engine.py
│   │   ├── llm_service.py
│   │   ├── sentiment_service.py
│   │   ├── risk_service.py
│   │   ├── advisor_service.py
│
│   ├── models/                 ← Data schemas
│   │   ├── user_model.py
│   │   └── finance_model.py
│
│   ├── utils/
│   │   ├── prompts.py
│   │   └── helpers.py
│
│   ├── config/
│   │   └── settings.py
│
│   └── database/
│       └── mongodb.py
│
├── requirements.txt
└── venv/
```

---

## 🔄 Request Flow

```text
1. Receive request → /ai/analyze
2. Validate input
3. Preprocess financial data
4. Apply rule engine (core decisions)
5. Call AI services (Gemini)
6. Merge outputs
7. Return structured JSON
```

---

## 📌 API CONTRACT

### Endpoint

```text
POST /ai/analyze
```

---

### Request Schema

```json
{
  "user_profile": {
    "user_id": "string",
    "age": 0,
    "employment_type": "string",
    "location": "string"
  },
  "financial_data": {
    "income": [{"type": "salary", "amount": 0}],
    "expenses": [{"type": "rent", "amount": 0}],
    "savings": [{"type": "bank", "amount": 0}]
  },
  "preferences": {
    "risk_profile": "low | medium | high"
  }
}
```

---

### Response Schema

```json
{
  "metrics": {},
  "rule": {},
  "profile": {},
  "risk": {},
  "advice": "string"
}
```

---

## 🧩 Core Modules

---

### 1. Preprocessing (`preprocessing.py`)

**Responsibility:**

* Convert raw financial input → computed metrics

**Outputs:**

* Monthly income
* Monthly expenses
* Surplus
* Ratios

---

### 2. Rule Engine (`rule_engine.py`)

**Core decision system**

Priority:

```text
1. Emergency Fund
2. Debt / EMI
3. Investment
```

**Must remain deterministic (no AI here)**

---

### 3. LLM Service (`llm_service.py`)

**Handles Gemini API calls**

Used for:

* Reasoning
* Text generation
* JSON interpretation

---

### 4. Sentiment Service (`sentiment_service.py`)

**Role 1**

Analyzes:

* Risk attitude
* Spending behavior
* Financial awareness

---

### 5. Risk Service (`risk_service.py`)

**Computes:**

* Risk score (0–100)
* Risk classification

---

### 6. Advisor Service (`advisor_service.py`)

**Role 2**

Generates:

* Final financial advice
* Explanation layer

---

### 7. Prompts (`utils/prompts.py`)

**Centralized prompt definitions**

Rules:

* No inline prompts in services
* All prompts defined here

---

## ⚠️ Design Rules (MANDATORY)

```text
1. Rule engine handles logic (NOT AI)
2. AI only for reasoning + explanation
3. All outputs must be JSON structured
4. Services must be independent
5. No business logic inside routes
```

---

## 🔐 Environment Setup

### 1. Create venv

```bash
python -m venv venv
venv\Scripts\activate
```

---

### 2. Install dependencies

```bash
pip install -r requirements.txt
```

---

### 3. Add Gemini API key

`config/settings.py`

```python
GEMINI_API_KEY = "your_api_key"
```

---

### 4. Run server

```bash
uvicorn app.main:app --reload
```

---

## 🧪 Testing

Open:

```text
http://127.0.0.1:8000/docs
```

Test:

```text
POST /ai/analyze
```

---

## 📊 Data Handling Strategy

* Input → structured JSON
* Processing → in-memory
* Storage → MongoDB (optional layer)

---

## 🧠 AI Integration Strategy

```text
Input → Prompt → Gemini → JSON Output
```

---

## 🚀 Scaling Plan

* Add ML models (risk prediction)
* Integrate RAG (real-time data)
* Cache LLM responses
* Async processing for performance

---

## ❗ Common Mistakes

```text
❌ Using AI for core logic
❌ Mixing business logic in routes
❌ Hardcoding prompts in services
❌ Ignoring structured output
```

---

## ✅ Best Practices

```text
✔ Keep services modular
✔ Validate all inputs
✔ Log AI responses
✔ Use prompt templates
✔ Maintain deterministic rules
```

---

## 🔮 Future Extensions

* PDF parser (bank statement → JSON)
* Credit score integration
* Investment simulation engine
* Real-time market data (RAG)

---

## 🏁 Summary

```text
FastAPI → API Layer
Services → Logic + AI
Rule Engine → Decision core
Gemini → Reasoning layer
```

---

> **Backend = Brain of FinArmor**
> Structured. Modular. Intelligent.
