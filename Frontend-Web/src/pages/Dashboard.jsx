import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MessageSquare, Target, BookOpen } from "lucide-react";

import { api } from "../services/api";
import { logout, isAuthenticated } from "../services/auth";

import Header from "../components/dashboard/Header";
import StatCard from "../components/dashboard/StatCard";
import AISection from "../components/dashboard/AISection";
import QueryList from "../components/dashboard/QueryList";
import AnalysisCard from "../components/dashboard/AnalysisCard";

export default function Dashboard() {
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [queries, setQueries] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isAuthenticated()) {
      navigate("/login");
      return;
    }

    const load = async () => {
      try {
        const [u, a, q] = await Promise.all([
          api.get("/user/me"),
          api.get("/finance/analysis"),
          api.get("/query/history"),
        ]);

        setUser(u.data);
        setAnalysis(a.data);
        setQueries(q.data || []);

        // redirect if not completed
        if (!a.data || a.data.profile_completion === "20%") {
          navigate("/complete-profile");
        }

      } catch {
        logout();
        navigate("/login");
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  if (loading) return <div className="p-6">Loading...</div>;

  return (
    <div className="min-h-screen bg-gray-50">

      <Header
        onProfile={() => navigate("/personal-details")}
        onLogout={() => {
          logout();
          navigate("/login");
        }}
      />

      <div className="container mx-auto px-4 py-8">

        <h1 className="text-3xl font-bold mb-2">
          Welcome, {user?.name || user?.email}
        </h1>

        <p className="text-gray-600 mb-6">
          Your financial overview
        </p>

        {/* STATS */}
        <div className="grid md:grid-cols-3 gap-6 mb-8">
          <StatCard
            icon={<MessageSquare />}
            title="Total Queries"
            value={queries.length}
          />

          <StatCard
            icon={<Target />}
            title="Goals"
            value={analysis?.goals || 0}
          />

          <StatCard
            icon={<BookOpen />}
            title="Profile Complete"
            value={analysis?.profile_completion || "0%"}
            onClick={() => navigate("/complete-profile")}
          />
        </div>

        <AISection onAsk={() => navigate("/query")} />

        <QueryList queries={queries.slice(0, 3)} />

        <AnalysisCard analysis={analysis} />

      </div>
    </div>
  );
}