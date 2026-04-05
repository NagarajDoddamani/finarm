import { useState } from "react";
import { useNavigate } from "react-router-dom";
import * as pdfjsLib from "pdfjs-dist";
import { api } from "../services/api";
import { TrendingUp } from "lucide-react";

pdfjsLib.GlobalWorkerOptions.workerSrc =
  `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js`;

export default function CompleteProfile() {
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);

  const createEmpty = () => ({ name: "", amount: "", type: "fixed" });

  const [basic, setBasic] = useState({
    age: "",
    gender: "",
    employment: "",
    location: "",
  });

  const [income, setIncome] = useState([createEmpty()]);
  const [expenses, setExpenses] = useState([createEmpty()]);
  const [savings, setSavings] = useState([createEmpty()]);
  const [liabilities, setLiabilities] = useState([]);

  // ================= FUNCTIONS =================

  const addField = (setter, data) => {
    setter([...data, createEmpty()]);
  };

  const updateField = (i, field, value, data, setter) => {
    const updated = [...data];
    updated[i][field] = value;
    setter(updated);
  };

  const validate = () => {
    if (!income.length) return alert("Add income");
    if (!expenses.length) return alert("Add expenses");
    if (!savings.length) return alert("Add savings");
    return true;
  };

  const handleSubmit = async () => {
    if (!validate()) return;

    setLoading(true);
    try {
      await api.post("/finance/submit", {
        income,
        expenses,
        savings,
        liabilities,
      });

      navigate("/dashboard");
    } catch {
      alert("Failed");
    } finally {
      setLoading(false);
    }
  };

  // ================= UI =================

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center p-4">

      <div className="w-full max-w-3xl">

        {/* LOGO */}
        <div className="flex items-center justify-center gap-2 mb-8">
          <div className="size-12 rounded-xl bg-gradient-to-br from-blue-600 to-purple-600 flex items-center justify-center">
            <TrendingUp className="text-white size-6" />
          </div>
          <span className="text-2xl font-bold">FinArmor</span>
        </div>

        {/* CARD */}
        <div className="bg-white rounded-3xl shadow-xl p-8">

          {/* TITLE */}
          <h2 className="text-2xl font-bold text-center mb-2">
            Complete Profile
          </h2>
          <p className="text-gray-500 text-center mb-6">
            Help us analyze your finances
          </p>

          {/* STEP INDICATOR */}
          <div className="flex justify-center gap-4 mb-6">
            <Step active={step === 1} label="Basic" />
            <Step active={step === 2} label="Financial" />
          </div>

          {/* STEP 1 */}
          {step === 1 && (
            <>
              <div className="grid grid-cols-2 gap-4">

          {/* AGE */}
          <div>
            <label className="text-sm text-gray-500 mb-1 block">Age</label>
            <input
              type="number"
              placeholder="Enter your age"
              className="input"
              value={basic.age}
              onChange={(e) =>
                setBasic({ ...basic, age: e.target.value })
              }
            />
          </div>

          {/* GENDER */}
          <div>
            <label className="text-sm text-gray-500 mb-1 block">Gender</label>
            <select
              className="input"
              value={basic.gender}
              onChange={(e) =>
                setBasic({ ...basic, gender: e.target.value })
              }
            >
              <option value="">Select Gender</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
          </div>

          {/* EMPLOYMENT */}
          <div>
            <label className="text-sm text-gray-500 mb-1 block">
              Employment Type
            </label>
            <select
              className="input"
              value={basic.employment}
              onChange={(e) =>
                setBasic({ ...basic, employment: e.target.value })
              }
            >
              <option value="">Select Employment</option>
              <option value="student">Student</option>
              <option value="salaried">Salaried</option>
              <option value="self-employed">Self Employed</option>
              <option value="business">Business</option>
            </select>
          </div>

          {/* LOCATION */}
          <div>
            <label className="text-sm text-gray-500 mb-1 block">Location</label>
            <input
              type="text"
              placeholder="City / State"
              className="input"
              value={basic.location}
              onChange={(e) =>
                setBasic({ ...basic, location: e.target.value })
              }
            />
          </div>

        </div>

              <button
                onClick={() => setStep(2)}
                className="btn mt-6 w-full"
              >
                Continue
              </button>
            </>
          )}

          {/* STEP 2 */}
          {step === 2 && (
            <>
              <Section title="Income" data={income} setData={setIncome} addField={addField} updateField={updateField} />
              <Section title="Expenses" data={expenses} setData={setExpenses} addField={addField} updateField={updateField} />
              <Section title="Savings" data={savings} setData={setSavings} addField={addField} updateField={updateField} />
              <Section title="Liabilities (Optional)" data={liabilities} setData={setLiabilities} addField={addField} updateField={updateField} />

              {/* PDF */}
              <div className="mt-4">
                <label className="text-sm text-gray-500">
                  Upload Bank Statement
                </label>
                <input type="file" className="mt-2" />
              </div>

              <button
                onClick={handleSubmit}
                className="btn mt-6 w-full"
              >
                {loading ? "Saving..." : "Finish"}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ================= COMPONENTS =================

function Step({ active, label }) {
  return (
    <div className={`px-4 py-1 rounded-full text-sm ${
      active
        ? "bg-blue-600 text-white"
        : "bg-gray-200 text-gray-600"
    }`}>
      {label}
    </div>
  );
}

function Input(props) {
  return (
    <input
      {...props}
      className="w-full p-3 border rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
    />
  );
}

function Section({ title, data, setData, addField, updateField }) {
  return (
    <div className="mb-4">

      <div className="flex justify-between items-center mb-2">
        <h3 className="font-semibold">{title}</h3>
        <button
          onClick={() => addField(setData, data)}
          className="text-blue-600 text-sm"
        >
          + Add
        </button>
      </div>

      {data.map((item, i) => (
        <div key={i} className="grid grid-cols-3 gap-2 mb-2">

          <input
            placeholder="Name"
            value={item.name}
            onChange={(e) => updateField(i, "name", e.target.value, data, setData)}
            className="input"
          />

          <input
            type="number"
            placeholder="Amount"
            value={item.amount}
            onChange={(e) => updateField(i, "amount", e.target.value, data, setData)}
            className="input"
          />

          <select
            value={item.type}
            onChange={(e) => updateField(i, "type", e.target.value, data, setData)}
            className="input"
          >
            <option value="fixed">Fixed</option>
            <option value="variable">Variable</option>
          </select>

        </div>
      ))}
    </div>
  );
}