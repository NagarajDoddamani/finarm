import { useNavigate } from "react-router-dom";
import { useState } from "react";
import { Mail, Lock, User, TrendingUp } from "lucide-react";
import { FcGoogle } from "react-icons/fc";
import { api } from "../services/api";
import { useGoogleAuth } from "../services/googleAuth"; // ✅ FIX

export default function Signup() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
  });

  // ✅ NORMAL SIGNUP
  const handleSignup = async (e) => {
    e.preventDefault();

    try {
      const res = await api.post("/auth/register", formData);

      localStorage.setItem("token", res.data.access_token);

      navigate("/dashboard");

    } catch (err) {
      console.error(err);
      alert("Signup failed");
    }
  };

  // ✅ GOOGLE AUTOFILL
  const googleFill = useGoogleAuth({
    mode: "fill",
    setFormData,
  });

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center p-4">

      <div className="w-full max-w-md">

        {/* Logo */}
        <div className="flex items-center justify-center gap-2 mb-8">
          <div className="size-12 rounded-xl bg-gradient-to-br from-blue-600 to-purple-600 flex items-center justify-center">
            <TrendingUp className="text-white size-6" />
          </div>
          <span className="text-2xl font-bold">FinArmor</span>
        </div>

        {/* Card */}
        <div className="bg-white rounded-3xl shadow-xl p-8">

          <h2 className="text-2xl font-bold text-center mb-6">
            Create Account
          </h2>

          <form onSubmit={handleSignup} className="space-y-4">

            {/* Name */}
            <div className="relative">
              <User className="icon" />
              <input
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                placeholder="Full Name"
                className="input"
                required
              />
            </div>

            {/* Email */}
            <div className="relative">
              <Mail className="icon" />
              <input
                value={formData.email}
                onChange={(e) =>
                  setFormData({ ...formData, email: e.target.value })
                }
                placeholder="Email"
                className="input"
                required
              />
            </div>

            {/* Password */}
            <div className="relative">
              <Lock className="icon" />
              <input
                type="password"
                value={formData.password}
                onChange={(e) =>
                  setFormData({ ...formData, password: e.target.value })
                }
                placeholder="Password"
                className="input"
                required
              />
            </div>

            <button type="submit" className="btn">
              Create Account
            </button>

          </form>

          {/* Divider */}
          <div className="divider">OR</div>

          {/* ✅ FIXED BUTTON */}
          <button onClick={() => googleFill()} className="googleBtn">
            <FcGoogle size={20} />
            Continue with Google
          </button>

          {/* Footer */}
          <p className="footer">
            Already have an account?{" "}
            <span onClick={() => navigate("/login")}>
              Login
            </span>
          </p>

        </div>
      </div>
    </div>
  );
}