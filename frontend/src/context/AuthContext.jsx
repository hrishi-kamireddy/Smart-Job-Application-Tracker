import { createContext, useCallback, useContext, useState } from "react";
import api from "../api/axios";

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(
    !!(localStorage.getItem("token") || sessionStorage.getItem("token"))
  );

  const storeToken = useCallback((token, rememberMe) => {
    localStorage.removeItem("token");
    sessionStorage.removeItem("token");
    (rememberMe ? localStorage : sessionStorage).setItem("token", token);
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

    storeToken(res.data.access_token, rememberMe);
  }, [storeToken]);

  const loginWithGoogle = useCallback(async (credential, rememberMe = false) => {
    const res = await api.post("/auth/google", { credential, remember_me: rememberMe });
    storeToken(res.data.access_token, rememberMe);
  }, [storeToken]);

  const logout = useCallback(() => {
    localStorage.removeItem("token");
    sessionStorage.removeItem("token");
    setIsAuthenticated(false);
  }, []);

  return (
    <AuthContext.Provider value={{ isAuthenticated, login, loginWithGoogle, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
