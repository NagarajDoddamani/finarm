import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Plus, Trash2, PiggyBank } from "lucide-react";
import { api } from "../services/api";

const EMPTY_ITEM = () => ({ name: "", amount: "", type: "fixed" });

export default function CompleteProfile() {
  const navigate = useNavigate();

  const [income,      setIncome]      = useState([EMPTY_ITEM()]);
  const [expenses,    setExpenses]    = useState([EMPTY_ITEM()]);
  const [savings,     setSavings]     = useState([EMPTY_ITEM()]);
  const [liabilities, setLiabilities] = useState([]);
  const [saving,      setSaving]      = useState(false);
  const [error,       setError]       = useState("");

  const addItem    = (setter) => setter((prev) => [...prev, EMPTY_ITEM()]);
  const removeItem = (setter, idx) => setter((prev) => prev.filter((_, i) => i !== idx));
  const updateItem = (setter, idx, field, val) =>
    setter((prev) => prev.map((item, i) => i === idx ? { ...item, [field]: val } : item));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    // Validate all items have name + amount
    const allItems = [...income, ...expenses, ...savings, ...liabilities];
    for (const item of allItems) {
      if (!item.name.trim() || !item.amount) {
        setError("Please fill in all item names and amounts.");
        return;
      }
    }

    setSaving(true);
    try {
      const payload = {
        income:      income.map((i) => ({ ...i, amount: parseFloat(i.amount) })),
        expenses:    expenses.map((i) => ({ ...i, amount: parseFloat(i.amount) })),
        savings:     savings.map((i) => ({ ...i, amount: parseFloat(i.amount) })),
        liabilities: liabilities.map((i) => ({ ...i, amount: parseFloat(i.amount) })),
      };
      await api.post("/finance/submit", payload);
      navigate("/dashboard");
    } catch (err) {
      setError(err?.response?.data?.detail || "Failed to save financial data.");
    } finally {
      setSaving(false);
    }
  };

  const ItemList = ({ title, items, setter, color }) => (
    <div className="mb-6">
      <div className="flex items-center justify-between mb-3">
        <h3 className={`font-bold brand text-gray-800`}>{title}</h3>
        <button
          type="button"
          onClick={() => addItem(setter)}
          className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-semibold"
        >
          <Plus className="size-3.5" /> Add
        </button>
      </div>

      <div className="space-y-2">
        {items.map((item, idx) => (
          <div key={idx} className="flex gap-2 items-center">
            <input
              value={item.name}
              onChange={(e) => updateItem(setter, idx, "name", e.target.value)}
              placeholder="Name (e.g. Salary)"
              className="input-plain flex-1 text-sm"
              required
            />
            <input
              type="number"
              value={item.amount}
              onChange={(e) => updateItem(setter, idx, "amount", e.target.value)}
              placeholder="₹ Amount"
              className="input-plain w-32 text-sm"
              min="0"
              required
            />
            <select
              value={item.type}
              onChange={(e) => updateItem(setter, idx, "type", e.target.value)}
              className="input-plain w-28 text-sm"
            >
              <option value="fixed">Fixed</option>
              <option value="variable">Variable</option>
            </select>
            {items.length > 1 && (
              <button
                type="button"
                onClick={() => removeItem(setter, idx)}
                className="size-9 flex items-center justify-center text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
              >
                <Trash2 className="size-4" />
              </button>
            )}
          </div>
        ))}
      </div>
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
        <div>
          <p className="font-bold brand text-gray-800">Financial Profile</p>
          <p className="text-xs text-gray-400">Add your monthly income & expenses</p>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-2xl mx-auto">

          <div className="flex items-center gap-3 mb-6">
            <div className="size-12 rounded-xl bg-gradient-to-br from-emerald-500 to-green-600 flex items-center justify-center">
              <PiggyBank className="size-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold brand text-gray-800">Complete Your Profile</h1>
              <p className="text-sm text-gray-400">This helps AI give you personalized advice</p>
            </div>
          </div>

          {error && (
            <div className="mb-5 px-4 py-3 bg-red-50 border border-red-200 text-red-600 text-sm rounded-xl">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">

            <ItemList title="💰 Income Sources"   items={income}      setter={setIncome}      color="text-emerald-700" />
            <div className="border-t border-gray-100 my-4" />
            <ItemList title="💸 Expenses"         items={expenses}    setter={setExpenses}    color="text-red-700" />
            <div className="border-t border-gray-100 my-4" />
            <ItemList title="🏦 Savings / Goals"  items={savings}     setter={setSavings}     color="text-blue-700" />
            <div className="border-t border-gray-100 my-4" />

            <div className="mb-6">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold brand text-gray-800">📋 Liabilities (optional)</h3>
                <button
                  type="button"
                  onClick={() => addItem(setLiabilities)}
                  className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-semibold"
                >
                  <Plus className="size-3.5" /> Add
                </button>
              </div>
              {liabilities.length === 0 ? (
                <p className="text-sm text-gray-400 italic">No liabilities — great!</p>
              ) : (
                <div className="space-y-2">
                  {liabilities.map((item, idx) => (
                    <div key={idx} className="flex gap-2 items-center">
                      <input
                        value={item.name}
                        onChange={(e) => updateItem(setLiabilities, idx, "name", e.target.value)}
                        placeholder="Name (e.g. Car Loan)"
                        className="input-plain flex-1 text-sm"
                      />
                      <input
                        type="number"
                        value={item.amount}
                        onChange={(e) => updateItem(setLiabilities, idx, "amount", e.target.value)}
                        placeholder="₹ Amount"
                        className="input-plain w-32 text-sm"
                        min="0"
                      />
                      <button
                        type="button"
                        onClick={() => removeItem(setLiabilities, idx)}
                        className="size-9 flex items-center justify-center text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* ✅ type="submit" */}
            <button type="submit" className="btn" disabled={saving}>
              {saving ? "Saving..." : "Save Financial Profile"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}