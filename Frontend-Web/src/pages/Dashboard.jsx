import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  TrendingUp, LogOut, User, MessageSquare,
  IndianRupee, TrendingDown, PiggyBank, Target,
  ChevronRight, Plus, AlertCircle
} from "lucide-react";
import { api } from "../services/api";
import { logout } from "../services/auth";

export default function Dashboard() {
  const navigate = useNavigate();

  const [user,     setUser]     = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const [userRes, analysisRes] = await Promise.all([
          api.get("/user/me"),
          api.get("/finance/analysis"),
        ]);
        setUser(userRes.data);
        setAnalysis(analysisRes.data);
      } catch (err) {
        console.error(err);
        setError("Failed to load data.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const fmt = (n) =>
    new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n || 0);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-3">
          <div className="size-12 rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 flex items-center justify-center animate-pulse">
            <TrendingUp className="text-white size-6" />
          </div>
          <p className="text-gray-400">Loading your dashboard...</p>
        </div>
      </div>
    );
  }

  const stats = [
    { label: "Monthly Income",   value: fmt(analysis?.income),   icon: IndianRupee,  color: "from-emerald-500 to-green-600",  bg: "bg-emerald-50",  text: "text-emerald-700" },
    { label: "Monthly Expenses", value: fmt(analysis?.expenses), icon: TrendingDown, color: "from-red-500 to-rose-600",        bg: "bg-red-50",      text: "text-red-700" },
    { label: "Monthly Savings",  value: fmt(analysis?.savings),  icon: PiggyBank,    color: "from-blue-500 to-blue-600",       bg: "bg-blue-50",     text: "text-blue-700" },
    { label: "Active Goals",     value: analysis?.goals ?? 0,    icon: Target,       color: "from-violet-500 to-purple-600",   bg: "bg-violet-50",   text: "text-violet-700" },
  ];

  const quickActions = [
    { label: "Ask AI Advisor",     icon: MessageSquare, path: "/query",            color: "from-blue-600 to-violet-600" },
    { label: "Edit Profile",       icon: User,          path: "/personal-details", color: "from-slate-600 to-slate-700" },
    { label: "Complete Profile",   icon: Plus,          path: "/complete-profile", color: "from-emerald-600 to-green-700" },
  ];

  return (
    <div className="min-h-screen bg-gray-50">

      {/* TOPBAR */}
      <header className="bg-white border-b border-gray-100 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="size-9 rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 flex items-center justify-center">
              <TrendingUp className="text-white size-5" />
            </div>
            <span className="text-xl font-bold brand">FinArmor</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-semibold text-gray-800">{user?.name || "User"}</p>
              <p className="text-xs text-gray-400">{user?.email}</p>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 px-4 py-2 text-sm text-gray-500 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
            >
              <LogOut className="size-4" />
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8">

        {/* GREETING */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold brand text-gray-900">
            Hello, {user?.name?.split(" ")[0] || "there"} 👋
          </h1>
          <p className="text-gray-400 mt-1">Here's your financial overview</p>
        </div>

        {/* ERROR */}
        {error && (
          <div className="mb-6 flex items-center gap-3 px-4 py-3 bg-red-50 border border-red-200 text-red-600 text-sm rounded-xl">
            <AlertCircle className="size-4 shrink-0" />
            {error}
          </div>
        )}

        {/* PROFILE COMPLETION BANNER */}
        {analysis?.profile_completion && analysis.profile_completion !== "100%" && (
          <div
            onClick={() => navigate("/personal-details")}
            className="mb-6 flex items-center justify-between px-5 py-4 bg-gradient-to-r from-blue-600 to-violet-600 text-white rounded-2xl cursor-pointer hover:opacity-95 transition-all"
          >
            <div>
              <p className="font-semibold">Complete your profile</p>
              <p className="text-sm text-white/70">
                Profile is {analysis.profile_completion} complete — {analysis.recommendation}
              </p>
            </div>
            <ChevronRight className="size-5 text-white/70" />
          </div>
        )}

        {/* STATS GRID */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {stats.map(({ label, value, icon: Icon, bg, text, color }) => (
            <div key={label} className={`${bg} rounded-2xl p-5`}>
              <div className={`size-10 rounded-xl bg-gradient-to-br ${color} flex items-center justify-center mb-3`}>
                <Icon className="size-5 text-white" />
              </div>
              <p className="text-xs text-gray-500 mb-1">{label}</p>
              <p className={`text-xl font-bold ${text}`}>{value}</p>
            </div>
          ))}
        </div>

        {/* QUICK ACTIONS */}
        <div className="mb-8">
          <h2 className="text-lg font-bold brand text-gray-800 mb-4">Quick Actions</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {quickActions.map(({ label, icon: Icon, path, color }) => (
              <button
                key={label}
                onClick={() => navigate(path)}
                className={`flex items-center justify-between px-5 py-4 bg-gradient-to-r ${color} text-white rounded-2xl hover:opacity-90 transition-all`}
              >
                <div className="flex items-center gap-3">
                  <Icon className="size-5" />
                  <span className="font-semibold">{label}</span>
                </div>
                <ChevronRight className="size-5 text-white/70" />
              </button>
            ))}
          </div>
        </div>

        {/* FINANCIAL SUMMARY CARD */}
        <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
          <h2 className="text-lg font-bold brand text-gray-800 mb-4">Financial Health</h2>
          {analysis?.income === 0 ? (
            <div className="flex flex-col items-center py-8 text-center">
              <div className="size-16 rounded-2xl bg-gray-100 flex items-center justify-center mb-4">
                <PiggyBank className="size-8 text-gray-400" />
              </div>
              <p className="text-gray-500 mb-4">No financial data yet. Add your income & expenses to get started.</p>
              <button
                onClick={() => navigate("/complete-profile")}
                className="px-6 py-3 bg-gradient-to-r from-blue-600 to-violet-600 text-white rounded-xl font-semibold hover:opacity-90 transition-all"
              >
                Add Financial Data
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {[
                { label: "Income",   value: analysis.income,   max: analysis.income,   color: "bg-emerald-500" },
                { label: "Expenses", value: analysis.expenses, max: analysis.income,   color: "bg-red-500" },
                { label: "Savings",  value: Math.max(0, analysis.savings), max: analysis.income, color: "bg-blue-500" },
              ].map(({ label, value, max, color }) => (
                <div key={label}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-600">{label}</span>
                    <span className="font-semibold">{fmt(value)}</span>
                  </div>
                  <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${color} rounded-full transition-all`}
                      style={{ width: `${Math.min(100, max > 0 ? (value / max) * 100 : 0)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

      </main>
    </div>
  );
}