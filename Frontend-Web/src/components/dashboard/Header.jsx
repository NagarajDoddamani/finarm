import { TrendingUp, User, LogOut } from "lucide-react";

export default function Header({ onProfile, onLogout }) {
  return (
    <header className="bg-white border-b sticky top-0 z-10">
      <div className="container mx-auto px-4 py-4 flex justify-between items-center">

        <div className="flex items-center gap-2">
          <div className="size-10 rounded-xl bg-gradient-to-br from-blue-600 to-purple-600 flex items-center justify-center">
            <TrendingUp className="text-white" />
          </div>
          <span className="text-xl font-semibold">FinArmor</span>
        </div>

        <div className="flex gap-3">
          <button onClick={onProfile} className="btn-outline">
            <User size={16} /> Profile
          </button>

          <button onClick={onLogout} className="btn-danger">
            <LogOut size={16} /> Logout
          </button>
        </div>
      </div>
    </header>
  );
}