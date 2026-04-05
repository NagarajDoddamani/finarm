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

# Load .env file
load_dotenv()

# ================= CONFIG =================

SECRET_KEY = os.getenv("SECRET_KEY", "finarmor_secret")
ALGORITHM = os.getenv("ALGORITHM", "HS256")
MONGO_URI = os.getenv("MONGO_URI")

if not MONGO_URI:
    raise RuntimeError("MONGO_URI is required. Please set it in your .env file.")

# ================= DB =================

client = MongoClient(MONGO_URI, tlsCAFile=certifi.where())
db = client["finarmor"]

users = db["users"]
finance = db["finance"]
queries = db["queries"]

# ================= APP =================

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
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
    type: str   # fixed / variable

class FinanceData(BaseModel):
    income: list[Item]
    expenses: list[Item]
    savings: list[Item]
    liabilities: list[Item] = []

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


@app.get("/finance/analysis")
def get_analysis(data=Depends(verify_token)):

    f = finance.find_one({"email": data["email"]})

    if not f:
        return {
            "income": 0,
            "expenses": 0,
            "savings": 0,
            "goals": 0,
            "profile_completion": "20%",
            "recommendation": "Add financial data"
        }

    savings = f["income"] - f["expenses"]

    return {
        "income": f["income"],
        "expenses": f["expenses"],
        "savings": savings,
        "goals": 1,
        "profile_completion": "80%",
        "recommendation": "Increase savings"
    }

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

    # ✅ VALIDATION
    if len(data.income) == 0:
        raise HTTPException(400, "At least 1 income required")

    if len(data.expenses) == 0:
        raise HTTPException(400, "At least 1 expense required")

    if len(data.savings) == 0:
        raise HTTPException(400, "At least 1 saving required")

    # ✅ CALCULATE TOTALS
    total_income = sum(i.amount for i in data.income)
    total_expenses = sum(i.amount for i in data.expenses)
    total_savings = sum(i.amount for i in data.savings)
    total_liabilities = sum(i.amount for i in data.liabilities)

    # ✅ STORE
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
                    "liabilities": total_liabilities
                },
                "updated_at": datetime.utcnow()
            }
        },
        upsert=True
    )

    return {"message": "Finance data saved"}

@app.get("/finance/analysis")
def analysis(user=Depends(verify_token)):

    f = finance.find_one({"email": user["email"]})

    if not f:
        return {
            "profile_completion": "20%",
            "recommendation": "Add financial data"
        }

    totals = f["totals"]

    savings = totals["income"] - totals["expenses"]

    return {
        "income": totals["income"],
        "expenses": totals["expenses"],
        "savings": savings,
        "goals": len(f.get("savings", [])),
        "profile_completion": "90%",
        "recommendation": "Increase savings" if savings < 0 else "Good balance"
    }

@app.get("/query/history")
def get_history(data=Depends(verify_token)):

    q = list(
        queries.find(
            {"email": data["email"]},
            {"_id": 0}
        )
    )

    return q