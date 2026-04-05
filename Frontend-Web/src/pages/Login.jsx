import { useNavigate, Link } from "react-router-dom";
import { useState } from "react";
import { Mail, Lock, TrendingUp } from "lucide-react";
import { FcGoogle } from "react-icons/fc";
import { useGoogleAuth } from "../services/googleAuth";
import { api } from "../services/api";

export default function Login() {
  const navigate = useNavigate();

  const [formData, setFormData]   = useState({ email: "", password: "" });
  const [error, setError]         = useState("");
  const [loading, setLoading]     = useState(false);

  // ✅ FIXED: handleLogin is bound to form onSubmit
  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await api.post("/auth/login", formData);
      localStorage.setItem("token", res.data.access_token);
      navigate("/dashboard");
    } catch (err) {
      const msg = err?.response?.data?.detail || "Login failed. Check your credentials.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  // ✅ Google Login
  const googleLogin = useGoogleAuth({
    mode: "login",
    onLoginSuccess: () => navigate("/dashboard"),
  });

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-violet-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">

        {/* Logo */}
        <div className="flex items-center justify-center gap-2 mb-8">
          <div className="size-12 rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 flex items-center justify-center shadow-lg">
            <TrendingUp className="text-white size-6" />
          </div>
          <span className="text-2xl font-bold brand">FinArmor</span>
        </div>

        <div className="bg-white rounded-3xl shadow-xl p-8">
          <h2 className="text-2xl font-bold text-center mb-1 brand">Welcome Back</h2>
          <p className="text-center text-gray-400 text-sm mb-6">Sign in to your account</p>

          {/* ✅ Error message */}
          {error && (
            <div className="mb-4 px-4 py-3 bg-red-50 border border-red-200 text-red-600 text-sm rounded-xl">
              {error}
            </div>
          )}

          {/* ✅ FIXED: button has type="submit" */}
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="relative">
              <Mail className="icon" />
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="Email address"
                className="input"
                required
                autoComplete="email"
              />
            </div>

            <div className="relative">
              <Lock className="icon" />
              <input
                type="password"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                placeholder="Password"
                className="input"
                required
                autoComplete="current-password"
              />
            </div>

            {/* ✅ KEY FIX: type="submit" */}
            <button type="submit" className="btn" disabled={loading}>
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <div className="divider">OR</div>

          <button onClick={() => googleLogin()} className="googleBtn">
            <FcGoogle size={20} />
            Continue with Google
          </button>

          <p className="footer">
            Don't have an account?{" "}
            <span onClick={() => navigate("/signup")}>Sign Up</span>
          </p>
        </div>

      </div>
    </div>
  );
}