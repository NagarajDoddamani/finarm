import { useNavigate } from "react-router-dom";

export default function Signup() {
  const navigate = useNavigate();

  const handleSignup = (e) => {
    e.preventDefault();

    // TODO: connect backend
    navigate("/verify-email");
  };

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <h2 style={styles.title}>Create Account</h2>

        <form onSubmit={handleSignup} style={styles.form}>
          <input placeholder="Name" style={styles.input} required />
          <input placeholder="Email" type="email" style={styles.input} required />
          <input placeholder="Password" type="password" style={styles.input} required />
          <input placeholder="Confirm Password" type="password" style={styles.input} required />

          <button type="submit" style={styles.primaryBtn}>
            Sign Up
          </button>
        </form>

        <div style={styles.divider}>OR</div>

        <button style={styles.googleBtn}>
          Continue with Google
        </button>

        <p style={styles.footerText}>
          Already have an account?{" "}
          <span style={styles.link} onClick={() => navigate("/login")}>
            Login
          </span>
        </p>
      </div>
    </div>
  );
}

const styles = {
  container: {
    height: "100vh",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    background: "#0F172A",
  },
  card: {
    background: "#1E293B",
    padding: "30px",
    borderRadius: "12px",
    width: "350px",
    color: "white",
    boxShadow: "0 0 20px rgba(0,0,0,0.3)",
  },
  title: {
    textAlign: "center",
    marginBottom: "20px",
  },
  form: {
    display: "flex",
    flexDirection: "column",
    gap: "12px",
  },
  input: {
    padding: "10px",
    borderRadius: "8px",
    border: "1px solid #334155",
    background: "#0F172A",
    color: "white",
  },
  primaryBtn: {
    padding: "12px",
    background: "#22C55E",
    border: "none",
    borderRadius: "8px",
    cursor: "pointer",
    color: "white",
    fontWeight: "bold",
  },
  divider: {
    textAlign: "center",
    margin: "15px 0",
    color: "#94A3B8",
  },
  googleBtn: {
    padding: "12px",
    borderRadius: "8px",
    border: "1px solid #22C55E",
    background: "transparent",
    color: "#22C55E",
    cursor: "pointer",
  },
  footerText: {
    marginTop: "15px",
    textAlign: "center",
    fontSize: "14px",
  },
  link: {
    color: "#22C55E",
    cursor: "pointer",
  },
};