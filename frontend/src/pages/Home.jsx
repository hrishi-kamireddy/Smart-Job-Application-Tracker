import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Home() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  return (
    <div style={{
      minHeight: "100vh",
      display: "flex",
      flexDirection: "column",
      color: "white",
      overflow: "hidden"
    }}>
      {/* Navigation Bar */}
      <nav style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        padding: "20px 60px",
        position: "relative",
        zIndex: 10
      }}>
        <div style={{
          display: "flex",
          alignItems: "center",
          gap: "10px",
          fontSize: "24px",
          fontWeight: "700"
        }}>
          <span style={{
            background: "linear-gradient(135deg, #6b46c1 0%, #4c1d95 100%)",
            padding: "8px 12px",
            borderRadius: "8px",
            fontSize: "20px"
          }}>
            📄
          </span>
          JobTrack AI
        </div>

        <div style={{
          display: "flex",
          gap: "20px",
          alignItems: "center"
        }}>
          {isAuthenticated ? (
            <button
              onClick={() => navigate("/dashboard")}
              style={{
                padding: "12px 28px",
                background: "linear-gradient(135deg, #6b46c1 0%, #4c1d95 100%)",
                border: "none",
                borderRadius: "50px",
                color: "white",
                fontWeight: "600",
                fontSize: "16px",
                cursor: "pointer",
                boxShadow: "0 4px 20px rgba(107, 70, 193, 0.5)"
              }}
            >
              Go to Dashboard
            </button>
          ) : (
            <>
              <button
                onClick={() => navigate("/login")}
                style={{
                  padding: "12px 28px",
                  background: "transparent",
                  border: "2px solid rgba(107, 70, 193, 0.5)",
                  borderRadius: "50px",
                  color: "white",
                  fontWeight: "600",
                  fontSize: "16px",
                  cursor: "pointer"
                }}
              >
                Login
              </button>
              <button
                onClick={() => navigate("/signup")}
                style={{
                  padding: "12px 28px",
                  background: "linear-gradient(135deg, #6b46c1 0%, #4c1d95 100%)",
                  border: "none",
                  borderRadius: "50px",
                  color: "white",
                  fontWeight: "600",
                  fontSize: "16px",
                  cursor: "pointer",
                  boxShadow: "0 4px 20px rgba(107, 70, 193, 0.5)"
                }}
              >
                Get started
              </button>
            </>
          )}
        </div>
      </nav>

      {/* Hero Section */}
      <div style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        padding: "0 60px",
        textAlign: "center",
        marginTop: "-40px"
      }}>
        <h1 style={{
          fontSize: "56px",
          fontWeight: "700",
          lineHeight: "1.1",
          marginBottom: "20px",
          maxWidth: "900px"
        }}>
          Turn Job Hunting Into{" "}
          <span style={{
            background: "linear-gradient(135deg, #7c3aed 0%, #a78bfa 100%)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            backgroundClip: "text"
          }}>
            Smart Applications
          </span>
          . Instantly.
        </h1>

        <p style={{
          fontSize: "18px",
          color: "rgba(255, 255, 255, 0.6)",
          marginBottom: "35px",
          maxWidth: "650px",
          lineHeight: "1.5"
        }}>
          AI-powered resume matching, one-click applications, and smart tracking—all in one place.
        </p>

        {/* CTA Button */}
        <div style={{
          display: "flex",
          alignItems: "center",
          gap: "0",
          background: "rgba(107, 70, 193, 0.15)",
          border: "2px solid rgba(107, 70, 193, 0.4)",
          borderRadius: "60px",
          padding: "6px",
          marginBottom: "50px"
        }}>
          <button
            onClick={() => navigate(isAuthenticated ? "/dashboard" : "/signup")}
            style={{
              padding: "14px 35px",
              background: "linear-gradient(135deg, #6b46c1 0%, #4c1d95 100%)",
              border: "none",
              borderRadius: "50px",
              color: "white",
              fontWeight: "600",
              fontSize: "16px",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "10px"
            }}
          >
            Start Tracking Your Jobs
            <span style={{ fontSize: "18px" }}>→</span>
          </button>
          <div style={{
            padding: "0 25px",
            color: "rgba(255, 255, 255, 0.5)",
            fontSize: "14px"
          }}>
            No credit card required
          </div>
        </div>

        {/* Feature Cards */}
        <div style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: "25px",
          maxWidth: "800px",
          width: "100%"
        }}>
          {/* Left Card - Resume Info (No Upload Functionality) */}
          <div style={{
            background: "rgba(30, 20, 50, 0.5)",
            border: "2px solid rgba(107, 70, 193, 0.3)",
            borderRadius: "20px",
            padding: "30px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center"
          }}>
            {/* Resume Icon */}
            <div style={{
              width: "80px",
              height: "80px",
              background: "linear-gradient(135deg, #7c3aed 0%, #6b46c1 100%)",
              borderRadius: "12px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "35px",
              boxShadow: "0 8px 30px rgba(124, 58, 237, 0.4)",
              marginBottom: "20px"
            }}>
              📄
            </div>

            {/* Informational Text */}
            <div style={{
              fontSize: "18px",
              fontWeight: "600",
              color: "#a78bfa",
              marginBottom: "12px",
              lineHeight: "1.3"
            }}>
              Upload Your Resume
            </div>
            <div style={{
              fontSize: "14px",
              color: "rgba(255,255,255,0.5)",
              lineHeight: "1.5"
            }}>
              Get closely matched jobs in seconds with our AI-powered matching algorithm
            </div>
          </div>

          {/* Right Card - Features List */}
          <div style={{
            background: "rgba(30, 20, 50, 0.5)",
            border: "2px solid rgba(107, 70, 193, 0.3)",
            borderRadius: "20px",
            padding: "30px"
          }}>
            <div style={{
              fontSize: "16px",
              fontWeight: "600",
              marginBottom: "20px",
              color: "#a78bfa"
            }}>
              ✨ AI-Powered Features
            </div>

            <div style={{
              display: "flex",
              flexDirection: "column",
              gap: "14px"
            }}>
              {[
                "Smart resume parsing",
                "Automatic skill extraction",
                "Job match scoring",
                "One-click applications"
              ].map((feature, idx) => (
                <div
                  key={idx}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    padding: "10px",
                    background: "transparent",
                    borderRadius: "10px"
                  }}
                >
                  <div style={{
                    width: "6px",
                    height: "6px",
                    background: "#7c3aed",
                    borderRadius: "50%",
                    boxShadow: "0 0 8px rgba(124, 58, 237, 0.8)"
                  }}></div>
                  <span style={{
                    fontSize: "14px",
                    color: "rgba(255,255,255,0.6)"
                  }}>
                    {feature}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}