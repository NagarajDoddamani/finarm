import { useNavigate } from "react-router-dom";
import { useState } from "react";
import { Mail, Lock, TrendingUp } from "lucide-react";
import { FcGoogle } from "react-icons/fc";
import { useGoogleAuth } from "../services/googleAuth";
import axios from "axios";
import { api } from "../services/api";

export default function Login() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  // ✅ NORMAL LOGIN
  const handleLogin = async (e) => {
    e.preventDefault();

    try {
      const res = await api.post("/auth/login", formData);

      // ✅ STORE JWT
      localStorage.setItem("token", res.data.access_token);

      navigate("/dashboard");

    } catch (err) {
      console.error(err);
      alert("Login failed");
    }
  };

  // ✅ GOOGLE LOGIN
  const googleLogin = useGoogleAuth({
    mode: "login",
    onLoginSuccess: () => navigate("/dashboard"),
  });

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center p-4">

      <div className="w-full max-w-md">

        <div className="flex items-center justify-center gap-2 mb-8">
          <div className="size-12 rounded-xl bg-gradient-to-br from-blue-600 to-purple-600 flex items-center justify-center">
            <TrendingUp className="text-white size-6" />
          </div>
          <span className="text-2xl font-bold">FinArmor</span>
        </div>

        <div className="bg-white rounded-3xl shadow-xl p-8">

          <h2 className="text-2xl font-bold text-center mb-6">
            Welcome Back
          </h2>

          <form onSubmit={handleLogin} className="space-y-4">

            <div className="relative">
              <Mail className="icon" />
              <input
                type="email"
                value={formData.email}
                onChange={(e) =>
                  setFormData({ ...formData, email: e.target.value })
                }
                placeholder="Email"
                className="input"
                required
              />
            </div>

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
              login In
            </button>

          </form>

          <div className="divider">OR</div>

          <button onClick={() => googleLogin()} className="googleBtn">
            <FcGoogle size={20} />
            Continue with Google
          </button>

          <p className="footer">
            Don’t have an account?{" "}
            <span onClick={() => navigate("/signup")}>
              Sign Up
            </span>
          </p>

        </div>
      </div>
    </div>
  );
}