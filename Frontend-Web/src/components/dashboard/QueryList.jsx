export default function QueryList({ queries }) {
  if (!queries.length) return null;

  return (
    <div className="bg-white rounded-2xl p-6 shadow mb-8">
      <h2 className="font-bold mb-4">Recent Queries</h2>

      {queries.map((q, index) => (
        <div key={index} className="border p-3 rounded mb-2">
          <p className="font-medium">{q.question}</p>
          <p className="text-sm text-gray-600">{q.answer}</p>
        </div>
      ))}
    </div>
  );
}