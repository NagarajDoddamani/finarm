import os
import re
import uuid
import json
import logging
import traceback
from pathlib import Path
from datetime import datetime, timedelta
from typing import List, Optional

import certifi
import pdfplumber
from bson import ObjectId
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Depends, UploadFile, File, Form, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from google import genai
from google.genai import types
from jose import jwt
from passlib.context import CryptContext
from pydantic import BaseModel, EmailStr
from pymongo import MongoClient

# ================= LOGGING =================

logging.basicConfig(level=logging.INFO, format="%(asctime)s | %(levelname)-8s | %(message)s")
logger = logging.getLogger(__name__)

# ================= CONFIG =================

load_dotenv()

SECRET_KEY        = os.getenv("SECRET_KEY", "finarmor_secret")
ALGORITHM         = os.getenv("ALGORITHM", "HS256")
MONGO_URI         = os.getenv("MONGO_URI") or os.getenv("MONGO_URL")
GEMINI_API_KEY    = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL      = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
GEMINI_API_VERSION = os.getenv("GEMINI_API_VERSION", "v1beta")
UPLOAD_DIR        = os.getenv("UPLOAD_DIR", "uploads")
MAX_FILE_MB       = int(os.getenv("MAX_FILE_MB", "20"))

if not MONGO_URI:
    raise RuntimeError("MONGO_URI (or MONGO_URL) is required in your .env file.")

# ================= GEMINI SETUP =================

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
    if gemini_client:
        logger.info("Gemini AI configured successfully.")
    else:
        logger.warning("GEMINI_API_KEY not set — AI responses will use fallback only.")
except Exception as e:
    logger.error("GEMINI CLIENT INIT ERROR: %s", e)
    gemini_client = None

# ================= DATABASE =================

_mongo_client = MongoClient(MONGO_URI, tlsCAFile=certifi.where())
_db           = _mongo_client["finarmor"]

users_col     = _db["users"]
finance_col   = _db["finance"]
queries_col   = _db["queries"]
loans_col     = _db["loans"]
invest_col    = _db["investments"]
snapshot_col  = _db["snapshots"]

# ================= AUTH HELPERS =================

_pwd    = CryptContext(schemes=["bcrypt"], deprecated="auto")
_bearer = HTTPBearer()


def hash_pw(plain: str) -> str:
    return _pwd.hash(plain)


def verify_pw(plain: str, hashed: str) -> bool:
    return _pwd.verify(plain, hashed)


def create_token(email: str) -> str:
    payload = {"email": email, "exp": datetime.utcnow() + timedelta(days=1)}
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def verify_token(creds: HTTPAuthorizationCredentials = Depends(_bearer)) -> dict:
    try:
        return jwt.decode(creds.credentials, SECRET_KEY, algorithms=[ALGORITHM])
    except Exception:
        raise HTTPException(401, "Invalid or expired token")


def get_user(data: dict = Depends(verify_token)) -> dict:
    user = users_col.find_one({"email": data["email"]})
    if not user:
        raise HTTPException(404, "User not found")
    return user


def _serialize(doc: dict) -> dict:
    doc["id"] = str(doc.pop("_id"))
    return doc

# ================= PDF HELPERS =================


def extract_text_from_pdf(file_path: str) -> str:
    text = ""
    try:
        with pdfplumber.open(file_path) as pdf:
            for page in pdf.pages:
                page_text = page.extract_text()
                if page_text:
                    text += page_text + "\n"
    except Exception as e:
        logger.error("PDF text extraction failed: %s", e)
    return text


def parse_financial_data_from_text(text: str, document_type: str) -> dict:
    if gemini_client and text.strip():
        try:
            prompt = f"""
You are a financial data extractor. Extract financial data from this {document_type} document text.
Return ONLY a valid JSON object with these exact keys:
{{
  "monthly_income": <number or null>,
  "monthly_expenses": <number or null>,
  "total_balance": <number or null>,
  "total_credits": <number or null>,
  "total_debits": <number or null>,
  "credit_score": <number or null>,
  "tax_paid": <number or null>,
  "annual_income": <number or null>
}}
Use null for any values not found. Do not include any explanation, just the JSON.

Document text:
{text[:3000]}
"""
            response = gemini_client.models.generate_content(
                model=GEMINI_MODEL,
                contents=prompt,
            )
            raw = response.text.strip()
            raw = re.sub(r"```json|```", "", raw).strip()
            return json.loads(raw)
        except Exception as e:
            logger.error("Gemini PDF parsing failed: %s", e)

    # Fallback: basic regex extraction
    data = {}
    patterns = {
        "total_balance":  r"(?:balance|closing balance)[^\d]*(\d[\d,\.]+)",
        "total_credits":  r"(?:total credit|credits)[^\d]*(\d[\d,\.]+)",
        "total_debits":   r"(?:total debit|debits)[^\d]*(\d[\d,\.]+)",
        "credit_score":   r"(?:cibil|credit score)[^\d]*(\d{3})",
        "tax_paid":       r"(?:tax paid|tds)[^\d]*(\d[\d,\.]+)",
        "annual_income":  r"(?:gross total income|total income)[^\d]*(\d[\d,\.]+)",
    }
    for key, pattern in patterns.items():
        match = re.search(pattern, text, re.IGNORECASE)
        if match:
            try:
                data[key] = float(match.group(1).replace(",", ""))
            except Exception:
                pass
    return data

# ================= AI HELPERS =================


def format_currency(amount: float) -> str:
    return f"₹{max(int(round(amount)), 0):,}"


def extract_user_question(payload: dict) -> str:
    raw = (payload.get("question") or payload.get("prompt") or payload.get("query") or "").strip()
    if "User Question:" in raw:
        segment = raw.split("User Question:", 1)[1]
        if "Instructions:" in segment:
            segment = segment.split("Instructions:", 1)[0]
        return segment.strip().strip('"').strip()
    return raw


def extract_requested_amount(question: str, fallback: float) -> float:
    text = question.lower().replace(",", "")
    matches = list(re.finditer(
        r"(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)(?:\s*(k|m|l|lac|lakh|crore|cr))?", text
    ))
    if not matches:
        return max(float(fallback), 0.0)

    amount = matches[-1].group(1)
    suffix = (matches[-1].group(2) or "").lower()
    value  = float(amount)

    multipliers = {"k": 1_000, "m": 1_000_000, "l": 100_000,
                   "lac": 100_000, "lakh": 100_000, "crore": 10_000_000, "cr": 10_000_000}
    value *= multipliers.get(suffix, 1)
    return max(value, 0.0)


def build_fallback_response(
    income: float, expenses: float, savings: float,
    debt: float, emi: float, user_amount: float, question: str,
) -> str:
    user_amount   = max(int(round(user_amount)), 0)
    debt_pressure = max(debt, 0) + max(emi, 0)
    savings_rate  = (savings / income * 100) if income > 0 else 0

    if user_amount <= 0 or income <= 0:
        readiness        = "Not Ready"
        readiness_reason = "No usable amount yet. Stabilize cashflow first."
        emergency = debt_alloc = savings_alloc = investment = 0
        risk             = "High"
        risk_explanation = "Cashflow is tight; avoid aggressive investing."
        warning          = "Avoid investing aggressively due to high EMI"
        next_step        = "Build an emergency fund first."
        why              = ["Low emergency buffer", "Unstable cashflow", "High EMI pressure"]
    elif debt_pressure <= 0:
        if savings_rate < 15:
            readiness        = "Needs Stabilization"
            readiness_reason = "No EMI burden, but your savings rate is still below target."
            emergency    = int(user_amount * 0.3)
            debt_alloc   = 0
            savings_alloc = int(user_amount * 0.2)
            investment   = max(user_amount - emergency - savings_alloc, 0)
            risk         = "Moderate"
            risk_explanation = "No EMI burden, so the focus is on buffer first, then investing."
            warning      = "Build emergency fund first"
            next_step    = f"Start with {format_currency(investment)} SIP and keep {format_currency(emergency)} as emergency buffer"
            why          = ["No EMI burden", "Savings rate is below target", "Emergency buffer needs top-up"]
        else:
            readiness        = "Ready to Invest"
            readiness_reason = "No EMI burden and your surplus is healthy."
            emergency    = int(user_amount * 0.2)
            debt_alloc   = 0
            savings_alloc = int(user_amount * 0.25)
            investment   = max(user_amount - emergency - savings_alloc, 0)
            risk         = "Low"
            risk_explanation = "No EMI burden, so you can invest with a balanced split."
            warning      = ""
            next_step    = f"Start with {format_currency(investment)} SIP and keep {format_currency(emergency)} as emergency buffer"
            why          = ["No EMI burden", "Healthy surplus", "Room to invest"]
    elif debt_pressure > income * 0.35 or savings_rate < 15:
        readiness        = "Needs Stabilization"
        readiness_reason = "Some surplus exists, but debt pressure is still high."
        emergency    = int(user_amount * 0.4)
        debt_alloc   = int(user_amount * 0.3)
        savings_alloc = int(user_amount * 0.2)
        investment   = max(user_amount - emergency - debt_alloc - savings_alloc, 0)
        risk         = "Moderate"
        risk_explanation = "Keep the plan conservative until the buffer improves."
        warning      = "Build emergency fund first"
        next_step    = f"Start with {format_currency(investment)} SIP and keep {format_currency(emergency)} as buffer"
        why          = ["EMI burden is high", "Emergency fund is low", "Income is not fully stable"]
    else:
        readiness        = "Ready to Invest"
        readiness_reason = "Surplus is stable and debt pressure is manageable."
        emergency    = int(user_amount * 0.2)
        debt_alloc   = int(user_amount * (0.1 if debt_pressure > 0 else 0.05))
        savings_alloc = int(user_amount * 0.25)
        investment   = max(user_amount - emergency - debt_alloc - savings_alloc, 0)
        risk         = "Low"
        risk_explanation = "You can invest now with a balanced split."
        warning      = ""
        next_step    = f"Start with {format_currency(investment)} SIP and keep {format_currency(emergency)} as emergency buffer"
        why          = ["Stable income", "Manageable EMI burden", "Enough surplus for investing"]

    lines = [
        "🧠 Financial Readiness",
        f"- {readiness}",
        f"- Reason: {readiness_reason}",
        "",
        "💰 Recommended Split",
        f"- Emergency Fund: {format_currency(emergency)}",
        f"- Debt / EMI:     {format_currency(debt_alloc)}",
        f"- Savings:        {format_currency(savings_alloc)}",
        f"- Investment:     {format_currency(investment)}",
        f"- Total:          {format_currency(user_amount)}",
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


def build_ai_prompt(
    income: float, expenses: float, savings: float,
    debt: float, emi: float, user_amount: float, user_query: str,
) -> str:
    fallback = build_fallback_response(income, expenses, savings, debt, emi, user_amount, user_query)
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
{fallback}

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

Low / Moderate / High + 1-line explanation

---

📊 Why This Plan (Simple)

Give 2–3 short bullet points explaining logic.

---

🚨 Warning (if needed)

Only if risk exists.

---

✅ Next Step

Give ONE clear action.

---

RULES:
- No paragraphs longer than 2 lines
- Use bullets and spacing
- Use ₹ values clearly
- No generic advice — be specific to user data
- Output must feel like a decision, not a suggestion
""".strip()


def call_llm(prompt: str) -> Optional[str]:
    if gemini_client is None:
        return None
    try:
        response = gemini_client.models.generate_content(
            model=GEMINI_MODEL,
            contents=prompt,
        )
        if hasattr(response, "text") and response.text:
            return response.text.strip()
        if response.candidates:
            return response.candidates[0].content.parts[0].text.strip()
        logger.warning("Gemini returned an empty response.")
        return None
    except Exception as e:
        logger.error("GEMINI ERROR: %s %s", type(e).__name__, e)
        return None


def ask_gemini(question: str, finance_data: dict) -> str:
    if not gemini_client:
        return "AI is not configured. Please set GEMINI_API_KEY in your .env file."
    try:
        context = f"""
You are FinArmor, a personal financial advisor AI for Indian users.
Here is the user's current financial profile:
- Monthly Income: ₹{finance_data.get('income', 'unknown')}
- Monthly Expenses: ₹{finance_data.get('expenses', 'unknown')}
- Monthly Savings: ₹{finance_data.get('savings', 'unknown')}
- Debt/Liabilities: ₹{finance_data.get('debt', 'unknown')}

Based on this profile, answer the following question in a helpful, concise, and practical way.
Focus on Indian investment options (SIP, PPF, FD, NPS, mutual funds, etc.) where relevant.
Keep the answer under 200 words.

User question: {question}
"""
        response = gemini_client.models.generate_content(model=GEMINI_MODEL, contents=context)
        return response.text.strip()
    except Exception as e:
        logger.error("Gemini query failed: %s", e)
        return f"AI temporarily unavailable. Please try again. Error: {str(e)}"

# ================= PYDANTIC MODELS =================


class UserRegister(BaseModel):
    name: str
    email: EmailStr
    password: str


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class GoogleUser(BaseModel):
    name: str
    email: EmailStr


class UpdateUser(BaseModel):
    name: Optional[str] = None
    age: Optional[int] = None
    employment_type: Optional[str] = None
    location: Optional[str] = None


class FinanceInput(BaseModel):
    income: float
    expenses: float
    savings: float
    debt: float
    emi: float


class FinanceItem(BaseModel):
    name: str
    amount: float
    type: str  # fixed / variable


class FinanceData(BaseModel):
    income: List[FinanceItem]
    expenses: List[FinanceItem]
    savings: List[FinanceItem]
    liabilities: List[FinanceItem] = []


class QueryInput(BaseModel):
    question: str


class LoanCreate(BaseModel):
    loan_type: str
    lender: str
    principal_amount: float
    outstanding_amount: float
    emi_amount: float
    interest_rate: float
    tenure_months: int
    start_date: Optional[str] = None
    status: str = "active"


class LoanUpdate(BaseModel):
    loan_type: Optional[str] = None
    lender: Optional[str] = None
    principal_amount: Optional[float] = None
    outstanding_amount: Optional[float] = None
    emi_amount: Optional[float] = None
    interest_rate: Optional[float] = None
    tenure_months: Optional[int] = None
    start_date: Optional[str] = None
    status: Optional[str] = None


class InvestmentCreate(BaseModel):
    asset_name: str
    investment_type: str
    invested_amount: float
    current_value: float
    returns_percent: Optional[float] = 0.0
    status: str = "active"
    referral_link: Optional[str] = None


class InvestmentUpdate(BaseModel):
    asset_name: Optional[str] = None
    investment_type: Optional[str] = None
    invested_amount: Optional[float] = None
    current_value: Optional[float] = None
    returns_percent: Optional[float] = None
    status: Optional[str] = None
    referral_link: Optional[str] = None

# ================= APP =================

app = FastAPI(
    title="FinArmor API",
    version="2.0.0",
    description="Unified FinArmor Backend — MongoDB, JWT, Gemini AI, Loans, Investments, PDF",
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # tighten to specific origins in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

Path(UPLOAD_DIR).mkdir(parents=True, exist_ok=True)

# ================= SYSTEM =================


@app.get("/", tags=["System"])
def root():
    return {"app": "FinArmor", "version": "2.0.0", "docs": "/docs"}


@app.get("/health", tags=["System"])
def health():
    return {"status": "ok"}

# ================= AUTH =================


@app.post("/auth/register", tags=["Auth"])
def register(user: UserRegister):
    if users_col.find_one({"email": user.email}):
        raise HTTPException(400, "User already exists")
    users_col.insert_one({
        "name": user.name,
        "email": user.email,
        "password": hash_pw(user.password),
        "age": None,
        "employment_type": None,
        "location": None,
        "created_at": datetime.utcnow(),
    })
    return {"access_token": create_token(user.email)}


@app.post("/auth/login", tags=["Auth"])
def login(user: UserLogin):
    db_user = users_col.find_one({"email": user.email})
    if not db_user:
        raise HTTPException(400, "User not found")

    stored_pw = db_user.get("password", "")
    if stored_pw == "google_oauth":
        raise HTTPException(400, "This account uses Google login. Please use /auth/google.")

    # Support legacy plain-text passwords (auto-upgrade to bcrypt on first login)
    try:
        pw_valid = verify_pw(user.password, stored_pw)
    except Exception:
        pw_valid = (user.password == stored_pw)
        if pw_valid:
            users_col.update_one(
                {"email": user.email},
                {"$set": {"password": hash_pw(user.password)}}
            )

    if not pw_valid:
        raise HTTPException(400, "Invalid password")
    return {"access_token": create_token(user.email)}


@app.post("/auth/google", tags=["Auth"])
def google_login(user: GoogleUser):
    if not users_col.find_one({"email": user.email}):
        users_col.insert_one({
            "name": user.name,
            "email": user.email,
            "password": "google_oauth",
            "age": None,
            "employment_type": None,
            "location": None,
            "created_at": datetime.utcnow(),
        })
    return {"access_token": create_token(user.email)}

# ================= USER =================


@app.get("/user/me", tags=["User"])
def get_me(current_user: dict = Depends(get_user)):
    return {
        "name": current_user.get("name"),
        "email": current_user.get("email"),
        "age": current_user.get("age"),
        "employment_type": current_user.get("employment_type"),
        "location": current_user.get("location"),
    }


@app.put("/user/update", tags=["User"])
def update_user(update: UpdateUser, current_user: dict = Depends(get_user)):
    fields = {k: v for k, v in update.dict().items() if v is not None}
    if fields:
        users_col.update_one({"email": current_user["email"]}, {"$set": fields})
    return {"message": "updated"}

# ================= FINANCE =================


@app.post("/finance/update", tags=["Finance"])
def update_finance(fin: FinanceInput, current_user: dict = Depends(get_user)):
    finance_col.update_one(
        {"email": current_user["email"]},
        {"$set": {
            "email":      current_user["email"],
            "income":     fin.income,
            "expenses":   fin.expenses,
            "savings":    fin.savings,
            "debt":       fin.debt,
            "emi":        fin.emi,
            "updated_at": datetime.utcnow(),
        }},
        upsert=True,
    )
    return {"message": "finance updated"}


@app.post("/finance/submit", tags=["Finance"])
def submit_finance(data: FinanceData, current_user: dict = Depends(get_user)):
    if not data.income:   raise HTTPException(400, "At least 1 income required")
    if not data.expenses: raise HTTPException(400, "At least 1 expense required")
    if not data.savings:  raise HTTPException(400, "At least 1 saving required")

    total_income      = sum(i.amount for i in data.income)
    total_expenses    = sum(i.amount for i in data.expenses)
    total_savings     = sum(i.amount for i in data.savings)
    total_liabilities = sum(i.amount for i in data.liabilities)

    finance_col.update_one(
        {"email": current_user["email"]},
        {"$set": {
            "email":       current_user["email"],
            "income":      [i.dict() for i in data.income],
            "expenses":    [i.dict() for i in data.expenses],
            "savings":     [i.dict() for i in data.savings],
            "liabilities": [i.dict() for i in data.liabilities],
            "totals": {
                "income":      total_income,
                "expenses":    total_expenses,
                "savings":     total_savings,
                "liabilities": total_liabilities,
            },
            "updated_at": datetime.utcnow(),
        }},
        upsert=True,
    )
    return {"message": "Finance data saved"}


@app.get("/finance/analysis", tags=["Finance"])
def get_analysis(current_user: dict = Depends(get_user)):
    f = finance_col.find_one({"email": current_user["email"]})
    if not f:
        return {
            "income": 0, "expenses": 0, "savings": 0, "goals": 0,
            "profile_completion": "20%", "recommendation": "Add financial data",
        }

    if "totals" in f:
        income   = float(f["totals"].get("income", 0) or 0)
        expenses = float(f["totals"].get("expenses", 0) or 0)
        goals    = len(f.get("savings", []))
    else:
        income   = float(f.get("income", 0) or 0)
        expenses = float(f.get("expenses", 0) or 0)
        goals    = 1

    savings = income - expenses
    filled  = sum(1 for k in ["name", "age", "employment_type", "location"] if current_user.get(k))
    return {
        "income":             round(income, 2),
        "expenses":           round(expenses, 2),
        "savings":            round(savings, 2),
        "goals":              goals,
        "profile_completion": f"{int(filled / 4 * 100)}%",
        "recommendation":     "Good balance" if savings >= 0 else "Expenses exceed income — cut back",
    }

# ================= LOANS =================


@app.get("/loans", tags=["Loans"])
def list_loans(current_user: dict = Depends(get_user)):
    return [_serialize(l) for l in loans_col.find({"email": current_user["email"]})]


@app.get("/loans/summary", tags=["Loans"])
def loan_summary(current_user: dict = Depends(get_user)):
    loans             = list(loans_col.find({"email": current_user["email"], "status": "active"}))
    total_outstanding = sum(l.get("outstanding_amount", 0) for l in loans)
    total_emi         = sum(l.get("emi_amount", 0) for l in loans)
    by_type: dict     = {}
    for l in loans:
        e = by_type.setdefault(l.get("loan_type", "other"),
                               {"count": 0, "outstanding": 0.0, "monthly_emi": 0.0})
        e["count"]       += 1
        e["outstanding"] += l.get("outstanding_amount", 0)
        e["monthly_emi"] += l.get("emi_amount", 0)
    return {
        "total_active_loans":     len(loans),
        "total_outstanding_inr":  round(total_outstanding, 2),
        "total_monthly_emi_inr":  round(total_emi, 2),
        "breakdown_by_type":      by_type,
    }


@app.post("/loans", tags=["Loans"], status_code=201)
def create_loan(payload: LoanCreate, current_user: dict = Depends(get_user)):
    doc    = {**payload.dict(), "email": current_user["email"], "created_at": datetime.utcnow()}
    result = loans_col.insert_one(doc)
    return _serialize(loans_col.find_one({"_id": result.inserted_id}))


@app.get("/loans/{loan_id}", tags=["Loans"])
def get_loan(loan_id: str, current_user: dict = Depends(get_user)):
    loan = loans_col.find_one({"_id": ObjectId(loan_id), "email": current_user["email"]})
    if not loan:
        raise HTTPException(404, "Loan not found")
    return _serialize(loan)


@app.put("/loans/{loan_id}", tags=["Loans"])
def replace_loan(loan_id: str, payload: LoanCreate, current_user: dict = Depends(get_user)):
    loans_col.update_one(
        {"_id": ObjectId(loan_id), "email": current_user["email"]},
        {"$set": payload.dict()},
    )
    return _serialize(loans_col.find_one({"_id": ObjectId(loan_id)}))


@app.patch("/loans/{loan_id}", tags=["Loans"])
def patch_loan(loan_id: str, payload: LoanUpdate, current_user: dict = Depends(get_user)):
    updates = {k: v for k, v in payload.dict().items() if v is not None}
    if updates:
        loans_col.update_one(
            {"_id": ObjectId(loan_id), "email": current_user["email"]},
            {"$set": updates},
        )
    return _serialize(loans_col.find_one({"_id": ObjectId(loan_id)}))


@app.delete("/loans/{loan_id}", tags=["Loans"], status_code=204)
def delete_loan(loan_id: str, current_user: dict = Depends(get_user)):
    loans_col.delete_one({"_id": ObjectId(loan_id), "email": current_user["email"]})

# ================= INVESTMENTS =================


@app.get("/investments", tags=["Investments"])
def list_investments(current_user: dict = Depends(get_user)):
    return [_serialize(i) for i in invest_col.find({"email": current_user["email"]})]


@app.get("/investments/referrals", tags=["Investments"])
def get_referrals(current_user: dict = Depends(get_user)):
    items = invest_col.find({
        "email": current_user["email"],
        "status": "active",
        "referral_link": {"$ne": None},
    })
    return [_serialize(i) for i in items]


@app.get("/investments/summary", tags=["Investments"])
def investment_summary(current_user: dict = Depends(get_user)):
    invs   = list(invest_col.find({"email": current_user["email"], "status": "active"}))
    t_inv  = sum(i.get("invested_amount", 0) for i in invs)
    t_cur  = sum(i.get("current_value", 0) for i in invs)
    gl     = t_cur - t_inv
    gl_pct = (gl / t_inv * 100) if t_inv else 0.0
    by_type: dict = {}
    for i in invs:
        e = by_type.setdefault(i.get("investment_type", "other"),
                               {"count": 0, "invested": 0.0, "current_value": 0.0})
        e["count"]         += 1
        e["invested"]      += i.get("invested_amount", 0)
        e["current_value"] += i.get("current_value", 0)
    return {
        "total_active_investments":  len(invs),
        "total_invested_inr":        round(t_inv, 2),
        "total_current_value_inr":   round(t_cur, 2),
        "total_gain_loss_inr":       round(gl, 2),
        "total_gain_loss_percent":   round(gl_pct, 2),
        "breakdown_by_type":         by_type,
    }


@app.post("/investments", tags=["Investments"], status_code=201)
def create_investment(payload: InvestmentCreate, current_user: dict = Depends(get_user)):
    doc    = {**payload.dict(), "email": current_user["email"], "created_at": datetime.utcnow()}
    result = invest_col.insert_one(doc)
    return _serialize(invest_col.find_one({"_id": result.inserted_id}))


@app.get("/investments/{inv_id}", tags=["Investments"])
def get_investment(inv_id: str, current_user: dict = Depends(get_user)):
    inv = invest_col.find_one({"_id": ObjectId(inv_id), "email": current_user["email"]})
    if not inv:
        raise HTTPException(404, "Investment not found")
    return _serialize(inv)


@app.put("/investments/{inv_id}", tags=["Investments"])
def replace_investment(inv_id: str, payload: InvestmentCreate, current_user: dict = Depends(get_user)):
    invest_col.update_one(
        {"_id": ObjectId(inv_id), "email": current_user["email"]},
        {"$set": payload.dict()},
    )
    return _serialize(invest_col.find_one({"_id": ObjectId(inv_id)}))


@app.patch("/investments/{inv_id}", tags=["Investments"])
def patch_investment(inv_id: str, payload: InvestmentUpdate, current_user: dict = Depends(get_user)):
    updates = {k: v for k, v in payload.dict().items() if v is not None}
    if updates:
        invest_col.update_one(
            {"_id": ObjectId(inv_id), "email": current_user["email"]},
            {"$set": updates},
        )
    return _serialize(invest_col.find_one({"_id": ObjectId(inv_id)}))


@app.delete("/investments/{inv_id}", tags=["Investments"], status_code=204)
def delete_investment(inv_id: str, current_user: dict = Depends(get_user)):
    invest_col.delete_one({"_id": ObjectId(inv_id), "email": current_user["email"]})

# ================= QUERY / AI =================


@app.post("/query/ask", tags=["Query"])
def ask_query(q: QueryInput, current_user: dict = Depends(get_user)):
    f = finance_col.find_one({"email": current_user["email"]})
    finance_context = {}
    if f:
        if "totals" in f:
            income   = f["totals"].get("income", 0)
            expenses = f["totals"].get("expenses", 0)
            debt     = f["totals"].get("liabilities", 0)
        else:
            income   = f.get("income", 0)
            expenses = f.get("expenses", 0)
            debt     = f.get("debt", 0)
        finance_context = {
            "income":   income,
            "expenses": expenses,
            "savings":  income - expenses,
            "debt":     debt,
        }

    answer = ask_gemini(q.question, finance_context)
    queries_col.insert_one({
        "email":     current_user["email"],
        "question":  q.question,
        "answer":    answer,
        "timestamp": datetime.utcnow(),
    })
    return {"answer": answer}


@app.get("/query/history", tags=["Query"])
def query_history(current_user: dict = Depends(get_user)):
    return list(queries_col.find({"email": current_user["email"]}, {"_id": 0}))


@app.post("/ai/query", tags=["AI"])
def ai_query(data: dict, current_user: dict = Depends(get_user)):
    try:
        user_query = extract_user_question(data)
        if not user_query:
            raise HTTPException(status_code=400, detail="Prompt is required")

        f      = finance_col.find_one({"email": current_user["email"]}) or {}
        totals = f.get("totals") or {}

        if totals:
            income   = float(totals.get("income", 0) or 0)
            expenses = float(totals.get("expenses", 0) or 0)
            raw_sav  = totals.get("savings")
            savings  = float(raw_sav if raw_sav is not None else max(income - expenses, 0))
        else:
            income   = float(f.get("income", 0) or 0)
            expenses = float(f.get("expenses", 0) or 0)
            raw_sav  = f.get("savings")
            savings  = float(raw_sav if raw_sav is not None else max(income - expenses, 0))

        debt  = float(f.get("debt", 0) or 0)
        emi   = float(f.get("emi", 0) or 0)
        requested_amount = extract_requested_amount(user_query, savings if savings > 0 else 0)

        logger.info("AI QUERY | user=%s | income=%.0f | exp=%.0f | save=%.0f",
                    current_user["email"], income, expenses, savings)

        final_prompt = build_ai_prompt(income, expenses, savings, debt, emi, requested_amount, user_query)
        response     = call_llm(final_prompt)
        source       = "gemini"

        if not response:
            response = build_fallback_response(income, expenses, savings, debt, emi, requested_amount, user_query)
            source   = "fallback"

        try:
            queries_col.insert_one({
                "email":      current_user["email"],
                "question":   user_query,
                "answer":     response,
                "source":     source,
                "created_at": datetime.utcnow(),
            })
        except Exception as db_err:
            logger.error("DB STORE ERROR: %s", db_err)

        return {"response": response, "answer": response, "source": source}

    except HTTPException:
        raise
    except Exception as e:
        logger.error("AI QUERY ERROR: %s", e)
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))

# ================= HEALTH REPORT =================


@app.get("/health-report", tags=["Health Report"])
def health_report(current_user: dict = Depends(get_user)):
    f = finance_col.find_one({"email": current_user["email"]})
    if not f:
        raise HTTPException(404, "No financial data found. Add finance data or upload a PDF first.")

    if "totals" in f:
        income   = f["totals"].get("income", 0)
        expenses = f["totals"].get("expenses", 0)
        debt     = f["totals"].get("liabilities", 0)
    else:
        income   = f.get("income", 0)
        expenses = f.get("expenses", 0)
        debt     = f.get("debt", 0)

    savings      = income - expenses
    dti          = (debt / income * 100) if income else 0
    savings_rate = (savings / income * 100) if income else 0

    score  = 0
    score += 25 if dti < 40 else 12 if dti < 60 else 0
    score += 25 if savings_rate > 20 else 12 if savings_rate > 10 else 0
    score += 25   # CIBIL placeholder
    score += 15   # Credit utilisation placeholder
    score += 10   # Income growth placeholder

    grade = ("A+" if score >= 90 else "A" if score >= 80 else "B" if score >= 70
             else "C" if score >= 60 else "D" if score >= 50 else "F")

    return {
        "score":                score,
        "grade":                grade,
        "debt_to_income_ratio": round(dti, 2),
        "savings_rate":         round(savings_rate, 2),
        "monthly_income":       round(income, 2),
        "monthly_expenses":     round(expenses, 2),
        "monthly_savings":      round(savings, 2),
        "recommendation": (
            "Great financial health! Keep investing." if score >= 80
            else "Focus on reducing debt and increasing savings." if score >= 60
            else "Financial health needs attention. Cut expenses and build an emergency fund."
        ),
    }

# ================= PDF UPLOAD =================

ALLOWED_DOC_TYPES = {"bank_statement", "it_return", "cibil"}


def _process_pdf_background(file_path: str, document_type: str, email: str):
    try:
        text = extract_text_from_pdf(file_path)
        logger.info("Extracted %d chars from PDF: %s", len(text), file_path)

        extracted = parse_financial_data_from_text(text, document_type)
        logger.info("Extracted financial data: %s", extracted)

        snapshot_col.update_one(
            {"email": email, "document_type": document_type},
            {"$set": {
                "email":          email,
                "document_type":  document_type,
                "status":         "processed",
                "extracted_data": extracted,
                "text_length":    len(text),
                "updated_at":     datetime.utcnow(),
            }},
            upsert=True,
        )

        if extracted.get("monthly_income") or extracted.get("annual_income"):
            monthly_income = extracted.get("monthly_income") or (
                extracted.get("annual_income", 0) / 12
            )
            finance_col.update_one(
                {"email": email},
                {"$set": {
                    "email":      email,
                    "income":     round(monthly_income, 2),
                    "pdf_source": document_type,
                    "updated_at": datetime.utcnow(),
                }},
                upsert=True,
            )
            logger.info("Auto-updated finance income from PDF: %.2f", monthly_income)

        logger.info("PDF processing complete: %s / %s", email, document_type)

    except Exception as e:
        logger.error("PDF processing failed: %s", e)
        snapshot_col.update_one(
            {"email": email, "document_type": document_type},
            {"$set": {"status": "failed", "error": str(e), "updated_at": datetime.utcnow()}},
            upsert=True,
        )
    finally:
        if os.path.exists(file_path):
            os.remove(file_path)


@app.post("/documents/upload", tags=["PDF Upload"], status_code=202)
async def upload_pdf(
    background_tasks: BackgroundTasks,
    document_type: str = Form(..., description="bank_statement | it_return | cibil"),
    file: UploadFile = File(...),
    current_user: dict = Depends(get_user),
):
    if document_type not in ALLOWED_DOC_TYPES:
        raise HTTPException(400, f"document_type must be one of: {', '.join(ALLOWED_DOC_TYPES)}")
    if not (file.filename or "").lower().endswith(".pdf"):
        raise HTTPException(400, "Only PDF files are accepted.")

    content = await file.read()
    if len(content) > MAX_FILE_MB * 1024 * 1024:
        raise HTTPException(400, f"File too large. Max {MAX_FILE_MB} MB.")

    dest_dir = Path(UPLOAD_DIR) / current_user["email"]
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest = dest_dir / f"{uuid.uuid4()}.pdf"
    dest.write_bytes(content)

    background_tasks.add_task(
        _process_pdf_background, str(dest), document_type, current_user["email"]
    )
    return {
        "message":       "PDF accepted for processing.",
        "document_type": document_type,
        "filename":      file.filename,
        "status":        "queued",
    }


@app.get("/documents/status", tags=["PDF Upload"])
def upload_status(current_user: dict = Depends(get_user)):
    docs      = list(snapshot_col.find({"email": current_user["email"]}, {"_id": 0}))
    processed = {}
    for d in docs:
        processed[d["document_type"]] = {
            "status":         d.get("status", "unknown"),
            "updated_at":     d["updated_at"].isoformat() if isinstance(d.get("updated_at"), datetime) else "",
            "extracted_data": d.get("extracted_data", {}),
        }
    return {
        "processed_documents": processed,
        "pending": [dt for dt in ALLOWED_DOC_TYPES if dt not in processed],
    }