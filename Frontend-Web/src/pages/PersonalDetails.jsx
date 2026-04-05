import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { User, ArrowLeft, Save } from "lucide-react";
import { api } from "../services/api";

export default function PersonalDetails() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: "", email: "", age: "", employment_type: "", location: "",
  });
  const [loading, setLoading]   = useState(true);
  const [saving,  setSaving]    = useState(false);
  const [error,   setError]     = useState("");
  const [success, setSuccess]   = useState("");

  useEffect(() => {
    api.get("/user/me")
      .then((res) => {
        setFormData({
          name:            res.data.name            || "",
          email:           res.data.email           || "",
          age:             res.data.age             || "",
          employment_type: res.data.employment_type || "",
          location:        res.data.location        || "",
        });
      })
      .catch(() => navigate("/login"))
      .finally(() => setLoading(false));
  }, []);

  const handleUpdate = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSaving(true);

    try {
      await api.put("/user/update", {
        name:            formData.name,
        age:             formData.age ? parseInt(formData.age) : undefined,
        employment_type: formData.employment_type || undefined,
        location:        formData.location        || undefined,
      });
      setSuccess("Profile updated successfully!");
      setTimeout(() => navigate("/dashboard"), 1200);
    } catch (err) {
      setError(err?.response?.data?.detail || "Update failed.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <p className="text-gray-400">Loading...</p>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">

      <header className="bg-white border-b border-gray-100 px-4 py-4 flex items-center gap-3">
        <button
          onClick={() => navigate("/dashboard")}
          className="size-9 flex items-center justify-center rounded-xl hover:bg-gray-100 transition-all"
        >
          <ArrowLeft className="size-5 text-gray-500" />
        </button>
        <p className="font-bold brand text-gray-800">Personal Details</p>
      </header>

      <div className="flex-1 flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 w-full max-w-md">

          <div className="flex items-center gap-3 mb-6">
            <div className="size-12 rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 flex items-center justify-center">
              <User className="size-6 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold brand text-gray-800">Your Profile</h2>
              <p className="text-sm text-gray-400">Keep your details up to date</p>
            </div>
          </div>

          {error   && <div className="mb-4 px-4 py-3 bg-red-50 border border-red-200 text-red-600 text-sm rounded-xl">{error}</div>}
          {success && <div className="mb-4 px-4 py-3 bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm rounded-xl">{success}</div>}

          <form onSubmit={handleUpdate} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-gray-500 mb-1 block">Full Name</label>
              <input
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Full Name"
                className="input-plain"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-500 mb-1 block">Email</label>
              <input value={formData.email} disabled className="input-plain bg-gray-100 text-gray-400 cursor-not-allowed" />
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-500 mb-1 block">Age</label>
              <input
                type="number"
                value={formData.age}
                onChange={(e) => setFormData({ ...formData, age: e.target.value })}
                placeholder="Age"
                className="input-plain"
                min="1"
                max="120"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-500 mb-1 block">Employment Type</label>
              <select
                value={formData.employment_type}
                onChange={(e) => setFormData({ ...formData, employment_type: e.target.value })}
                className="input-plain"
              >
                <option value="">Select employment type</option>
                <option value="student">Student</option>
                <option value="salaried">Salaried</option>
                <option value="self-employed">Self Employed</option>
                <option value="business">Business Owner</option>
                <option value="retired">Retired</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-500 mb-1 block">Location</label>
              <input
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                placeholder="City, State"
                className="input-plain"
              />
            </div>

            {/* ✅ FIXED: type="submit" */}
            <button type="submit" className="btn flex items-center justify-center gap-2" disabled={saving}>
              <Save className="size-4" />
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}