import { useGoogleLogin } from "@react-oauth/google";
import axios from "axios";
import { api } from "./api";
import { setToken } from "./auth";

/**
 * useGoogleAuth
 *
 * mode="login"  → fetch Google profile, hit /auth/google, save JWT, call onLoginSuccess()
 * mode="fill"   → fetch Google profile, fill form via setFormData (signup pre-fill)
 */
export const useGoogleAuth = ({ mode = "fill", setFormData, onLoginSuccess }) => {
  return useGoogleLogin({
    onSuccess: async (tokenResponse) => {
      try {
        // ✅ Fetch Google user info
        const { data: gUser } = await axios.get(
          "https://www.googleapis.com/oauth2/v3/userinfo",
          { headers: { Authorization: `Bearer ${tokenResponse.access_token}` } }
        );

        const user = { name: gUser.name, email: gUser.email };

        if (mode === "fill" && setFormData) {
          // Pre-fill signup form
          setFormData((prev) => ({
            ...prev,
            name:  user.name  || "",
            email: user.email || "",
          }));
        }

        if (mode === "login") {
          // ✅ Register or login via backend
          const { data } = await api.post("/auth/google", user);
          setToken(data.access_token);
          if (onLoginSuccess) onLoginSuccess();
        }

      } catch (err) {
        console.error("Google Auth Error:", err);
        alert("Google login failed. Please try again.");
      }
    },
    onError: () => {
      console.error("Google Login popup failed");
      alert("Google login failed. Please try again.");
    },
  });
};