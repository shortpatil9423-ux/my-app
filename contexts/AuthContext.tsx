import React, { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import { loginUser, getSavedUser, logoutUser, seedIfNeeded } from '@/lib/storage';
import type { User } from '@/types';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  setUser: (user: User) => void;
  login: (userId: string, password: string) => Promise<{ success: boolean; message?: string }>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  setUser: () => {},
  login: async () => ({ success: false }),
  logout: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function init() {
      await seedIfNeeded();
      const saved = await getSavedUser();
      setUser(saved);
      setLoading(false);
    }
    init();
  }, []);

  const login = async (userId: string, password: string) => {
    const result = await loginUser(userId, password);
    if (result.success && result.user) {
      setUser(result.user);
    }
    return { success: result.success, message: result.message };
  };

  const logout = async () => {
    await logoutUser();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, setUser, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
