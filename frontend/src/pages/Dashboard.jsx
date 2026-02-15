import { useEffect, useState } from "react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";

export default function Dashboard() {
  const [jobs, setJobs] = useState([]);
  const [resumeFile, setResumeFile] = useState(null);
  const [resumeUploaded, setResumeUploaded] = useState(false);
  const [appliedJobIds, setAppliedJobIds] = useState(new Set());
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [showUploadCard, setShowUploadCard] = useState(false);
  const [currentResumeInfo, setCurrentResumeInfo] = useState(null);
  const [resumeFilename, setResumeFilename] = useState("Resume.pdf");
  const { isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const fetchJobs = (query = "") => {
    setLoading(true);
    console.log("Fetching jobs with query:", query);
    api
      .get(`/jobs/recommended?search=${query}`)
      .then((res) => {
        console.log("Jobs fetched:", res.data);
        setJobs(res.data);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Error fetching jobs:", err);
        setLoading(false);
      });
  };

  const fetchApplications = () => {
    console.log("Fetching applications...");
    api
      .get("/applications")
      .then((res) => {
        console.log("Applications fetched:", res.data);
        const ids = new Set(res.data.map((app) => app.job_id));
        console.log("Applied job IDs:", Array.from(ids));
        setAppliedJobIds(ids);
      })
      .catch((err) => console.error("Error fetching applications:", err));
  };

  useEffect(() => {
    if (!isAuthenticated) {
      console.log("Not authenticated, redirecting to login");
      navigate("/login");
      return;
    }

    console.log("Fetching user info...");
    api
      .get("/me")
      .then((res) => {
        console.log("User info:", res.data);
        setResumeUploaded(res.data.has_resume);

        if (res.data.has_resume) {
          // Store resume info for display when replacing
          setCurrentResumeInfo({
            skills: res.data.skills || [],
            education: res.data.education || "Not specified",
            uploadedAt: res.data.created_at || new Date().toISOString()
          });
          setResumeFilename(res.data.resume_filename || "Resume.pdf"); // Get filename from backend
          console.log("Resume uploaded, fetching jobs...");
          fetchJobs();
          fetchApplications();
        } else {
          console.log("No resume uploaded yet");
        }
      })
      .catch((err) => {
        console.error("Error fetching user info:", err);
        if (err.response?.status === 401) {
          logout();
          navigate("/login");
        }
      });
  }, [isAuthenticated]);

  useEffect(() => {
    if (resumeUploaded && !showUploadCard) {
      const timeoutId = setTimeout(() => {
        fetchJobs(search);
      }, 500);

      return () => clearTimeout(timeoutId);
    }
  }, [search, resumeUploaded, showUploadCard]);

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    setIsDragging(false);

    const files = e.dataTransfer.files;
    if (files.length > 0 && files[0].type === "application/pdf") {
      setResumeFile(files[0]);
      setResumeFilename(files[0].name); // Store the filename
      await uploadResume(files[0]);
    } else {
      alert("Please upload a PDF file!");
    }
  };

  const handleFileSelect = async (e) => {
    const files = e.target.files;
    if (files.length > 0 && files[0].type === "application/pdf") {
      setResumeFile(files[0]);
      setResumeFilename(files[0].name); // Store the filename
      await uploadResume(files[0]);
    } else {
      alert("Please upload a PDF file!");
    }
  };

  const uploadResume = async (file) => {
    const formData = new FormData();
    formData.append("file", file);

    try {
      setIsAnalyzing(true);
      await api.post("/resume/upload", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      setTimeout(() => {
        setIsAnalyzing(false);
        alert("Resume uploaded successfully!");
        setResumeUploaded(true);
        setShowUploadCard(false);
        fetchJobs();
        fetchApplications();

        // Refresh user info to get new resume data
        api.get("/me").then((res) => {
          setCurrentResumeInfo({
            skills: res.data.skills || [],
            education: res.data.education || "Not specified",
            uploadedAt: new Date().toISOString()
          });
        });
      }, 1500);
    } catch (err) {
      console.error(err);
      setIsAnalyzing(false);
      alert(err.response?.data?.detail || "Failed to upload resume.");
    }
  };

  const handleEasyApply = async (job) => {
    // DEBUG: Check what the job object looks like
    console.log("Job object:", job);
    console.log("Has apply_url?", job.apply_url);
    console.log("Apply URL value:", job.apply_url);

    // Check if already applied
    if (appliedJobIds.has(job.id)) return alert("Already applied!");

    try {
      // If job has an external application URL, open it
      if (job.apply_url) {
        console.log("Opening URL:", job.apply_url);
        // Open the company's career page in a new tab
        window.open(job.apply_url, '_blank');

        // Still track the application in our database
        await api.post(`/easy/apply?job_id=${job.id}`);

        alert("Application page opened in a new tab! Please complete your application there.");
        setAppliedJobIds((prev) => new Set(prev).add(job.id));
      }
      // Fallback: just track in database (for jobs without apply_url)
      else {
        console.log("No apply_url found, just tracking");
        const res = await api.post(`/easy/apply?job_id=${job.id}`);
        alert(res.data.message || "Application tracked!");
        setAppliedJobIds((prev) => new Set(prev).add(job.id));
      }
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.detail || "Failed to apply");
    }
  };

  const handleReplaceResume = () => {
    // Fetch fresh resume data before showing the upload card
    api.get("/me").then((res) => {
      console.log("Fresh user data:", res.data);
      setCurrentResumeInfo({
        skills: res.data.skills || [],
        education: res.data.education || "Not specified",
        uploadedAt: res.data.created_at || new Date().toISOString()
      });
      setResumeFilename(res.data.resume_filename || "Resume.pdf"); // Get filename from backend
      setShowUploadCard(true);
    }).catch((err) => {
      console.error("Error fetching user data:", err);
      setShowUploadCard(true);
    });
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  return (
    <div style={{
      minHeight: "100vh",
      padding: "20px",
      color: "white"
    }}>
      <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "40px" }}>
          <h1 style={{ fontSize: "32px", fontWeight: "700" }}>Dashboard</h1>
          <div style={{ display: "flex", gap: "15px" }}>
            <button
              onClick={() => navigate("/applications")}
              style={{
                padding: "10px 20px",
                background: "transparent",
                border: "2px solid rgba(107, 70, 193, 0.5)",
                borderRadius: "8px",
                color: "white",
                fontWeight: "600",
                cursor: "pointer"
              }}
            >
              My Applications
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
                cursor: "pointer"
              }}
            >
              Logout
            </button>
          </div>
        </div>

        {/* Resume Upload Section - Beautiful UI */}
        {(!resumeUploaded || showUploadCard) && (
          <div style={{
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            minHeight: showUploadCard ? "auto" : "60vh",
            marginBottom: showUploadCard ? "40px" : "0"
          }}>
            <div style={{ maxWidth: "900px", width: "100%" }}>
              {showUploadCard && currentResumeInfo && (
                <div style={{
                  background: "rgba(30, 20, 50, 0.5)",
                  border: "2px solid rgba(107, 70, 193, 0.3)",
                  borderRadius: "16px",
                  padding: "24px",
                  marginBottom: "30px"
                }}>
                  <div style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "start",
                    marginBottom: "20px"
                  }}>
                    <div>
                      <h3 style={{ fontSize: "18px", fontWeight: "600", color: "#a78bfa", marginBottom: "8px" }}>
                        📄 {resumeFilename}
                      </h3>
                      <p style={{ fontSize: "14px", color: "rgba(255,255,255,0.4)", margin: 0 }}>
                        Uploaded on {formatDate(currentResumeInfo.uploadedAt)}
                      </p>
                    </div>
                    <button
                      onClick={() => setShowUploadCard(false)}
                      style={{
                        padding: "8px 16px",
                        background: "transparent",
                        border: "2px solid rgba(107, 70, 193, 0.5)",
                        borderRadius: "8px",
                        color: "rgba(255,255,255,0.6)",
                        fontSize: "14px",
                        fontWeight: "600",
                        cursor: "pointer"
                      }}
                    >
                      Cancel
                    </button>
                  </div>

                  <div style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: "20px"
                  }}>
                    <div>
                      <p style={{ fontSize: "13px", color: "rgba(255,255,255,0.4)", marginBottom: "8px" }}>
                        EXTRACTED SKILLS
                      </p>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                        {currentResumeInfo.skills.length > 0 ? (
                          currentResumeInfo.skills.slice(0, 8).map((skill, idx) => (
                            <span
                              key={idx}
                              style={{
                                padding: "4px 12px",
                                background: "rgba(124, 58, 237, 0.3)",
                                border: "1px solid rgba(124, 58, 237, 0.5)",
                                borderRadius: "6px",
                                fontSize: "12px",
                                color: "#a78bfa"
                              }}
                            >
                              {skill}
                            </span>
                          ))
                        ) : (
                          <span style={{ fontSize: "14px", color: "rgba(255,255,255,0.3)" }}>
                            No skills extracted
                          </span>
                        )}
                        {currentResumeInfo.skills.length > 8 && (
                          <span style={{ fontSize: "12px", color: "rgba(255,255,255,0.4)" }}>
                            +{currentResumeInfo.skills.length - 8} more
                          </span>
                        )}
                      </div>
                    </div>

                    <div>
                      <p style={{ fontSize: "13px", color: "rgba(255,255,255,0.4)", marginBottom: "8px" }}>
                        EDUCATION
                      </p>
                      <p style={{ fontSize: "14px", color: "rgba(255,255,255,0.6)" }}>
                        {currentResumeInfo.education}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                style={{
                  background: isDragging
                    ? "rgba(107, 70, 193, 0.25)"
                    : "rgba(30, 20, 50, 0.5)",
                  border: isDragging
                    ? "2px solid rgba(124, 58, 237, 0.8)"
                    : "2px solid rgba(107, 70, 193, 0.3)",
                  borderRadius: "24px",
                  padding: "50px",
                  textAlign: "center",
                  transition: "all 0.3s ease"
                }}
              >
                {/* Analyzing Animation */}
                {isAnalyzing && (
                  <div style={{
                    background: "linear-gradient(135deg, #6b46c1 0%, #4c1d95 100%)",
                    borderRadius: "12px",
                    padding: "16px 24px",
                    marginBottom: "30px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "15px",
                    fontSize: "16px",
                    fontWeight: "600"
                  }}>
                    <div style={{
                      width: "20px",
                      height: "20px",
                      border: "3px solid rgba(255,255,255,0.3)",
                      borderTop: "3px solid white",
                      borderRadius: "50%",
                      animation: "spin 1s linear infinite"
                    }}></div>
                    Analyzing Resume...
                  </div>
                )}

                {/* Upload Icon */}
                <div style={{
                  width: "120px",
                  height: "120px",
                  background: "linear-gradient(135deg, #7c3aed 0%, #6b46c1 100%)",
                  borderRadius: "16px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "50px",
                  boxShadow: "0 10px 40px rgba(124, 58, 237, 0.5)",
                  margin: "0 auto 30px"
                }}>
                  📄
                </div>

                <h3 style={{
                  fontSize: "24px",
                  fontWeight: "600",
                  color: "#a78bfa",
                  marginBottom: "12px"
                }}>
                  {showUploadCard ? "Upload New Resume" : "Upload Your Resume"}
                </h3>

                <p style={{
                  fontSize: "16px",
                  color: "rgba(255,255,255,0.5)",
                  marginBottom: "30px",
                  lineHeight: "1.5"
                }}>
                  {showUploadCard
                    ? "Replace your current resume with a new one to update your job matches"
                    : "Drag and drop your PDF resume here, or click browse to select a file"
                  }
                </p>

                {/* Browse Button */}
                <label style={{
                  display: "inline-block",
                  padding: "14px 40px",
                  background: "linear-gradient(135deg, #6b46c1 0%, #4c1d95 100%)",
                  border: "none",
                  borderRadius: "12px",
                  color: "white",
                  fontSize: "16px",
                  fontWeight: "600",
                  cursor: "pointer",
                  boxShadow: "0 4px 20px rgba(107, 70, 193, 0.5)",
                  transition: "all 0.3s ease"
                }}>
                  Browse Files
                  <input
                    type="file"
                    accept="application/pdf"
                    onChange={handleFileSelect}
                    style={{ display: "none" }}
                  />
                </label>

                <style>
                  {`
                    @keyframes spin {
                      0% { transform: rotate(0deg); }
                      100% { transform: rotate(360deg); }
                    }
                  `}
                </style>
              </div>
            </div>
          </div>
        )}

        {/* Recommended Jobs Section */}
        {resumeUploaded && !showUploadCard && (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
              <h2 style={{ fontSize: "24px", fontWeight: "600" }}>Recommended Jobs</h2>
              <button
                onClick={handleReplaceResume}
                style={{
                  padding: "10px 20px",
                  background: "transparent",
                  border: "2px solid rgba(107, 70, 193, 0.5)",
                  borderRadius: "8px",
                  color: "white",
                  fontWeight: "600",
                  cursor: "pointer"
                }}
              >
                Upload New Resume
              </button>
            </div>

            {/* Search Bar */}
            <div style={{ marginBottom: "30px" }}>
              <input
                type="text"
                placeholder="Search by title, company, or keywords..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{
                  width: "100%",
                  padding: "14px 20px",
                  fontSize: "16px",
                  background: "rgba(30, 20, 50, 0.5)",
                  border: "2px solid rgba(107, 70, 193, 0.3)",
                  borderRadius: "12px",
                  color: "white",
                  outline: "none"
                }}
              />
            </div>

            {loading && <p style={{ color: "rgba(255,255,255,0.6)" }}>Loading jobs...</p>}

            {!loading && jobs.length === 0 && (
              <p style={{ color: "rgba(255,255,255,0.6)" }}>No matching jobs found. Try adjusting your search.</p>
            )}

            {!loading && jobs.length > 0 && (
              <div>
                <p style={{ color: "rgba(255,255,255,0.5)", marginBottom: "20px", fontSize: "14px" }}>
                  Found {jobs.length} job{jobs.length !== 1 ? "s" : ""} matching your profile
                </p>
                {jobs.map((job) => (
                  <div
                    key={job.id}
                    style={{
                      marginBottom: "20px",
                      padding: "20px",
                      background: "rgba(30, 20, 50, 0.5)",
                      border: "2px solid rgba(107, 70, 193, 0.3)",
                      borderRadius: "16px",
                      opacity: appliedJobIds.has(job.id) ? 0.7 : 1,
                    }}
                  >
                    <div style={{ marginBottom: "12px" }}>
                      <strong style={{ fontSize: "20px", color: "white" }}>{job.title}</strong>
                      <span style={{ color: "rgba(255,255,255,0.5)", marginLeft: "12px" }}>— {job.company}</span>
                    </div>
                    <div style={{ marginBottom: "15px" }}>
                      <span
                        style={{
                          backgroundColor: job.match_score >= 70 ? "#10b981" : job.match_score >= 40 ? "#f59e0b" : "#ef4444",
                          color: "white",
                          padding: "6px 12px",
                          borderRadius: "6px",
                          fontSize: "14px",
                          fontWeight: "600"
                        }}
                      >
                        {job.match_score}% Match
                      </span>
                    </div>
                    <button
                      onClick={() => handleEasyApply(job)}
                      disabled={appliedJobIds.has(job.id)}
                      style={{
                        padding: "10px 24px",
                        background: appliedJobIds.has(job.id)
                          ? "rgba(107, 70, 193, 0.3)"
                          : "linear-gradient(135deg, #6b46c1 0%, #4c1d95 100%)",
                        color: "white",
                        border: "none",
                        borderRadius: "8px",
                        fontWeight: "600",
                        cursor: appliedJobIds.has(job.id) ? "not-allowed" : "pointer",
                        opacity: appliedJobIds.has(job.id) ? 0.6 : 1
                      }}
                    >
                      {appliedJobIds.has(job.id) ? "✓ Applied" : "Easy Apply"}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}