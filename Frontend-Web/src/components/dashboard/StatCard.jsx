export default function StatCard({ icon, title, value, onClick }) {
  return (
    <div
      onClick={onClick}
      className="bg-white rounded-2xl p-6 shadow cursor-pointer hover:scale-105 transition"
    >
      <div className="flex justify-between mb-2">
        <div className="text-blue-600">{icon}</div>
        <span className="font-bold">{value}</span>
      </div>
      <p>{title}</p>
    </div>
  );
}