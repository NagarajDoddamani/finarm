import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../services/api";

export default function Query() {
  const navigate = useNavigate();

  const [query, setQuery] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState(null);

  // ✅ LOAD USER FINANCIAL SUMMARY
  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get("/finance/analysis");
        setAnalysis(res.data);
      } catch (err) {
        console.error(err);
      }
    };

    load();
  }, []);

  // ✅ PROMPT ENGINEERING
  const buildPrompt = (userQuery) => {
    return `
You are a financial advisor AI.

User Financial Summary:
- Income: ₹${analysis?.income || 0}
- Expenses: ₹${analysis?.expenses || 0}
- Savings: ₹${analysis?.savings || 0}

User Question:
"${userQuery}"

Instructions:
- Give precise, practical advice
- Keep answer under 5 lines
- Suggest actionable steps
- Avoid generic answers
`;
  };

  // ✅ HANDLE SUBMIT
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;

    const userMessage = { role: "user", text: query };

    setMessages((prev) => [...prev, userMessage]);
    setLoading(true);

    try {
      const prompt = buildPrompt(query);

      const res = await api.post("/ai/query", {
        prompt,
      });

      const aiMessage = {
        role: "ai",
        text: res.data.response,
      };

      setMessages((prev) => [...prev, aiMessage]);
      setQuery("");

    } catch (err) {
      console.error(err);
      alert("AI failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex flex-col">

      {/* HEADER */}
      <div className="p-4 bg-white shadow flex justify-between items-center">
        <h1 className="text-xl font-bold">FinArmor AI</h1>
        <button
          onClick={() => navigate("/dashboard")}
          className="text-sm text-gray-500"
        >
          Back
        </button>
      </div>

      {/* CHAT AREA */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 max-w-3xl mx-auto w-full">

        {messages.length === 0 && (
          <p className="text-center text-gray-400 mt-10">
            Ask anything about your finances 💡
          </p>
        )}

        {messages.map((msg, i) => (
          <div
            key={i}
            className={`p-3 rounded-xl max-w-lg ${
              msg.role === "user"
                ? "bg-blue-600 text-white ml-auto"
                : "bg-white shadow"
            }`}
            style={{ whiteSpace: "pre-line" }}
          >
            {msg.text}
          </div>
        ))}

        {loading && (
          <div className="bg-white p-3 rounded-xl shadow w-fit">
            Thinking...
          </div>
        )}
      </div>

      {/* INPUT */}
      <form
        onSubmit={handleSubmit}
        className="p-4 bg-white border-t flex gap-2"
      >
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ask about saving, investing, expenses..."
          className="flex-1 p-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
        />

        <button
          type="submit"
          className="bg-blue-600 text-white px-5 rounded-xl"
        >
          Send
        </button>
      </form>
    </div>
  );
}
