import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import toast from "react-hot-toast";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const rememberMeRef = useRef(rememberMe);
  const googleButtonRef = useRef(null);
  const { login, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

  rememberMeRef.current = rememberMe;

  useEffect(() => {
    if (!googleClientId || !googleButtonRef.current) return;

    const renderGoogleButton = () => {
      if (!window.google?.accounts?.id || !googleButtonRef.current) return;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async ({ credential }) => {
          try {
            await loginWithGoogle(credential, rememberMeRef.current);
            navigate("/");
          } catch (error) {
            toast.error(error.response?.data?.detail || "Google sign-in failed. Please try again.");
          }
        },
      });
      googleButtonRef.current.replaceChildren();
      window.google.accounts.id.renderButton(googleButtonRef.current, {
        theme: "outline", size: "large", shape: "rect", text: "continue_with", width: 340,
      });
    };

    if (window.google?.accounts?.id) {
      renderGoogleButton();
    } else {
      let script = document.getElementById("google-identity-services");
      if (!script) {
        script = document.createElement("script");
        script.id = "google-identity-services";
        script.src = "https://accounts.google.com/gsi/client";
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      }
      script.addEventListener("load", renderGoogleButton, { once: true });
    }
  }, [googleClientId, loginWithGoogle, navigate]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    try {
      await login(email, password, rememberMe);
      navigate("/");
    } catch (error) {
      console.error("Login error:", error);
      toast.error(error.response?.data?.detail || "We couldn't log you in. Please try again.");
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link className="auth-back" to="/">← Back to home</Link>
        <div className="brand-mark" aria-hidden="true">✦</div>
        <h1>Welcome back.</h1>
        <p className="auth-subtitle">Sign in and pick up your search where you left off.</p>
        <form className="auth-form" onSubmit={handleSubmit}>
          <label>Email address
            <input type="email" placeholder="you@example.com" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required />
          </label>
          <label>Password
            <input type="password" placeholder="Enter your password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required />
          </label>
          <label className="remember-me">
            <input type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} />
            <span>Remember me for 30 days</span>
          </label>
          <button className="button-primary" type="submit">Log in <span aria-hidden="true">→</span></button>
        </form>
        {googleClientId && <div className="google-login-section">
          <div className="login-divider"><span>or continue with</span></div>
          <div className="google-signin-button" ref={googleButtonRef} />
        </div>}
        <p className="auth-footer">New to JobTrack AI? <Link to="/signup">Create an account</Link></p>
      </section>
    </main>
  );
}
