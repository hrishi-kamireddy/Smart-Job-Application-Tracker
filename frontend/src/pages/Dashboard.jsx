import { useEffect, useRef, useState } from "react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";
import toast from 'react-hot-toast'

export default function Dashboard() {
  const pageSize = 50;
  const [jobs, setJobs] = useState([]);
  const [resumeFile, setResumeFile] = useState(null);
  const [resumeUploaded, setResumeUploaded] = useState(false);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [profileLoadError, setProfileLoadError] = useState("");
  const [savedResumes, setSavedResumes] = useState([]);
  const [showAllJobs, setShowAllJobs] = useState(false);
  const [appliedJobIds, setAppliedJobIds] = useState(new Set());
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const recommendedJobsCache = useRef(new Map());
  const jobsRequestId = useRef(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [showUploadCard, setShowUploadCard] = useState(false);
  const [currentResumeInfo, setCurrentResumeInfo] = useState(null);
  const [resumeFilename, setResumeFilename] = useState("Resume.pdf");
  const { isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const fetchJobs = (query = "", useResumeMatches = resumeUploaded, offset = page * pageSize) => {
    const requestId = ++jobsRequestId.current;
    const cacheKey = `${query.trim().toLowerCase()}::${offset}::${pageSize}`;
    if (useResumeMatches && recommendedJobsCache.current.has(cacheKey)) {
      setJobs(recommendedJobsCache.current.get(cacheKey));
      setLoading(false);
      return;
    }

    setLoading(true);
    api.get(useResumeMatches
      ? `/jobs/recommended?search=${encodeURIComponent(query)}&offset=${offset}&limit=${pageSize}`
      : `/jobs?search=${encodeURIComponent(query)}&offset=${offset}&limit=${pageSize}`)
      .then((res) => {
        if (requestId !== jobsRequestId.current) return;
        setJobs(res.data);
        if (useResumeMatches) {
          if (recommendedJobsCache.current.size >= 20) {
            recommendedJobsCache.current.delete(recommendedJobsCache.current.keys().next().value);
          }
          recommendedJobsCache.current.set(cacheKey, res.data);
        }
        setLoading(false);
      })
      .catch((err) => {
        if (requestId !== jobsRequestId.current) return;
        console.error("Error fetching jobs:", err);
        setLoading(false);
      });
  };

  const fetchApplications = () => {
    api
      .get("/applications")
      .then((res) => {
        const ids = new Set(res.data.map((app) => app.job_id));
        setAppliedJobIds(ids);
      })
      .catch((err) => console.error("Error fetching applications:", err));
  };

  const fetchResumes = () => api.get("/resumes").then((res) => setSavedResumes(res.data)).catch((err) => {
    console.error("Error fetching saved resumes:", err);
  });

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }

    api
      .get("/me")
      .then((res) => {
        setResumeUploaded(res.data.has_resume);
        setProfileLoadError("");
        setProfileLoaded(true);
        fetchResumes();

        if (res.data.has_resume) {
          // Store resume info for display when replacing
          setCurrentResumeInfo({
            skills: res.data.skills || [],
            education: res.data.education || "Not specified",
            uploadedAt: res.data.created_at || new Date().toISOString()
          });
          setResumeFilename(res.data.resume_filename || "Resume.pdf");
        }
        fetchApplications();
      })
      .catch((err) => {
        console.error("Error fetching user info:", err);
        if (err.response?.status === 401) {
          logout();
          navigate("/login");
        } else {
          setProfileLoadError("Couldn't load your saved resume settings. Please refresh and try again.");
        }
      });
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated && profileLoaded && !showUploadCard) {
      const delay = search ? 350 : 0;
      const timeoutId = setTimeout(() => {
        fetchJobs(search, resumeUploaded && !showAllJobs, page * pageSize);
      }, delay);

      return () => clearTimeout(timeoutId);
    }
  }, [search, resumeUploaded, showAllJobs, showUploadCard, isAuthenticated, profileLoaded, page]);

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
      setResumeFilename(files[0].name);
      await uploadResume(files[0]);
    } else {
      toast.error("Please upload a PDF file!");
    }
  };

  const handleFileSelect = async (e) => {
    const files = e.target.files;
    if (files.length > 0 && files[0].type === "application/pdf") {
      setResumeFile(files[0]);
      setResumeFilename(files[0].name);
      await uploadResume(files[0]);
    } else {
      toast.error("Please upload a PDF file!");
    }
  };

  const uploadResume = async (file) => {
    const formData = new FormData();
    formData.append("file", file);
    const toastId = toast.loading("Analyzing your resume...");
    try {
      setIsAnalyzing(true);
      await api.post("/resume/upload", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      recommendedJobsCache.current.clear();
      setIsAnalyzing(false);
      toast.success("Resume uploaded successfully!", { id: toastId });
      setResumeUploaded(true);
      setShowAllJobs(false);
      setShowUploadCard(false);
      setPage(0);
      fetchApplications();
      fetchResumes();
      api.get("/me").then((res) => {
        setCurrentResumeInfo({
          skills: res.data.skills || [],
          education: res.data.education || "Not specified",
          uploadedAt: new Date().toISOString()
        });
        setResumeFilename(res.data.resume_filename || file.name);
      });
    } catch (err) {
      console.error(err);
      setIsAnalyzing(false);
      toast.error(err.response?.data?.detail || "Failed to upload resume.", { id: toastId });
    }
  };

  const handleMarkApplied = async (job) => {
    if (appliedJobIds.has(job.id)) {
      return;
    }

    try {
      await api.post(`/easy/apply?job_id=${job.id}`);
      setAppliedJobIds((previous) => new Set(previous).add(job.id));
      toast.success("Marked as applied. You can update its status in My Applications.");
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.detail || "Couldn't update application status");
    }
  };

  const handleReplaceResume = () => {
    fetchResumes();
    api.get("/me").then((res) => {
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

  const handleActivateResume = async (resume) => {
    if (resume.active) return;
    try {
      await api.post(`/resume/${resume.id}/activate`);
      recommendedJobsCache.current.clear();
      setResumeUploaded(true);
      setShowAllJobs(false);
      setResumeFilename(resume.filename);
      setCurrentResumeInfo({ skills: resume.skills || [], education: resume.education || "Not specified", uploadedAt: resume.uploaded_at });
      fetchResumes();
      setPage(0);
      toast.success("Resume selected for recommendations.");
    } catch (error) {
      toast.error(error.response?.data?.detail || "Couldn't select that resume.");
    }
  };

  const handleDeleteResume = async (resume) => {
    if (!window.confirm(`Delete “${resume.filename}”? This only deletes this resume.`)) return;
    try {
      await api.delete(`/resume/${resume.id}`);
      recommendedJobsCache.current.clear();
      const refreshed = await api.get("/resumes");
      setSavedResumes(refreshed.data);
      const activeResume = refreshed.data.find((item) => item.active);
      setResumeUploaded(Boolean(activeResume));
      if (activeResume) {
        setResumeFilename(activeResume.filename);
        setCurrentResumeInfo({ skills: activeResume.skills || [], education: activeResume.education || "Not specified", uploadedAt: activeResume.uploaded_at });
      } else {
        setCurrentResumeInfo(null);
        setResumeFilename("Resume.pdf");
      }
      setShowUploadCard(false);
      setShowAllJobs(false);
      setPage(0);
      toast.success("Resume deleted.");
    } catch (error) {
      toast.error(error.response?.data?.detail || "Couldn't delete that resume.");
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

  return (
    <div className="dashboard-page" style={{
      minHeight: "100vh",
      padding: "20px",
      color: "white"
    }}>
      <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
        <div className="dashboard-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "40px" }}>
          <h1 style={{ fontSize: "32px", fontWeight: "700" }}>Dashboard</h1>
          <div style={{ display: "flex", gap: "15px" }}>
            <button
              onClick={() => navigate("/")}
              style={{ padding: "10px 20px", background: "transparent", border: "2px solid rgba(107, 70, 193, 0.5)", borderRadius: "8px", color: "white", fontWeight: "600", cursor: "pointer" }}
            >Home</button>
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
              {showUploadCard && savedResumes.length > 0 && (
                <section className="saved-resumes-panel" aria-label="Saved resumes">
                  <div className="saved-resumes-heading">
                    <h3>Saved resumes</h3>
                    <button className="button-secondary" onClick={() => setShowUploadCard(false)} style={{ padding: "8px 14px" }}>Done</button>
                  </div>
                  <p className="saved-resumes-hint">Choose which resume to use for job recommendations. Delete resumes one at a time.</p>
                  <div className="saved-resumes-list">
                    {savedResumes.map((resume) => (
                      <div className={`saved-resume-row${resume.active ? " is-active" : ""}`} key={resume.id}>
                        <button className="saved-resume-select" onClick={() => handleActivateResume(resume)} aria-pressed={resume.active}>
                          <span className="saved-resume-file">📄 {resume.filename}</span>
                          <span className="saved-resume-date">Uploaded {formatDate(resume.uploaded_at)}</span>
                        </button>
                        {resume.active && <span className="saved-resume-active">Using for matches</span>}
                        <button
                          type="button"
                          onClick={() => handleDeleteResume(resume)}
                          className="resume-delete-icon"
                          aria-label={`Delete ${resume.filename}`}
                          title={`Delete ${resume.filename}`}
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6" />
                          </svg>
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {showUploadCard && currentResumeInfo && (
                <div style={{
                  background: "rgba(30, 20, 50, 0.5)",
                  border: "2px solid rgba(107, 70, 193, 0.3)",
                  borderRadius: "16px",
                  padding: "24px",
                  marginBottom: "30px"
                }}>
                  <div style={{ marginBottom: "20px" }}>
                    <h3 style={{ fontSize: "18px", fontWeight: "600", color: "#a78bfa", marginBottom: "8px" }}>
                      📄 {resumeFilename}
                    </h3>
                    <p style={{ fontSize: "14px", color: "rgba(255,255,255,0.4)", margin: 0 }}>
                      Uploaded on {formatDate(currentResumeInfo.uploadedAt)}
                    </p>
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
                className="resume-drop"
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
                {!resumeUploaded && <button
                  onClick={() => document.getElementById("job-list")?.scrollIntoView({ behavior: "smooth" })}
                  style={{ display: "block", margin: "18px auto 0", background: "transparent", border: "none", color: "#c4b5fd", cursor: "pointer", fontSize: "14px" }}
                >Skip for now and browse jobs ↓</button>}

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
        {!showUploadCard && (
          <div id="job-list">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
              <h2 style={{ fontSize: "24px", fontWeight: "600" }}>{resumeUploaded && !showAllJobs ? "Recommended Jobs" : "All Jobs"}</h2>
              <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                {resumeUploaded && <button
                  onClick={() => { setShowAllJobs((current) => !current); setPage(0); }}
                  style={{ padding: "10px 20px", background: "transparent", border: "2px solid rgba(107, 70, 193, 0.5)", borderRadius: "8px", color: "white", fontWeight: "600", cursor: "pointer" }}
                >{showAllJobs ? "Show Recommended Jobs" : "Browse All Jobs"}</button>}
                {resumeUploaded && <button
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
                </button>}
              </div>
            </div>

            {/* Search Bar */}
            <div style={{ marginBottom: "30px" }}>
              <input
                type="text"
                placeholder="Search by title, company, or keywords..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(0); }}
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

            {!profileLoaded && !profileLoadError && <p role="status" style={{ color: "rgba(255,255,255,0.6)" }}>Loading your saved resume settings...</p>}
            {profileLoadError && <p role="alert" style={{ color: "#fca5a5" }}>{profileLoadError}</p>}
            {loading && <p role="status" style={{ color: "rgba(255,255,255,0.6)" }}>
              {resumeUploaded && !showAllJobs
                ? "Finding matches across the job catalog. The first match can take a little while; we’ll save it so future visits are faster."
                : "Loading jobs..."}
            </p>}

            {!loading && jobs.length === 0 && (
              <p style={{ color: "rgba(255,255,255,0.6)" }}>
                {resumeUploaded && !showAllJobs
                  ? "No jobs reached the 20% match threshold. Browse all jobs or try a different search."
                  : "No matching jobs found. Try adjusting your search."}
              </p>
            )}

            {!loading && jobs.length > 0 && (
              <div>
                <p style={{ color: "rgba(255,255,255,0.5)", marginBottom: "20px", fontSize: "14px" }}>
                  {resumeUploaded && !showAllJobs ? "Recommended matches" : "All available jobs"} · page {page + 1} · {jobs.length} listing{jobs.length !== 1 ? "s" : ""}
                </p>
                <p className="job-action-hint">Open a posting to apply. Mark it as applied only after you submit an application.</p>
                {jobs.map((job) => (
                  <div className="job-card"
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
                    {job.location && <p style={{ color: "rgba(255,255,255,0.55)", margin: "0 0 12px" }}>{job.location}</p>}
                    {job.description && <p className="job-description" style={{ color: "rgba(255,255,255,0.7)", lineHeight: 1.55, margin: "0 0 18px" }}>{job.description.length > 650 ? `${job.description.slice(0, 650)}…` : job.description}</p>}
                    {job.match_score != null && <div style={{ marginBottom: "15px" }}>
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
                    </div>}
                    <div className="job-actions">
                    {job.apply_url && <a className="job-apply-link" href={job.apply_url} target="_blank" rel="noreferrer">View &amp; apply <span aria-hidden="true">→</span></a>}
                    <button
                      className="button-secondary"
                      onClick={() => handleMarkApplied(job)}
                      disabled={appliedJobIds.has(job.id)}
                      style={{ padding: "10px 15px", fontSize: "13px", opacity: appliedJobIds.has(job.id) ? 0.6 : 1 }}
                    >
                      {appliedJobIds.has(job.id) ? "✓ Applied" : "Mark as applied"}
                    </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "center", gap: "12px", marginTop: "28px" }}>
              <button disabled={page === 0 || loading} onClick={() => setPage((current) => current - 1)} style={{ padding: "9px 18px", background: "transparent", border: "1px solid rgba(107,70,193,.5)", borderRadius: "8px", color: "white", cursor: page === 0 ? "not-allowed" : "pointer", opacity: page === 0 ? 0.45 : 1 }}>Previous</button>
              <button disabled={jobs.length < pageSize || loading} onClick={() => setPage((current) => current + 1)} style={{ padding: "9px 18px", background: "transparent", border: "1px solid rgba(107,70,193,.5)", borderRadius: "8px", color: "white", cursor: jobs.length < pageSize ? "not-allowed" : "pointer", opacity: jobs.length < pageSize ? 0.45 : 1 }}>Next</button>
            </div>
            <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "12px", marginTop: "24px" }}>
              Listings provided by <a href="https://www.arbeitnow.com/" target="_blank" rel="noreferrer" style={{ color: "#a78bfa" }}>Arbeitnow</a>, <a href="https://remoteok.com/" target="_blank" rel="noreferrer" style={{ color: "#a78bfa" }}>Remote OK</a>, <a href="https://jobseveryhour.com/" target="_blank" rel="noreferrer" style={{ color: "#a78bfa" }}>Jobs Every Hour</a>, <a href="https://www.amazon.jobs/en/search" target="_blank" rel="noreferrer" style={{ color: "#a78bfa" }}>Amazon Jobs</a>, and <a href="https://apply.careers.microsoft.com/" target="_blank" rel="noreferrer" style={{ color: "#a78bfa" }}>Microsoft Careers</a>.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
