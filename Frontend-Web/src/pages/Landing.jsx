import { useNavigate } from "react-router-dom";
import { TrendingUp, Shield, Brain, BarChart3, ArrowRight, Zap } from "lucide-react";

export default function Landing() {
  const navigate = useNavigate();

  const features = [
    { icon: Brain,    title: "AI-Powered Advice",    desc: "Gemini AI analyzes your finances and gives personalized recommendations in seconds." },
    { icon: Shield,   title: "Safety First",          desc: "Emergency fund before investment. Our rule engine always protects you first." },
    { icon: BarChart3, title: "Smart Analytics",      desc: "Visual dashboards showing income, expenses, savings trends at a glance." },
    { icon: Zap,      title: "Instant Insights",      desc: "Ask anything about your finances and get actionable answers instantly." },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-violet-950 text-white">

      {/* NAV */}
      <nav className="flex items-center justify-between px-6 py-5 max-w-6xl mx-auto">
        <div className="flex items-center gap-2">
          <div className="size-9 rounded-xl bg-gradient-to-br from-blue-500 to-violet-500 flex items-center justify-center">
            <TrendingUp className="size-5 text-white" />
          </div>
          <span className="text-xl font-bold brand">FinArmor</span>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate("/login")}
            className="px-5 py-2 text-sm text-white/80 hover:text-white transition-colors"
          >
            Login
          </button>
          <button
            onClick={() => navigate("/signup")}
            className="px-5 py-2 text-sm bg-blue-600 hover:bg-blue-500 rounded-xl font-semibold transition-colors"
          >
            Get Started
          </button>
        </div>
      </nav>

      {/* HERO */}
      <div className="max-w-6xl mx-auto px-6 pt-20 pb-24 text-center">
        <div className="inline-flex items-center gap-2 bg-blue-500/10 border border-blue-500/20 rounded-full px-4 py-2 text-sm text-blue-300 mb-8">
          <Zap className="size-4" />
          AI-Powered Financial Intelligence
        </div>

        <h1 className="text-5xl md:text-7xl font-bold brand leading-tight mb-6">
          From Chaos to{" "}
          <span className="bg-gradient-to-r from-blue-400 to-violet-400 bg-clip-text text-transparent">
            Clarity
          </span>
        </h1>

        <p className="text-lg text-white/60 max-w-2xl mx-auto mb-10">
          Your personal AI financial strategist. Understand your money, predict risks,
          and get personalized investment strategies — all in one place.
        </p>

        <div className="flex items-center justify-center gap-4 flex-wrap">
          <button
            onClick={() => navigate("/signup")}
            className="flex items-center gap-2 px-8 py-4 bg-gradient-to-r from-blue-600 to-violet-600 rounded-2xl font-semibold text-lg hover:opacity-90 transition-all shadow-xl shadow-blue-900/40"
          >
            Start Free <ArrowRight className="size-5" />
          </button>
          <button
            onClick={() => navigate("/login")}
            className="px-8 py-4 border border-white/20 rounded-2xl font-semibold text-lg hover:bg-white/10 transition-all"
          >
            Sign In
          </button>
        </div>
      </div>

      {/* FEATURES */}
      <div className="max-w-6xl mx-auto px-6 pb-24">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="bg-white/5 border border-white/10 rounded-2xl p-6 hover:bg-white/10 transition-all"
            >
              <div className="size-12 rounded-xl bg-gradient-to-br from-blue-600/30 to-violet-600/30 flex items-center justify-center mb-4">
                <Icon className="size-6 text-blue-400" />
              </div>
              <h3 className="font-bold text-lg mb-2 brand">{title}</h3>
              <p className="text-white/50 text-sm leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* CTA */}
      <div className="max-w-6xl mx-auto px-6 pb-24 text-center">
        <div className="bg-gradient-to-r from-blue-600/20 to-violet-600/20 border border-white/10 rounded-3xl p-12">
          <h2 className="text-3xl md:text-4xl font-bold brand mb-4">
            Ready to take control?
          </h2>
          <p className="text-white/50 mb-8">
            Join thousands of users making smarter financial decisions with AI.
          </p>
          <button
            onClick={() => navigate("/signup")}
            className="px-10 py-4 bg-gradient-to-r from-blue-600 to-violet-600 rounded-2xl font-semibold text-lg hover:opacity-90 transition-all"
          >
            Get Started — It's Free
          </button>
        </div>
      </div>

      {/* FOOTER */}
      <div className="border-t border-white/10 text-center py-8 text-white/30 text-sm">
        © 2025 FinArmor · Built for innovation. Designed for impact.
      </div>
    </div>
  );
}