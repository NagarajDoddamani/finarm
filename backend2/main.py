import os

from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr
from pymongo import MongoClient
from jose import jwt
from datetime import datetime, timedelta
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
import certifi
from typing import List
import re
from google import genai
from google.genai import types
import traceback



# Load .env file
load_dotenv()

# ================= CONFIG =================

SECRET_KEY = os.getenv("SECRET_KEY", "finarmor_secret")
ALGORITHM = os.getenv("ALGORITHM", "HS256")
MONGO_URI = os.getenv("MONGO_URI")

if not MONGO_URI:
    raise RuntimeError("MONGO_URI is required. Please set it in your .env file.")

# ================= DB =================

mongo_client = MongoClient(MONGO_URI, tlsCAFile=certifi.where())
db = mongo_client["finarmor"]

users = db["users"]
finance = db["finance"]
queries = db["queries"]


GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
GEMINI_API_VERSION = os.getenv("GEMINI_API_VERSION", "v1beta")
try:
    gemini_client = (
        genai.Client(
            api_key=GEMINI_API_KEY,
            http_options=types.HttpOptions(
                api_version=GEMINI_API_VERSION,
                client_args={"trust_env": False},
            ),
        )
        if GEMINI_API_KEY
        else None
    )
except Exception as e:
    print("GEMINI CLIENT INIT ERROR:", e)
    gemini_client = None

# ================= APP =================

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # 🔥 for development
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ================= AUTH =================

security = HTTPBearer()

def create_token(data: dict):
    data["exp"] = datetime.utcnow() + timedelta(days=1)
    return jwt.encode(data, SECRET_KEY, algorithm=ALGORITHM)

def verify_token(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except:
        raise HTTPException(401, "Invalid token")

# ================= MODELS =================

class UserRegister(BaseModel):
    name: str
    email: EmailStr
    password: str

class Item(BaseModel):
    name: str
    amount: float
    type: str  # fixed / variable

class FinanceData(BaseModel):
    income: List[Item]
    expenses: List[Item]
    savings: List[Item]
    liabilities: List[Item] = []

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class GoogleUser(BaseModel):
    name: str
    email: EmailStr

class UpdateUser(BaseModel):
    name: str | None = None
    age: int | None = None
    employment_type: str | None = None
    location: str | None = None

class FinanceInput(BaseModel):
    income: float
    expenses: float
    savings: float
    debt: float
    emi: float

class QueryInput(BaseModel):
    question: str

# ================= ROOT =================

@app.get("/")
def root():
    return {"message": "FinArmor backend running"}

# ================= AUTH =================

@app.post("/auth/register")
def register(user: UserRegister):

    if users.find_one({"email": user.email}):
        raise HTTPException(400, "User already exists")

    users.insert_one({
        "name": user.name,
        "email": user.email,
        "password": user.password,  # ✅ plain password
        "created_at": datetime.utcnow()
    })

    token = create_token({"email": user.email})

    return {"access_token": token}


@app.post("/auth/login")
def login(user: UserLogin):

    db_user = users.find_one({"email": user.email})

    if not db_user:
        raise HTTPException(400, "User not found")

    if user.password != db_user["password"]:
        raise HTTPException(400, "Invalid password")

    token = create_token({"email": user.email})

    return {"access_token": token}


@app.post("/auth/google")
def google_login(user: GoogleUser):

    db_user = users.find_one({"email": user.email})

    if not db_user:
        users.insert_one({
            "name": user.name,
            "email": user.email,
            "password": None,
            "created_at": datetime.utcnow()
        })

    token = create_token({"email": user.email})

    return {"access_token": token}

# ================= USER =================

@app.get("/user/me")
def get_me(data=Depends(verify_token)):

    user = users.find_one(
        {"email": data["email"]},
        {"_id": 0, "password": 0}
    )

    if not user:
        raise HTTPException(404, "User not found")

    return user


@app.put("/user/update")
def update_user(update: UpdateUser, data=Depends(verify_token)):

    users.update_one(
        {"email": data["email"]},
        {"$set": {k: v for k, v in update.dict().items() if v is not None}}
    )

    return {"message": "updated"}

# ================= FINANCE =================

@app.post("/finance/update")
def update_finance(fin: FinanceInput, data=Depends(verify_token)):

    finance.update_one(
        {"email": data["email"]},
        {
            "$set": {
                "email": data["email"],
                "income": fin.income,
                "expenses": fin.expenses,
                "savings": fin.savings,
                "debt": fin.debt,
                "emi": fin.emi,
                "updated_at": datetime.utcnow()
            }
        },
        upsert=True
    )

    return {"message": "finance updated"}

# ================= QUERY =================

@app.post("/query/ask")
def ask_query(q: QueryInput, data=Depends(verify_token)):

    answer = f"AI Response: {q.question}"

    queries.insert_one({
        "email": data["email"],
        "question": q.question,
        "answer": answer,
        "timestamp": datetime.utcnow()
    })

    return {"answer": answer}

@app.post("/finance/submit")
def submit_finance(data: FinanceData, user=Depends(verify_token)):

    # 🔥 VALIDATION
    if len(data.income) == 0:
        raise HTTPException(400, "At least 1 income required")

    if len(data.expenses) == 0:
        raise HTTPException(400, "At least 1 expense required")

    if len(data.savings) == 0:
        raise HTTPException(400, "At least 1 saving required")

    # ✅ CALCULATE TOTALS
    total_income = sum(float(i.amount) for i in data.income)
    total_expenses = sum(float(i.amount) for i in data.expenses)
    total_savings = sum(float(i.amount) for i in data.savings)
    total_liabilities = sum(float(i.amount) for i in data.liabilities)

    # ✅ STORE IN MONGO
    finance.update_one(
        {"email": user["email"]},
        {
            "$set": {
                "email": user["email"],

                "income": [i.dict() for i in data.income],
                "expenses": [i.dict() for i in data.expenses],
                "savings": [i.dict() for i in data.savings],
                "liabilities": [i.dict() for i in data.liabilities],

                "totals": {
                    "income": total_income,
                    "expenses": total_expenses,
                    "savings": total_savings,
                    "liabilities": total_liabilities,
                },
            }
        },
        upsert=True,
    )

    return {"message": "Finance saved successfully"}

@app.get("/finance/analysis")
def get_analysis(user=Depends(verify_token)):

    f = finance.find_one({"email": user["email"]}) or {}
    totals = f.get("totals") or {}

    # ✅ HANDLE EMPTY
    if not totals and not any(f.get(key) is not None for key in ("income", "expenses", "savings")):
        return {
            "income": 0,
            "expenses": 0,
            "savings": 0,
            "goals": 0,
            "profile_completion": "20%",
            "recommendation": "Complete your profile",
        }

    if totals:
        income = float(totals.get("income", 0) or 0)
        expenses = float(totals.get("expenses", 0) or 0)
        savings = float(totals.get("savings", income - expenses) or 0)
        goals = len(f.get("savings", []))
        profile_completion = "90%"
    else:
        income = float(f.get("income", 0) or 0)
        expenses = float(f.get("expenses", 0) or 0)
        raw_savings = f.get("savings")
        savings = float(raw_savings if raw_savings is not None else max(income - expenses, 0))
        goals = 0
        profile_completion = "80%"

    return {
        "income": income,
        "expenses": expenses,
        "savings": savings,
        "goals": goals,
        "profile_completion": profile_completion,
        "recommendation": "Good" if savings > 0 else "Reduce expenses",
    }

# ==============AI part===========
def extract_user_question(payload: dict) -> str:
    """
    Accept both a raw question and the full prompt produced by the UI.
    """
    raw = (payload.get("question") or payload.get("prompt") or payload.get("query") or "").strip()

    if "User Question:" in raw:
        segment = raw.split("User Question:", 1)[1]
        if "Instructions:" in segment:
            segment = segment.split("Instructions:", 1)[0]
        return segment.strip().strip('"').strip()

    return raw


def extract_requested_amount(question: str, fallback: float) -> float:
    """
    Prefer an explicit amount mentioned by the user, otherwise fall back to the available balance.
    """
    text = question.lower().replace(",", "")

    matches = list(re.finditer(r"(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)(?:\s*(k|m|l|lac|lakh|crore|cr))?", text))
    if not matches:
        return max(float(fallback), 0.0)

    amount = matches[-1].group(1)
    suffix = (matches[-1].group(2) or "").lower()

    value = float(amount)
    if suffix in {"k"}:
        value *= 1_000
    elif suffix in {"m"}:
        value *= 1_000_000
    elif suffix in {"l", "lac", "lakh"}:
        value *= 100_000
    elif suffix in {"crore", "cr"}:
        value *= 10_000_000

    return max(value, 0.0)


def format_currency(amount: float) -> str:
    return f"₹{max(int(round(amount)), 0):,}"


def build_ai_prompt(
    income: float,
    expenses: float,
    savings: float,
    debt: float,
    emi: float,
    user_amount: float,
    user_query: str,
) -> str:
    return f"""
You are a financial decision assistant inside a fintech app called FinArmor.

Your job is NOT to give long explanations.
Your job is to give clear, structured, and actionable financial decisions that are easy to read in under 10 seconds.

Use the user data below to make the decision:
- Monthly Income: {format_currency(income)}
- Monthly Expenses: {format_currency(expenses)}
- Monthly Savings: {format_currency(savings)}
- Debt: {format_currency(debt)}
- EMI: {format_currency(emi)}
- User amount to allocate: {format_currency(user_amount)}

Backend-calculated recommendation from the retrieved profile:
{build_fallback_response(
    income,
    expenses,
    savings,
    debt,
    emi,
    user_amount,
    user_query,
)}

Use these numbers exactly. Do not recalculate or change the split.
If Debt and EMI are both 0, keep Debt / EMI at ₹0 and do not invent a debt burden.

User Question:
"{user_query}"

Always follow this exact output format:

---

🧠 Financial Readiness

Give a short label:

- Not Ready / Needs Stabilization / Ready to Invest

Also give a 1-line reason.

---

💰 Recommended Split (VERY IMPORTANT)

Show exact allocation in clear format:

Emergency Fund: ₹XXXX
Debt / EMI: ₹XXXX
Savings: ₹XXXX
Investment: ₹XXXX

Total must match user amount.

---

⚖️ Risk Level

Low / Moderate / High

+ 1-line explanation

---

📊 Why This Plan (Simple)

Give 2–3 short bullet points explaining logic:

- Based on EMI burden
- Based on low emergency fund
- Based on stable/unstable income

No long paragraphs.

---

🚨 Warning (if needed)

Only if risk exists:

- “Avoid investing aggressively due to high EMI”
- “Build emergency fund first”

---

✅ Next Step

Give ONE clear action:
Example:
“Start with ₹2000 SIP and keep ₹3000 as emergency buffer”

---

RULES:

- No paragraphs longer than 2 lines
- Use bullets and spacing
- Use ₹ values clearly
- No generic advice
- Be specific to user data
- Output must feel like a decision, not a suggestion

---

BAD OUTPUT:
Long paragraph explanations

GOOD OUTPUT:
Clear sections + numbers + short reasoning

---

Your response should look like a clean financial dashboard, not a chat response.
""".strip()


def build_fallback_response(
    income: float,
    expenses: float,
    savings: float,
    debt: float,
    emi: float,
    user_amount: float,
    question: str,
) -> str:
    user_amount = max(int(round(user_amount)), 0)
    debt_pressure = max(debt, 0) + max(emi, 0)
    savings_rate = (savings / income) * 100 if income > 0 else 0

    if user_amount <= 0 or income <= 0:
        readiness = "Not Ready"
        readiness_reason = "No usable amount yet. Stabilize cashflow first."
        emergency = 0
        debt_alloc = 0
        savings_alloc = 0
        investment = 0
        risk = "High"
        risk_explanation = "Cashflow is tight; avoid aggressive investing."
        warning = "Avoid investing aggressively due to high EMI"
        next_step = "Build an emergency fund first."
        why = [
            "Low emergency buffer",
            "Unstable cashflow",
            "High EMI pressure",
        ]
    elif debt_pressure <= 0:
        if savings_rate < 15:
            readiness = "Needs Stabilization"
            readiness_reason = "No EMI burden, but your savings rate is still below target."
            emergency = int(user_amount * 0.3)
            debt_alloc = 0
            savings_alloc = int(user_amount * 0.2)
            investment = max(user_amount - emergency - savings_alloc, 0)
            risk = "Moderate"
            risk_explanation = "No EMI burden, so the focus is on buffer first, then investing."
            warning = "Build emergency fund first"
            next_step = f"Start with {format_currency(investment)} SIP and keep {format_currency(emergency)} as emergency buffer"
            why = [
                "No EMI burden",
                "Savings rate is below target",
                "Emergency buffer needs top-up",
            ]
        else:
            readiness = "Ready to Invest"
            readiness_reason = "No EMI burden and your surplus is healthy."
            emergency = int(user_amount * 0.2)
            debt_alloc = 0
            savings_alloc = int(user_amount * 0.25)
            investment = max(user_amount - emergency - savings_alloc, 0)
            risk = "Low"
            risk_explanation = "No EMI burden, so you can invest with a balanced split."
            warning = ""
            next_step = f"Start with {format_currency(investment)} SIP and keep {format_currency(emergency)} as emergency buffer"
            why = [
                "No EMI burden",
                "Healthy surplus",
                "Room to invest",
            ]
    elif debt_pressure > income * 0.35 or savings_rate < 15:
        readiness = "Needs Stabilization"
        readiness_reason = "Some surplus exists, but debt pressure is still high."
        emergency = int(user_amount * 0.4)
        debt_alloc = int(user_amount * 0.3)
        savings_alloc = int(user_amount * 0.2)
        investment = max(user_amount - emergency - debt_alloc - savings_alloc, 0)
        risk = "Moderate"
        risk_explanation = "Keep the plan conservative until the buffer improves."
        warning = "Build emergency fund first"
        next_step = f"Start with {format_currency(investment)} SIP and keep {format_currency(emergency)} as buffer"
        why = [
            "EMI burden is high",
            "Emergency fund is low",
            "Income is not fully stable",
        ]
    else:
        readiness = "Ready to Invest"
        readiness_reason = "Surplus is stable and debt pressure is manageable."
        emergency = int(user_amount * 0.2)
        debt_alloc = int(user_amount * 0.1 if debt_pressure > 0 else user_amount * 0.05)
        savings_alloc = int(user_amount * 0.25)
        investment = max(user_amount - emergency - debt_alloc - savings_alloc, 0)
        risk = "Low"
        risk_explanation = "You can invest now with a balanced split."
        warning = ""
        next_step = f"Start with {format_currency(investment)} SIP and keep {format_currency(emergency)} as emergency buffer"
        why = [
            "Stable income",
            "Manageable EMI burden",
            "Enough surplus for investing",
        ]

    lines = [
        "🧠 Financial Readiness",
        f"- {readiness}",
        f"- Reason: {readiness_reason}",
        "",
        "💰 Recommended Split",
        f"- Emergency Fund: {format_currency(emergency)}",
        f"- Debt / EMI: {format_currency(debt_alloc)}",
        f"- Savings: {format_currency(savings_alloc)}",
        f"- Investment: {format_currency(investment)}",
        f"- Total: {format_currency(user_amount)}",
        "",
        "⚖️ Risk Level",
        f"- {risk}",
        f"- {risk_explanation}",
        "",
        "📊 Why This Plan",
        *[f"- {item}" for item in why],
    ]

    if warning:
        lines.extend(["", "🚨 Warning", f"- {warning}"])

    lines.extend(["", "✅ Next Step", f"- {next_step}"])

    return "\n".join(lines)


def call_llm(prompt: str):
    if gemini_client is None:
        print("GEMINI ERROR: client unavailable")
        return None

    try:
        response = gemini_client.models.generate_content(
            model=GEMINI_MODEL,
            contents=prompt,
        )

        # ✅ FIX: SAFE RESPONSE EXTRACTION
        if hasattr(response, "text") and response.text:
            return response.text.strip()

        if response.candidates:
            return response.candidates[0].content.parts[0].text.strip()

        print("GEMINI EMPTY RESPONSE")
        return None

    except Exception as e:
        print("GEMINI ERROR:", type(e).__name__, e)
        return None
    
@app.get("/query/history")
def get_history(user=Depends(verify_token)):
    data = list(queries.find({"email": user["email"]}, {"_id": 0}))
    return data

@app.post("/ai/query")
def ai_query(data: dict, user=Depends(verify_token)):
    try:
        user_query = extract_user_question(data)
        if not user_query:
            raise HTTPException(status_code=400, detail="Prompt is required")

        # --- fetch finance safely ---
        f = finance.find_one({"email": user["email"]}) or {}
        totals = f.get("totals") or {}

        if totals:
            income = float(totals.get("income", 0) or 0)
            expenses = float(totals.get("expenses", 0) or 0)
            raw_savings = totals.get("savings")
            savings = float(raw_savings if raw_savings is not None else max(income - expenses, 0))
        else:
            income = float(f.get("income", 0) or 0)
            expenses = float(f.get("expenses", 0) or 0)
            raw_savings = f.get("savings")
            savings = float(raw_savings if raw_savings is not None else max(income - expenses, 0))

        debt = float(f.get("debt", 0) or 0)
        emi = float(f.get("emi", 0) or 0)
        requested_amount = extract_requested_amount(user_query, savings if savings > 0 else 0)

        print("USER QUERY:", user_query)
        print("INCOME:", income, "EXP:", expenses, "SAVE:", savings)

        # --- build prompt ---
        final_prompt = build_ai_prompt(
            income,
            expenses,
            savings,
            debt,
            emi,
            requested_amount,
            user_query,
        )
        print("PROMPT:", final_prompt[:200])

        # --- call LLM ---
        response = call_llm(final_prompt)
        source = "gemini"

        if not response:
            response = build_fallback_response(
                income,
                expenses,
                savings,
                debt,
                emi,
                requested_amount,
                user_query,
            )
            source = "fallback"

        # --- store history (safe) ---
        try:
            queries.insert_one({
                "email": user["email"],
                "question": user_query,
                "answer": response,
                "source": source,
                "created_at": datetime.utcnow(),
            })
        except Exception as db_err:
            print("DB STORE ERROR:", db_err)

        return {"response": response, "answer": response, "source": source}

    except HTTPException as e:
        raise e
    except Exception as e:
        print("AI QUERY ERROR:", e)
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))
