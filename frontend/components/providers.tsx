"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { apiRequest, getMe, readToken, writeToken } from "@/lib/api";
import { addCartLine, setCartLineQuantity } from "@/lib/cart-utils.mjs";
import type { CartLine } from "@/lib/cart-utils.mjs";
import type { User } from "@/lib/types";

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (fullName: string, email: string, password: string) => Promise<void>;
  logout: () => void;
};

type CartContextValue = {
  lines: CartLine[];
  count: number;
  add: (variantId: string, quantity?: number) => void;
  setQuantity: (variantId: string, quantity: number) => void;
  clear: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);
const CartContext = createContext<CartContextValue | null>(null);
const CART_KEY = "yashoda.cart";

export function AppProviders({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [lines, setLines] = useState<CartLine[]>([]);

  useEffect(() => {
    const saved = window.localStorage.getItem(CART_KEY);
    if (saved) {
      try { setLines(JSON.parse(saved) as CartLine[]); } catch { window.localStorage.removeItem(CART_KEY); }
    }
    const token = readToken();
    if (!token) { setLoading(false); return; }
    getMe().then(setUser).catch(() => writeToken(null)).finally(() => setLoading(false));
  }, []);

  useEffect(() => { window.localStorage.setItem(CART_KEY, JSON.stringify(lines)); }, [lines]);

  const login = useCallback(async (email: string, password: string) => {
    const auth = await apiRequest<{ access_token: string }>("/auth/login", {
      method: "POST", body: JSON.stringify({ email, password }),
    }, null);
    writeToken(auth.access_token);
    try {
      const nextUser = await getMe();
      setUser(nextUser);
      return nextUser;
    } catch (error) {
      writeToken(null);
      throw error;
    }
  }, []);

  const register = useCallback(async (fullName: string, email: string, password: string) => {
    await apiRequest("/auth/register", {
      method: "POST", body: JSON.stringify({ full_name: fullName, email, password }),
    }, null);
  }, []);

  const logout = useCallback(() => { writeToken(null); setUser(null); }, []);
  const add = useCallback((variantId: string, quantity = 1) => setLines(current => addCartLine(current, variantId, quantity)), []);
  const setQuantity = useCallback((variantId: string, quantity: number) => setLines(current => setCartLineQuantity(current, variantId, quantity)), []);
  const clear = useCallback(() => setLines([]), []);
  const authValue = useMemo(() => ({ user, loading, login, register, logout }), [user, loading, login, register, logout]);
  const cartValue = useMemo(() => ({ lines, count: lines.reduce((sum, line) => sum + line.quantity, 0), add, setQuantity, clear }), [lines, add, setQuantity, clear]);

  return <AuthContext.Provider value={authValue}><CartContext.Provider value={cartValue}>{children}</CartContext.Provider></AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AppProviders.");
  return value;
}

export function useCart() {
  const value = useContext(CartContext);
  if (!value) throw new Error("useCart must be used inside AppProviders.");
  return value;
}
