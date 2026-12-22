import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.PROD ? "/api" : (import.meta.env.VITE_API_URL || "http://localhost:8001"),
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  const method = (config.method || "get").toLowerCase();
  if (!["get", "head", "options"].includes(method)) {
    const csrfToken = localStorage.getItem("csrf_token") || sessionStorage.getItem("csrf_token");
    if (csrfToken) config.headers["X-CSRF-Token"] = csrfToken;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isAuthenticationRequest = ["/login", "/auth/google"].some((path) => error.config?.url?.endsWith(path));
    if (error.response?.status === 401 && !isAuthenticationRequest) {
      // Token expired or invalid
      localStorage.removeItem("token");
      sessionStorage.removeItem("token");
      localStorage.removeItem("auth_session");
      sessionStorage.removeItem("auth_session");
      localStorage.removeItem("csrf_token");
      sessionStorage.removeItem("csrf_token");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

export default api;
