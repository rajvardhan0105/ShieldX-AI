import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, setStoredToken, UserPublic, UserSettings } from "../services/api";
import { useTheme } from "./ThemeContext";

interface AuthContextValue {
  user: UserPublic | null;
  settings: UserSettings | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, fullName: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  refreshSettings: () => Promise<void>;
  updateSettingsLocal: (next: UserSettings) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserPublic | null>(null);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const { setTheme } = useTheme();

  const refreshSettings = useCallback(async () => {
    try {
      const s = await api.getSettings();
      setSettings(s);
      if (s.theme === "light" || s.theme === "dark") {
        setTheme(s.theme);
      }
    } catch {
      // ignore if unauthenticated
    }
  }, [setTheme]);

  const refreshUser = useCallback(async () => {
    try {
      const me = await api.getMe();
      setUser(me);
      await refreshSettings();
    } catch {
      setUser(null);
      setSettings(null);
      setStoredToken(null);
    } finally {
      setLoading(false);
    }
  }, [refreshSettings]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string) => {
    const res = await api.login(email, password);
    setStoredToken(res.access_token);
    setUser(res.user);
    await refreshSettings();
  };

  const register = async (email: string, fullName: string, password: string) => {
    const res = await api.register(email, fullName, password);
    setStoredToken(res.access_token);
    setUser(res.user);
    await refreshSettings();
  };

  const logout = async () => {
    try {
      await api.logout();
    } finally {
      setStoredToken(null);
      setUser(null);
      setSettings(null);
    }
  };

  const updateSettingsLocal = (next: UserSettings) => {
    setSettings(next);
    if (next.theme === "light" || next.theme === "dark") {
      setTheme(next.theme);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        settings,
        loading,
        login,
        register,
        logout,
        refreshUser,
        refreshSettings,
        updateSettingsLocal,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
};
