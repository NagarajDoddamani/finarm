import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";

import Landing         from "./pages/Landing";
import Login           from "./pages/Login";
import Signup          from "./pages/Signup";
import Dashboard       from "./pages/Dashboard";
import PersonalDetails from "./pages/PersonalDetails";
import Query           from "./pages/Query";
import CompleteProfile from "./pages/CompleteProfile";

// ✅ Protect routes — redirect to /login if no token
function PrivateRoute({ children }) {
  const token = localStorage.getItem("token");
  return token ? children : <Navigate to="/login" replace />;
}

// ✅ Redirect logged-in users away from auth pages
function PublicRoute({ children }) {
  const token = localStorage.getItem("token");
  return token ? <Navigate to="/dashboard" replace /> : children;
}

function App() {
  return (
    <Router>
      <Routes>
        {/* Public */}
        <Route path="/" element={<Landing />} />
        <Route path="/login"  element={<PublicRoute><Login /></PublicRoute>} />
        <Route path="/signup" element={<PublicRoute><Signup /></PublicRoute>} />

        {/* Protected */}
        <Route path="/dashboard"        element={<PrivateRoute><Dashboard /></PrivateRoute>} />
        <Route path="/personal-details" element={<PrivateRoute><PersonalDetails /></PrivateRoute>} />
        <Route path="/query"            element={<PrivateRoute><Query /></PrivateRoute>} />
        <Route path="/complete-profile" element={<PrivateRoute><CompleteProfile /></PrivateRoute>} />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}

export default App;