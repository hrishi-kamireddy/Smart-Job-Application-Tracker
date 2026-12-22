import { createContext, useCallback, useContext, useState } from "react";
import api from "../api/axios";

const AuthContext = createContext();

// Remove bearer tokens left by older builds; sessions now use an HttpOnly cookie.
localStorage.removeItem("token");
sessionStorage.removeItem("token");

export const AuthProvider = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(
    !!(localStorage.getItem("auth_session") || sessionStorage.getItem("auth_session"))
  );

  const storeSession = useCallback((csrfToken, rememberMe) => {
    localStorage.removeItem("token");
    sessionStorage.removeItem("token");
    localStorage.removeItem("csrf_token");
    sessionStorage.removeItem("csrf_token");
    localStorage.removeItem("auth_session");
    sessionStorage.removeItem("auth_session");
    const storage = rememberMe ? localStorage : sessionStorage;
    storage.setItem("csrf_token", csrfToken);
    storage.setItem("auth_session", "true");
    setIsAuthenticated(true);
  }, []);

  const login = useCallback(async (email, password, rememberMe = false) => {
    const form = new URLSearchParams();
    form.append("username", email);
    form.append("password", password);
    form.append("remember_me", String(rememberMe));

    const res = await api.post("/login", form, {
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
    });

    storeSession(res.data.csrf_token, rememberMe);
  }, [storeSession]);

  const loginWithGoogle = useCallback(async (credential, rememberMe = false) => {
    const res = await api.post("/auth/google", { credential, remember_me: rememberMe });
    storeSession(res.data.csrf_token, rememberMe);
  }, [storeSession]);

  const logout = useCallback(async () => {
    localStorage.removeItem("token");
    sessionStorage.removeItem("token");
    localStorage.removeItem("csrf_token");
    sessionStorage.removeItem("csrf_token");
    localStorage.removeItem("auth_session");
    sessionStorage.removeItem("auth_session");
    setIsAuthenticated(false);
    try {
      await api.post("/logout");
    } catch {
      // Clear local session state even if the backend is unavailable.
    }
  }, []);

  return (
    <AuthContext.Provider value={{ isAuthenticated, login, loginWithGoogle, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
