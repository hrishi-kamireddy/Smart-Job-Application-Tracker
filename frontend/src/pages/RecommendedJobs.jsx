import { useEffect, useMemo, useState } from "react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast"

export default function Applications() {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingStatusId, setEditingStatusId] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const { isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }

    fetchApplications();
  }, [isAuthenticated]);

  const fetchApplications = () => {
    setLoading(true);
    api
      .get("/applications")
      .then((res) => {
        setApplications(res.data);
        setLoading(false);
      })
      .catch((err) => {
        console.error(err);
        setLoading(false);
        if (err.response?.status === 401) {
          logout();
          navigate("/login");
        }
      });
  };

  const handleStatusChange = async (applicationId, newStatus) => {
    try {
      await api.patch(`/applications/${applicationId}/status`, {
        status: newStatus
      });

      // Update local state
      setApplications(prev =>
        prev.map(app =>
          app.application_id === applicationId
            ? { ...app, status: newStatus }
            : app
        )
      );

      setEditingStatusId(null);
      toast.success(`Status updated to ${newStatus}`);
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.detail || "Failed to update status");
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const getStatusColor = (status) => {
    switch (status.toLowerCase()) {
      case "applied":
        return "#6366f1";
      case "interview":
        return "#f59e0b";
      case "accepted":
        return "#10b981";
      case "rejected":
        return "#ef4444";
      default:
        return "#6b7280";
    }
  };

  const statusOptions = [
    "applied",
    "interview",
    "accepted",
    "rejected"
  ];

  const filteredApplications = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return applications.filter((app) => {
      const status = (app.status || "").toLowerCase();
      const statusMatches = statusFilter === "all"
        || status === statusFilter
        || (statusFilter === "approved" && status === "accepted");
      const text = [app.job_title, app.company, status, status === "accepted" ? "approved" : ""]
        .filter(Boolean).join(" ").toLowerCase();
      return statusMatches && (!query || text.includes(query));
    });
  }, [applications, searchTerm, statusFilter]);

  return (
    <div className="applications-page" style={{
      minHeight: "100vh",
      padding: "20px",
      color: "white"
    }}>
      <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
        <div className="applications-header" style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "40px"
        }}>
          <h1 style={{ fontSize: "32px", fontWeight: "700" }}>My Applications</h1>
          <div style={{ display: "flex", gap: "15px" }}>
            <button
              onClick={() => navigate("/")}
              style={{ padding: "10px 20px", background: "transparent", border: "2px solid rgba(107, 70, 193, 0.5)", borderRadius: "8px", color: "white", fontWeight: "600", cursor: "pointer" }}
            >Home</button>
            <button
              onClick={() => navigate("/dashboard")}
              style={{
                padding: "10px 20px",
                background: "transparent",
                border: "2px solid rgba(107, 70, 193, 0.5)",
                borderRadius: "8px",
                color: "white",
                fontWeight: "600",
                cursor: "pointer",
                transition: "all 0.2s ease"
              }}
            >
              Back to Dashboard
            </button>
            <button
              onClick={() => { logout(); navigate("/login"); }}
              style={{
                padding: "10px 20px",
                background: "transparent",
                border: "2px solid rgba(107, 70, 193, 0.5)",
                borderRadius: "8px",
                color: "white",
                fontWeight: "600",
                cursor: "pointer",
                transition: "all 0.2s ease"
              }}
            >
              Logout
            </button>
          </div>
        </div>

        {loading && (
          <p style={{ color: "rgba(255,255,255,0.6)", textAlign: "center", marginTop: "40px" }}>
            Loading your applications...
          </p>
        )}

        {!loading && applications.length === 0 && (
          <div style={{
            textAlign: "center",
            padding: "60px 40px",
            background: "rgba(30, 20, 50, 0.5)",
            border: "2px solid rgba(107, 70, 193, 0.3)",
            borderRadius: "16px",
            maxWidth: "600px",
            margin: "40px auto"
          }}>
            <div style={{
              fontSize: "60px",
              marginBottom: "20px"
            }}>
              📭
            </div>
            <h3 style={{ fontSize: "24px", marginBottom: "12px", color: "#a78bfa" }}>
              No applications yet
            </h3>
            <p style={{ color: "rgba(255,255,255,0.5)", marginBottom: "30px" }}>
              Start applying to jobs from the dashboard!
            </p>
            <button
              onClick={() => navigate("/dashboard")}
              style={{
                padding: "12px 30px",
                background: "linear-gradient(135deg, #6b46c1 0%, #4c1d95 100%)",
                border: "none",
                borderRadius: "8px",
                color: "white",
                fontWeight: "600",
                fontSize: "16px",
                cursor: "pointer",
                boxShadow: "0 4px 20px rgba(107, 70, 193, 0.5)"
              }}
            >
              Browse Jobs
            </button>
          </div>
        )}

        {!loading && applications.length > 0 && (
          <div>
            <div className="applications-tools">
              <label className="applications-search-wrap">
                <span aria-hidden="true">⌕</span>
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  placeholder="Search jobs, companies, or status…"
                  aria-label="Search applications by job, company, or status"
                />
              </label>
              <label className="applications-filter-wrap">
                <span>Status</span>
                <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter applications by status">
                  <option value="all">All statuses</option>
                  <option value="applied">Applied</option>
                  <option value="interview">Interview</option>
                  <option value="rejected">Rejected</option>
                  <option value="approved">Approved</option>
                </select>
              </label>
              <p className="applications-result-count">
                Showing {filteredApplications.length} of {applications.length} application{applications.length !== 1 ? "s" : ""}
              </p>
            </div>

            {filteredApplications.length ? <div style={{ display: "grid", gap: "20px" }}>
              {filteredApplications.map((app) => (
                <div className="application-card"
                  key={app.application_id}
                  style={{
                    padding: "24px",
                    background: "rgba(30, 20, 50, 0.5)",
                    border: "2px solid rgba(107, 70, 193, 0.3)",
                    borderRadius: "16px",
                    transition: "all 0.2s ease"
                  }}
                >
                  <div style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "start",
                    marginBottom: "16px"
                  }}>
                    <div>
                      <h3 style={{
                        margin: "0 0 8px 0",
                        fontSize: "20px",
                        fontWeight: "600",
                        color: "white"
                      }}>
                        {app.job_title}
                      </h3>
                      <p style={{
                        margin: "0",
                        color: "rgba(255,255,255,0.5)",
                        fontSize: "15px"
                      }}>
                        {app.company}
                      </p>
                    </div>

                    {/* Status Badge/Dropdown */}
                    {editingStatusId === app.application_id ? (
                      <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                        <select
                          defaultValue={app.status}
                          onChange={(e) => handleStatusChange(app.application_id, e.target.value)}
                          style={{
                            padding: "8px 12px",
                            background: "rgba(107, 70, 193, 0.2)",
                            border: "2px solid rgba(107, 70, 193, 0.5)",
                            borderRadius: "8px",
                            color: "white",
                            fontSize: "14px",
                            fontWeight: "600",
                            cursor: "pointer",
                            textTransform: "capitalize",
                            outline: "none"
                          }}
                        >
                          {statusOptions.map(status => (
                            <option
                              key={status}
                              value={status}
                              style={{ background: "#1a1a2e" }}
                            >
                              {status}
                            </option>
                          ))}
                        </select>
                        <button
                          onClick={() => setEditingStatusId(null)}
                          style={{
                            padding: "8px 12px",
                            background: "transparent",
                            border: "2px solid rgba(107, 70, 193, 0.5)",
                            borderRadius: "8px",
                            color: "rgba(255,255,255,0.6)",
                            fontSize: "12px",
                            cursor: "pointer"
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <span
                        onClick={() => setEditingStatusId(app.application_id)}
                        style={{
                          backgroundColor: getStatusColor(app.status),
                          color: "white",
                          padding: "8px 16px",
                          borderRadius: "8px",
                          fontSize: "14px",
                          fontWeight: "600",
                          textTransform: "capitalize",
                          cursor: "pointer",
                          transition: "all 0.2s ease",
                          display: "inline-block"
                        }}
                        title="Click to update status"
                      >
                        {app.status}
                      </span>
                    )}
                  </div>

                  <div style={{
                    fontSize: "14px",
                    color: "rgba(255,255,255,0.4)",
                    marginBottom: "20px"
                  }}>
                    Applied on: {formatDate(app.applied_at)}
                  </div>

                  {/* Action Buttons */}
                  <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                    <button
                      onClick={() => setEditingStatusId(app.application_id)}
                      style={{
                        padding: "10px 20px",
                        fontSize: "14px",
                        background: "linear-gradient(135deg, #6b46c1 0%, #4c1d95 100%)",
                        border: "none",
                        borderRadius: "8px",
                        color: "white",
                        fontWeight: "600",
                        cursor: "pointer",
                        transition: "all 0.2s ease"
                      }}
                    >
                      Update Status
                    </button>
                    {app.apply_url && <a className="application-view-link" href={app.apply_url} target="_blank" rel="noreferrer">View job posting <span aria-hidden="true">→</span></a>}
                  </div>
                </div>
              ))}
            </div> : <div className="applications-no-results">No applications match those filters. Try another search or status.</div>}
          </div>
        )}
      </div>
    </div>
  );
}
