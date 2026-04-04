import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  TrendingUp,
  MessageSquare,
  User,
  LogOut,
  Sparkles,
  BookOpen,
  Target,
  DollarSign,
} from "lucide-react";
import { api } from "../services/api";
import { logout as doLogout, isAuthenticated } from "../services/auth";

export default function Dashboard() {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [queryHistory, setQueryHistory] = useState([]);

  // 🔒 PROTECT + LOAD
  useEffect(() => {
    if (!isAuthenticated()) {
      navigate("/login");
      return;
    }

    const loadAll = async () => {
      try {
        const [u, a, q] = await Promise.all([
          api.get("/user/me"),               // { name, email, ... }
          api.get("/finance/analysis"),     // { income, expenses, savings, goals, profile_completion, recommendation }
          api.get("/query/history"),        // [{ id, question, answer, timestamp }]
        ]);

        setUser(u.data);
        setAnalysis(a.data);
        setQueryHistory(Array.isArray(q.data) ? q.data : []);
      } catch (e) {
        console.error(e);
        doLogout();
        navigate("/login");
      } finally {
        setLoading(false);
      }
    };

    loadAll();
  }, []);

  // ✅ LOGOUT (WORKING)
  const handleLogout = () => {
    doLogout();
    navigate("/login");
  };

  // ✅ PROFILE BUTTON (WORKING)
  const goProfile = () => {
    navigate("/personal-details"); // ensure route exists
  };

  const recentQueries = queryHistory.slice(0, 3);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        Loading...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">

      {/* HEADER */}
      <header className="bg-white border-b sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">

          <div className="flex items-center gap-2">
            <div className="size-10 rounded-xl bg-gradient-to-br from-blue-600 to-purple-600 flex items-center justify-center">
              <TrendingUp className="size-6 text-white" />
            </div>
            <span className="text-xl font-semibold">FinArmor</span>
          </div>

          {/* ✅ FIXED ACTIONS */}
          <div className="flex items-center gap-4">
            <button
              onClick={goProfile}
              className="flex items-center gap-2 px-4 py-2 rounded-full hover:bg-gray-100"
            >
              <User className="size-4" />
              <span className="hidden md:inline">Profile</span>
            </button>

            <button
              onClick={handleLogout}
              className="flex items-center gap-2 px-4 py-2 rounded-full hover:bg-gray-100 text-red-600"
            >
              <LogOut className="size-4" />
              <span className="hidden md:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* CONTENT */}
      <div className="container mx-auto px-4 py-8">

        {/* WELCOME */}
        <h1 className="text-3xl font-bold mb-2">
          Welcome, {user?.name || user?.email}
        </h1>
        <p className="text-gray-600 mb-8">
          Your financial overview
        </p>

        {/* STATS */}
        <div className="grid md:grid-cols-3 gap-6 mb-8">
          <StatCard
            icon={<MessageSquare />}
            title="Total Queries"
            value={queryHistory.length}
          />
          <StatCard
            icon={<Target />}
            title="Goals"
            value={analysis?.goals ?? 0}
          />
          <StatCard
            icon={<BookOpen />}
            title="Profile Complete"
            value={analysis?.profile_completion ?? "0%"}
          />
        </div>

        {/* AI ACTION */}
        <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-2xl p-6 text-white mb-8">
          <div className="flex items-center gap-2 mb-2">
            <Sparkles />
            <h2 className="text-xl font-bold">AI Assistant</h2>
          </div>
          <button
            onClick={() => navigate("/query")}
            className="mt-3 bg-white text-blue-600 px-4 py-2 rounded-xl"
          >
            Ask a Question
          </button>
        </div>

        {/* RECENT QUERIES */}
        {recentQueries.length > 0 && (
          <div className="bg-white rounded-2xl p-6 shadow mb-8">
            <h2 className="font-bold mb-4">Recent Queries</h2>
            {recentQueries.map((q) => (
              <div key={q.id} className="border p-3 rounded mb-2">
                <p className="font-medium">{q.question}</p>
                <p className="text-sm text-gray-600">{q.answer}</p>
              </div>
            ))}
          </div>
        )}

        {/* ANALYSIS */}
        {analysis && (
          <div className="bg-white rounded-2xl p-6 shadow">
            <h2 className="font-bold mb-4">Financial Analysis</h2>

            <div className="grid md:grid-cols-3 gap-4">
              <Metric label="Income" value={`₹${analysis.income ?? 0}`} />
              <Metric label="Expenses" value={`₹${analysis.expenses ?? 0}`} />
              <Metric label="Savings" value={`₹${analysis.savings ?? 0}`} />
            </div>

            {analysis.recommendation && (
              <p className="mt-4 text-green-600 font-medium">
                {analysis.recommendation}
              </p>
            )}
          </div>
        )}

      </div>
    </div>
  );
}

function StatCard({ icon, title, value }) {
  return (
    <div className="bg-white rounded-2xl p-6 shadow">
      <div className="flex justify-between mb-2">
        <div className="text-blue-600">{icon}</div>
        <span className="font-bold">{value}</span>
      </div>
      <p>{title}</p>
    </div>
  );
}

function Metric({ label, value }) {
  return (
    <div className="p-4 border rounded-xl">
      <p className="text-gray-500 text-sm">{label}</p>
      <p className="font-bold">{value}</p>
    </div>
  );
}