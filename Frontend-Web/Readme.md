# 🌐 FinArmor Web Frontend — React System Manual

> **Frontend Architecture Guide (React Developer Focused)**
> Designed for scalability, clean UI/UX, and seamless backend integration.

---

## 🎯 Purpose

The React frontend is responsible for:

* Collecting user data (basic + financial)
* Providing smooth multi-step UI experience
* Visualizing analytics (charts, insights)
* Communicating with FastAPI backend (`/ai/analyze`)

---

## 🏗️ Architecture Overview

```text
User → React UI → API Service → FastAPI Backend → Response → UI Update
```

---

## 📂 Project Structure

```text
frontend-web/
│
├── src/
│   ├── components/         ← Reusable UI
│   │   ├── ProgressBar.jsx
│   │   ├── InputField.jsx
│   │   ├── DynamicList.jsx
│   │
│   ├── pages/              ← Screens
│   │   ├── Welcome.jsx
│   │   ├── Register.jsx
│   │   ├── FinancialForm.jsx
│   │   ├── Dashboard.jsx
│
│   ├── services/
│   │   └── api.js          ← Backend calls
│
│   ├── context/
│   │   └── AppContext.jsx  ← Global state
│
│   ├── utils/
│   │   └── helpers.js
│
│   ├── App.js
│   └── index.js
│
├── package.json
└── public/
```

---

## 🔄 Application Flow

```text
Welcome Page
   ↓
Register (Basic Info)
   ↓
Financial Form (Dynamic Inputs + PDF Upload)
   ↓
API Call → /ai/analyze
   ↓
Dashboard (Analytics + AI Insights)
```

---

## 📌 Core Pages

---

### 1. Welcome Page

* App intro
* CTA: “Get Started”

---

### 2. Register Page

Collect:

* Name
* Email
* Age
* Gender
* Employment
* Location

---

### 3. Financial Form Page

Features:

* Dynamic inputs:

  * Income []
  * Expenses []
  * Savings []
* “+ Add” functionality
* PDF Upload (bank statement)

---

### 4. Dashboard Page

Displays:

* AI insights
* Risk score
* Financial health
* Charts

---

## 🧩 Key Components

---

### 🔹 Progress Bar

Tracks step completion (0–100%)

---

### 🔹 Dynamic List Component

Reusable for:

```js
income[]
expenses[]
savings[]
```

---

### 🔹 API Service

## `src/services/api.js`

```javascript
import axios from "axios";

const BASE_URL = "http://127.0.0.1:8000";

export const analyzeData = async (data) => {
  const res = await axios.post(`${BASE_URL}/ai/analyze`, data);
  return res.data;
};
```

---

### 🔹 Global State (Context API)

## `context/AppContext.jsx`

```javascript
import { createContext, useState } from "react";

export const AppContext = createContext();

export const AppProvider = ({ children }) => {
  const [user, setUser] = useState({});
  const [financial, setFinancial] = useState({});
  const [result, setResult] = useState(null);

  return (
    <AppContext.Provider value={{ user, setUser, financial, setFinancial, result, setResult }}>
      {children}
    </AppContext.Provider>
  );
};
```

---

## 📊 Dashboard Visualization

Use:

```bash
npm install recharts
```

Example:

* Pie Chart → Income vs Expense
* Bar Chart → Savings

---

## ⚠️ API CONTRACT

### Endpoint

```text
POST /ai/analyze
```

---

### Request

```json
{
  "user_profile": {...},
  "financial_data": {...},
  "preferences": {...}
}
```

---

### Response

```json
{
  "metrics": {...},
  "rule": {...},
  "profile": {...},
  "risk": {...},
  "advice": "..."
}
```

---

## 🎨 UI/UX DESIGN PRINCIPLES

* Dark theme (fintech style)
* Clean cards & spacing
* Minimal inputs per screen
* Step-based navigation
* Data-first visualization

---

## 🛠️ Recommended Libraries

```bash
npm install axios
npm install recharts
npm install react-router-dom
npm install framer-motion
```

---

## 🚀 Setup

```bash
npx create-react-app frontend-web
cd frontend-web
npm install
npm start
```

---

## 🔐 Best Practices

```text
✔ Keep components reusable
✔ Separate UI and logic
✔ Use context for global state
✔ Handle API errors properly
✔ Validate inputs before sending
```

---

## ❗ Common Mistakes

```text
❌ Hardcoding API URLs everywhere
❌ Mixing UI with business logic
❌ Not handling loading states
❌ Sending unstructured data
```

---

## 🔮 Future Enhancements

* PDF parsing preview UI
* AI chat assistant
* Real-time notifications
* Multi-language support

---

## 🏁 Summary

```text
React = UI Layer
API Service = Communication
Backend = Brain
```

---

> **Frontend = Face of FinArmor**
> Fast. Clean. Intelligent UX.
