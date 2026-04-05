import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Send, TrendingUp, Sparkles } from "lucide-react";
import { api } from "../services/api";

export default function Query() {
  const navigate = useNavigate();
  const bottomRef = useRef(null);

  const [query,    setQuery]    = useState("");
  const [messages, setMessages] = useState([]);
  const [loading,  setLoading]  = useState(false);
  const [analysis, setAnalysis] = useState(null);

  // Load financial context
  useEffect(() => {
    api.get("/finance/analysis")
      .then((res) => setAnalysis(res.data))
      .catch(console.error);
  }, []);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // Build enriched prompt with user's financial data
  const buildPrompt = (userQuery) => `
You are a financial advisor AI for FinArmor.

User Financial Summary:
- Income:   ₹${analysis?.income   || 0}
- Expenses: ₹${analysis?.expenses || 0}
- Savings:  ₹${analysis?.savings  || 0}

User Question:
"${userQuery}"

Instructions:
- Give precise, practical advice specific to this user's numbers
- Keep answer under 5 lines
- Suggest actionable next steps
- Avoid generic answers
`.trim();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!query.trim() || loading) return;

    const userMessage = { role: "user", text: query };
    setMessages((prev) => [...prev, userMessage]);
    setQuery("");
    setLoading(true);

    try {
      const res = await api.post("/ai/query", {
        prompt: buildPrompt(userMessage.text),
      });

      setMessages((prev) => [
        ...prev,
        { role: "ai", text: res.data.response || res.data.answer },
      ]);
    } catch (err) {
      console.error(err);
      setMessages((prev) => [
        ...prev,
        { role: "ai", text: "Sorry, I couldn't process that. Please try again." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const suggestions = [
    "How much should I save each month?",
    "Where should I invest my surplus?",
    "How do I build an emergency fund?",
    "What SIP amount is right for me?",
  ];

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">

      {/* HEADER */}
      <header className="bg-white border-b border-gray-100 px-4 py-4 flex items-center gap-3">
        <button
          onClick={() => navigate("/dashboard")}
          className="size-9 flex items-center justify-center rounded-xl hover:bg-gray-100 transition-all"
        >
          <ArrowLeft className="size-5 text-gray-500" />
        </button>
        <div className="flex items-center gap-2">
          <div className="size-9 rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 flex items-center justify-center">
            <Sparkles className="size-5 text-white" />
          </div>
          <div>
            <p className="font-bold brand text-gray-800 leading-none">FinArmor AI</p>
            <p className="text-xs text-gray-400">Your personal financial advisor</p>
          </div>
        </div>
      </header>

      {/* CHAT AREA */}
      <div className="flex-1 overflow-y-auto px-4 py-6 max-w-3xl mx-auto w-full space-y-4">

        {/* Empty state */}
        {messages.length === 0 && (
          <div className="flex flex-col items-center pt-8 pb-4 text-center">
            <div className="size-16 rounded-2xl bg-gradient-to-br from-blue-600 to-violet-600 flex items-center justify-center mb-4 shadow-lg shadow-blue-200">
              <TrendingUp className="size-8 text-white" />
            </div>
            <h2 className="text-xl font-bold brand text-gray-800 mb-2">Ask me anything</h2>
            <p className="text-gray-400 text-sm mb-8">
              I know your financial profile — ask for personalized advice.
            </p>

            {/* Suggestion chips */}
            <div className="flex flex-wrap justify-center gap-2">
              {suggestions.map((s) => (
                <button
                  key={s}
                  onClick={() => setQuery(s)}
                  className="px-4 py-2 bg-white border border-gray-200 rounded-xl text-sm text-gray-600 hover:border-blue-400 hover:text-blue-600 transition-all"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Messages */}
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`msg-in flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            {msg.role === "ai" && (
              <div className="size-8 rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 flex items-center justify-center mr-2 shrink-0 mt-1">
                <Sparkles className="size-4 text-white" />
              </div>
            )}
            <div
              className={`px-4 py-3 rounded-2xl max-w-lg text-sm leading-relaxed ${
                msg.role === "user"
                  ? "bg-gradient-to-br from-blue-600 to-violet-600 text-white rounded-br-sm"
                  : "bg-white border border-gray-100 text-gray-800 shadow-sm rounded-bl-sm"
              }`}
              style={{ whiteSpace: "pre-line" }}
            >
              {msg.text}
            </div>
          </div>
        ))}

        {/* Typing indicator */}
        {loading && (
          <div className="msg-in flex justify-start">
            <div className="size-8 rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 flex items-center justify-center mr-2 shrink-0">
              <Sparkles className="size-4 text-white" />
            </div>
            <div className="px-4 py-3 bg-white border border-gray-100 rounded-2xl rounded-bl-sm shadow-sm flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-blue-400 dot1 inline-block" />
              <span className="size-2 rounded-full bg-blue-400 dot2 inline-block" />
              <span className="size-2 rounded-full bg-blue-400 dot3 inline-block" />
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* INPUT BAR */}
      <div className="bg-white border-t border-gray-100 px-4 py-4">
        <form
          onSubmit={handleSubmit}
          className="max-w-3xl mx-auto flex gap-3 items-center"
        >
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask about saving, investing, expenses..."
            className="flex-1 px-4 py-3 bg-gray-100 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
          />
          <button
            type="submit"
            disabled={!query.trim() || loading}
            className="size-11 flex items-center justify-center bg-gradient-to-br from-blue-600 to-violet-600 text-white rounded-xl hover:opacity-90 disabled:opacity-40 transition-all"
          >
            <Send className="size-4" />
          </button>
        </form>
      </div>

    </div>
  );
}