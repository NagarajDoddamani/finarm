export default function AnalysisCard({ analysis }) {
  if (!analysis) return null;

  return (
    <div className="bg-white rounded-2xl p-6 shadow">
      <h2 className="font-bold mb-4">Financial Analysis</h2>

      <div className="grid md:grid-cols-3 gap-4">
        <Metric label="Income" value={`₹${analysis?.income || 0}`} />
        <Metric label="Expenses" value={`₹${analysis?.expenses || 0}`} />
        <Metric label="Savings" value={`₹${analysis?.savings || 0}`} />
      </div>

      {analysis?.recommendation && (
        <p className="mt-4 text-green-600 font-medium">
          {analysis.recommendation}
        </p>
      )}
    </div>
  );
}

function Metric({ label, value }) {
  return (
    <div className="p-4 border rounded-xl">
      <p className="text-gray-500 text-sm">{label}</p>
      <p className="font-bold">{value}</p>
    </div>
  );
}