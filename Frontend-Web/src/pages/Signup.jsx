import { useNavigate } from "react-router-dom";
import { useState } from "react";
import { Mail, Lock, User, TrendingUp } from "lucide-react";
import { FcGoogle } from "react-icons/fc";
import { api } from "../services/api";
import { useGoogleAuth } from "../services/googleAuth";

export default function Signup() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({ name: "", email: "", password: "" });
  const [error, setError]       = useState("");
  const [loading, setLoading]   = useState(false);

  // ✅ FIXED: type="submit" + proper error handling
  const handleSignup = async (e) => {
    e.preventDefault();
    setError("");

    if (formData.password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    try {
      const res = await api.post("/auth/register", formData);
      localStorage.setItem("token", res.data.access_token);
      navigate("/dashboard");
    } catch (err) {
      const msg = err?.response?.data?.detail || "Signup failed. Try a different email.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  // ✅ Google pre-fill for signup form
  const googleFill = useGoogleAuth({ mode: "fill", setFormData });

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
          <h2 className="text-2xl font-bold text-center mb-1 brand">Create Account</h2>
          <p className="text-center text-gray-400 text-sm mb-6">Start your financial journey</p>

          {/* Error */}
          {error && (
            <div className="mb-4 px-4 py-3 bg-red-50 border border-red-200 text-red-600 text-sm rounded-xl">
              {error}
            </div>
          )}

          <form onSubmit={handleSignup} className="space-y-4">
            <div className="relative">
              <User className="icon" />
              <input
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Full Name"
                className="input"
                required
              />
            </div>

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
                placeholder="Password (min 6 chars)"
                className="input"
                required
                autoComplete="new-password"
              />
            </div>

            {/* ✅ KEY FIX: type="submit" */}
            <button type="submit" className="btn" disabled={loading}>
              {loading ? "Creating account..." : "Create Account"}
            </button>
          </form>

          <div className="divider">OR</div>

          <button onClick={() => googleFill()} className="googleBtn">
            <FcGoogle size={20} />
            Continue with Google
          </button>

          <p className="footer">
            Already have an account?{" "}
            <span onClick={() => navigate("/login")}>Login</span>
          </p>
        </div>

      </div>
    </div>
  );
}