import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api/axios";
import toast from "react-hot-toast";

export default function Signup() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (password !== confirmPassword) {
      setError("Passwords don't match");
      return;
    }
    try {
      await api.post("/signup", { email, password });
      toast.success("Account created. You can log in now.");
      navigate("/login");
    } catch (requestError) {
      toast.error(requestError.response?.data?.detail || "Signup failed");
    }
  };

  const updatePassword = (nextPassword) => {
    setPassword(nextPassword);
    setError(confirmPassword && nextPassword !== confirmPassword ? "Passwords don't match" : "");
  };

  const updateConfirmation = (nextPassword) => {
    setConfirmPassword(nextPassword);
    setError(nextPassword && nextPassword !== password ? "Passwords don't match" : "");
  };

  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link className="auth-back" to="/">← Back to home</Link>
        <div className="brand-mark" aria-hidden="true">✦</div>
        <h1>Build your next move.</h1>
        <p className="auth-subtitle">Create an account to match roles and keep every application in view.</p>
        <form className="auth-form" onSubmit={handleSubmit}>
          <label>Email address
            <input type="email" placeholder="you@example.com" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required />
          </label>
          <label>Password
            <input type="password" placeholder="Create a password" value={password} onChange={(event) => updatePassword(event.target.value)} autoComplete="new-password" required />
          </label>
          <label>Confirm password
            <input type="password" placeholder="Enter it one more time" value={confirmPassword} onChange={(event) => updateConfirmation(event.target.value)} autoComplete="new-password" required />
          </label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button-primary" type="submit" disabled={!!error}>Create account <span aria-hidden="true">→</span></button>
        </form>
        <p className="auth-footer">Already have an account? <Link to="/login">Log in</Link></p>
      </section>
    </main>
  );
}
