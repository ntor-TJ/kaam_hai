import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useState } from "react";

export type Role = "worker" | "contractor" | "owner" | null;
// Hyderabad-first ordering: Telugu, Hindi and Urdu are the primary local
// languages; en is the fallback. ml/mr retained for pan-India expansion.
export type Language = "te" | "hi" | "ur" | "en" | "ta" | "kn" | "ml" | "mr";

interface AppContextType {
  role: Role;
  language: Language;
  isLoading: boolean;
  setRole: (role: Role) => Promise<void>;
  setLanguage: (lang: Language) => Promise<void>;
}

const AppContext = createContext<AppContextType | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [role, setRoleState] = useState<Role>(null);
  const [language, setLanguageState] = useState<Language>("en");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [savedRole, savedLang] = await Promise.all([
          AsyncStorage.getItem("kh_role"),
          AsyncStorage.getItem("kh_language"),
        ]);
        if (savedRole) setRoleState(savedRole as Role);
        if (savedLang) setLanguageState(savedLang as Language);
      } catch {}
      setIsLoading(false);
    }
    load();
  }, []);

  const setRole = async (r: Role) => {
    setRoleState(r);
    if (r) await AsyncStorage.setItem("kh_role", r);
    else await AsyncStorage.removeItem("kh_role");
  };

  const setLanguage = async (l: Language) => {
    setLanguageState(l);
    await AsyncStorage.setItem("kh_language", l);
  };

  return (
    <AppContext.Provider value={{ role, language, isLoading, setRole, setLanguage }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
