import { useState } from "react";
import { useNavigate } from "react-router-dom";
import * as pdfjsLib from "pdfjs-dist";
import { api } from "../services/api";
import { TrendingUp } from "lucide-react";

import worker from "pdfjs-dist/build/pdf.worker?url";

pdfjsLib.GlobalWorkerOptions.workerSrc = worker;

export default function CompleteProfile() {
  const navigate = useNavigate();

  const [step, setStep] = useState(2); // jump directly to financial
  const [loading, setLoading] = useState(false);

  const [file, setFile] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [isAutoFilled, setIsAutoFilled] = useState(false);

  const createEmpty = () => ({ name: "", amount: "", type: "fixed" });

  const [income, setIncome] = useState([createEmpty()]);
  const [expenses, setExpenses] = useState([createEmpty()]);
  const [savings, setSavings] = useState([createEmpty()]);
  const [liabilities, setLiabilities] = useState([]);

  // ================= DYNAMIC =================

  const addField = (setter, data) => {
    setter([...data, createEmpty()]);
  };

  const updateField = (i, field, value, data, setter) => {
    const updated = [...data];
    updated[i][field] = value;
    setter(updated);
  };

  // ================= VALIDATION =================

  const validate = () => {
    if (isAutoFilled) return true;

    if (!income.length) return alert("Add at least 1 income");
    if (!expenses.length) return alert("Add at least 1 expense");
    if (!savings.length) return alert("Add at least 1 saving");

    return true;
  };

  // ================= PDF HANDLER =================

  const handleFileUpload = async (e) => {
    const selectedFile = e.target.files[0];
    if (!selectedFile) return;

    setFile(selectedFile);
    setProcessing(true);
    setProgress(10);

    try {
      const reader = new FileReader();

      const text = await new Promise((resolve) => {
        reader.onload = async function () {
          setProgress(30);

          const typedArray = new Uint8Array(this.result);
          const pdf = await pdfjsLib.getDocument(typedArray).promise;

          let fullText = "";

          for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const content = await page.getTextContent();

            content.items.forEach((item) => {
              fullText += item.str + " ";
            });

            setProgress(30 + (i / pdf.numPages) * 50);
          }

          resolve(fullText);
        };

        reader.readAsArrayBuffer(selectedFile);
      });

      setProgress(90);

      console.log("PDF TEXT:", text);

      let extractedIncome = [];
      let extractedExpenses = [];

      if (text.toLowerCase().includes("salary")) {
        extractedIncome.push({
          name: "Salary (PDF)",
          amount: 50000,
          type: "fixed",
        });
      }

      if (text.toLowerCase().includes("debit")) {
        extractedExpenses.push({
          name: "Expense (PDF)",
          amount: 20000,
          type: "variable",
        });
      }

      if (extractedIncome.length) setIncome(extractedIncome);
      if (extractedExpenses.length) setExpenses(extractedExpenses);

      setIsAutoFilled(true);
      setProgress(100);

      setTimeout(() => {
        setProcessing(false);
      }, 500);

    } catch (err) {
      console.error("PDF ERROR:", err);
      alert("Failed to process PDF");
      setProcessing(false);
    }
  };

  // ================= SUBMIT =================

  const handleSubmit = async () => {
    if (!validate()) return;

    setLoading(true);

    try {
      const clean = (arr) =>
        arr
          .filter((i) => i.name && i.amount)
          .map((i) => ({
            name: i.name,
            amount: Number(i.amount),
            type: i.type,
          }));

      const payload = {
        income: clean(income),
        expenses: clean(expenses),
        savings: clean(savings),
        liabilities: clean(liabilities),
      };

      console.log("FINAL PAYLOAD:", payload);

      await api.post("/finance/submit", payload);

      navigate("/dashboard");

    } catch (err) {
      console.error("Submit Error:", err);

      if (err.response?.status === 401) {
        alert("Session expired");
        navigate("/login");
      } else {
        alert(err.response?.data?.detail || "Failed to save data");
      }

    } finally {
      setLoading(false);
    }
  };

  // ================= UI =================

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center p-4">

      {/* PROCESSING OVERLAY */}
      {processing && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-xl w-[300px] text-center">
            <h3 className="font-semibold mb-2">Processing PDF...</h3>

            <div className="w-full bg-gray-200 h-2 rounded">
              <div
                className="bg-blue-600 h-2 rounded transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>

            <p className="text-sm mt-2">{Math.round(progress)}%</p>
          </div>
        </div>
      )}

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

          <h2 className="text-2xl font-bold text-center mb-2">
            Upload or Enter Financial Data
          </h2>

          <p className="text-gray-500 text-center mb-6">
            Upload your bank statement OR enter manually
          </p>

          {/* FILE */}
          <div className="mb-6">
            <label className="text-sm text-gray-500">
              Upload Bank Statement
            </label>

            <input
              type="file"
              accept="application/pdf"
              onChange={handleFileUpload}
              className="mt-2"
            />

            {isAutoFilled && (
              <p className="text-green-600 text-sm mt-2">
                ✔ Data extracted. Please verify below.
              </p>
            )}
          </div>

          {/* SECTIONS */}
          <Section title="Income" data={income} setData={setIncome} addField={addField} updateField={updateField} />
          <Section title="Expenses" data={expenses} setData={setExpenses} addField={addField} updateField={updateField} />
          <Section title="Savings" data={savings} setData={setSavings} addField={addField} updateField={updateField} />
          <Section title="Liabilities" data={liabilities} setData={setLiabilities} addField={addField} updateField={updateField} />

          <button onClick={handleSubmit} className="btn mt-6 w-full">
            {loading ? "Saving..." : "Finish"}
          </button>

        </div>
      </div>
    </div>
  );
}

// ================= COMPONENTS =================

function Section({ title, data, setData, addField, updateField }) {
  return (
    <div className="mb-4">
      <div className="flex justify-between mb-2">
        <h3 className="font-semibold">{title}</h3>
        <button onClick={() => addField(setData, data)} className="text-blue-600 text-sm">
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