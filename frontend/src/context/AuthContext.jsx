import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { JWT_STORAGE_KEY, apiClient, getApiError } from "../api/client.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  const setJwt = (token) => {
    try {
      if (token) localStorage.setItem(JWT_STORAGE_KEY, token);
      else localStorage.removeItem(JWT_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  const refreshUser = useCallback(async () => {
    let token = "";
    try {
      token = localStorage.getItem(JWT_STORAGE_KEY) || "";
    } catch {
      token = "";
    }
    if (!token) {
      setUser(null);
      setAuthLoading(false);
      return null;
    }
    try {
      const { data } = await apiClient.get("/auth/me");
      setUser(data.user);
      return data.user;
    } catch {
      setJwt("");
      setUser(null);
      return null;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async ({ identifier, password }) => {
    try {
      const { data } = await apiClient.post("/auth/login", { identifier, password });
      setJwt(data.token);
      setUser(data.user);
      return { ok: true, user: data.user };
    } catch (err) {
      return { ok: false, error: getApiError(err, "Login failed.") };
    }
  };

  const register = async (payload) => {
    try {
      const { data } = await apiClient.post("/auth/register", payload);
      setJwt(data.token);
      setUser(data.user);
      return { ok: true, user: data.user };
    } catch (err) {
      return { ok: false, error: getApiError(err, "Registration failed.") };
    }
  };

  const updateProfile = async (payload) => {
    try {
      const { data } = await apiClient.patch("/auth/me", payload);
      setUser(data.user);
      return { ok: true, user: data.user };
    } catch (err) {
      return { ok: false, error: getApiError(err, "Could not update profile.") };
    }
  };

  const logout = () => {
    setJwt("");
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isAdmin: user?.role === "admin",
        authLoading,
        login,
        register,
        updateProfile,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
