import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const features = [
  { icon: "⌁", title: "Resume intelligence", text: "Turn your experience into a sharper, searchable profile." },
  { icon: "✳", title: "Relevant opportunities", text: "Surface roles that line up with your skills and direction." },
  { icon: "→", title: "Application clarity", text: "Keep every opportunity and next step in one place." },
];

export default function Home() {
  const navigate = useNavigate();
  const { isAuthenticated, logout } = useAuth();
  const primaryPath = isAuthenticated ? "/dashboard" : "/signup";

  return (
    <div className="home-page">
      <nav className="site-nav" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
          <span className="brand-mark" aria-hidden="true">✦</span>
          <span className="brand-name">JobTrack<span> AI</span></span>
        </div>
        <div className="site-nav-actions">
          {isAuthenticated ? (
            <>
              <button className="button-primary" onClick={() => navigate("/dashboard")} style={{ padding: "11px 16px" }}>Open dashboard <span aria-hidden="true">→</span></button>
              <button className="button-secondary" onClick={logout} style={{ padding: "10px 15px" }}>Log out</button>
            </>
          ) : (
            <>
              <button className="button-secondary" onClick={() => navigate("/login")} style={{ padding: "10px 15px" }}>Log in</button>
              <button className="button-primary" onClick={() => navigate("/signup")} style={{ padding: "11px 16px" }}>Create account <span aria-hidden="true">→</span></button>
            </>
          )}
        </div>
      </nav>

      <section className="home-hero">
        <div className="eyebrow"><span className="eyebrow-dot" /> A more intentional job search</div>
        <h1>Make your next move<br /><span className="gradient-ink">with a clearer signal.</span></h1>
        <p>Find work that fits, understand why it fits, and keep your search moving from first look to final offer.</p>
        <div className="hero-actions">
          <button className="button-primary" onClick={() => navigate(primaryPath)} style={{ padding: "14px 20px" }}>Start your search <span aria-hidden="true">→</span></button>
          {isAuthenticated && <button className="button-secondary" onClick={() => navigate("/applications")} style={{ padding: "13px 18px" }}>View applications</button>}
        </div>
        <div className="hero-proof"><span>Resume-based matching</span><span>Live job catalog</span><span>Application tracking</span></div>
      </section>

      <section className="home-feature-grid" aria-label="What JobTrack AI does">
        {features.map((feature) => (
          <article className="feature-tile" key={feature.title}>
            <div className="feature-icon" aria-hidden="true">{feature.icon}</div>
            <h3>{feature.title}</h3>
            <p>{feature.text}</p>
          </article>
        ))}
      </section>
    </div>
  );
}
