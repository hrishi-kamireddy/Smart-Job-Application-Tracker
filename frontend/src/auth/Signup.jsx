import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";
import toast from "react-hot-toast"

export default function Signup() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  //const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleConfirmPasswordChange = (e) => {
    const value = e.target.value;
    setConfirmPassword(value);

    if (value && value !== password) {
      setError("Passwords don't match");
    } else {
      setError("");
    }
  };

  const handlePasswordChange = (e) => {
    const value = e.target.value;
    setPassword(value);

    if (confirmPassword && value !== confirmPassword) {
      setError("Passwords don't match");
    } else {
      setError("");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (password !== confirmPassword) {
      setError("Passwords don't match");
      return;
    }

    try {
      const res = await api.post("/signup", {
        email: email,
        password: password,
      });
      toast.success("User created successfully! Redirecting to login...");
      setError("");

      setTimeout(() => {
        navigate("/login");
      }, 2000);
    } catch (err) {
      console.error(err.response?.data);
      toast.error(err.response?.data?.detail || "Signup failed");
    }
  };

  return (
    <div style={{
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      minHeight: "100vh",
      padding: "20px"
    }}>
      <div style={{
        background: "rgba(255, 255, 255, 0.95)",
        backdropFilter: "blur(10px)",
        borderRadius: "16px",
        padding: "40px",
        width: "100%",
        maxWidth: "400px",
        boxShadow: "0 8px 32px rgba(0, 0, 0, 0.3)",
      }}>
        <h1 style={{ marginBottom: "30px", textAlign: "center", color: "#1a1a1a", fontSize: "28px" }}>
          Create Account
        </h1>
        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: "20px" }}>
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              style={{
                width: "100%",
                padding: "12px",
                fontSize: "16px",
                border: "1px solid #e0e0e0",
                borderRadius: "8px",
                backgroundColor: "white",
              }}
            />
          </div>
          <div style={{ marginBottom: "20px" }}>
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={handlePasswordChange}
              required
              style={{
                width: "100%",
                padding: "12px",
                fontSize: "16px",
                border: "1px solid #e0e0e0",
                borderRadius: "8px",
                backgroundColor: "white",
              }}
            />
          </div>
          <div style={{ marginBottom: "10px" }}>
            <input
              type="password"
              placeholder="Confirm Password"
              value={confirmPassword}
              onChange={handleConfirmPasswordChange}
              required
              style={{
                width: "100%",
                padding: "12px",
                fontSize: "16px",
                border: error ? "1px solid #ef4444" : "1px solid #e0e0e0",
                borderRadius: "8px",
                backgroundColor: "white",
              }}
            />
          </div>

          {error && (
            <p style={{ color: "#ef4444", fontSize: "14px", marginBottom: "20px" }}>
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={!!error}
            style={{
              width: "100%",
              padding: "14px",
              fontSize: "16px",
              fontWeight: "600",
              background: error
                ? "linear-gradient(135deg, #9ca3af 0%, #6b7280 100%)"
                : "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
              color: "white",
              border: "none",
              borderRadius: "8px",
              cursor: error ? "not-allowed" : "pointer",
              boxShadow: error
                ? "none"
                : "0 4px 15px rgba(102, 126, 234, 0.4)",
              transition: "all 0.3s ease",
              opacity: error ? 0.6 : 1,
            }}
            onMouseOver={(e) => {
              if (!error) {
                e.target.style.transform = "translateY(-2px)";
                e.target.style.boxShadow = "0 6px 20px rgba(102, 126, 234, 0.6)";
              }
            }}
            onMouseOut={(e) => {
              if (!error) {
                e.target.style.transform = "translateY(0)";
                e.target.style.boxShadow = "0 4px 15px rgba(102, 126, 234, 0.4)";
              }
            }}
          >
            Sign Up
          </button>
        </form>

{/*         {message && ( */}
{/*           <p style={{ */}
{/*             marginTop: "20px", */}
{/*             textAlign: "center", */}
{/*             color: message.includes("Error") ? "#ef4444" : "#10b981", */}
{/*             fontWeight: "500" */}
{/*           }}> */}
{/*             {message} */}
{/*           </p> */}
{/*         )} */}

        <p style={{ marginTop: "24px", textAlign: "center", color: "#666" }}>
          Already have an account?{" "}
          <a
            href="/login"
            style={{
              color: "#667eea",
              textDecoration: "none",
              fontWeight: "600"
            }}
          >
            Login here
          </a>
        </p>
      </div>
    </div>
  );
}