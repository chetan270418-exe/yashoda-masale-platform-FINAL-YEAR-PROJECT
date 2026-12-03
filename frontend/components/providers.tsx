"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { apiRequest, getMe, readToken, writeToken, UNAUTHORIZED_EVENT } from "@/lib/api";
import { isJwtExpired } from "@/lib/api-errors.mjs";
import { addCartLine, addCartLines, setCartLineQuantity, sumCartQuantity } from "@/lib/cart-utils.mjs";
import type { CartLine } from "@/lib/cart-utils.mjs";
import { CartDrawer } from "@/components/cart/cart-drawer";
import type { User } from "@/lib/types";

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  sessionExpired: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (fullName: string, email: string, password: string) => Promise<void>;
  logout: () => void;
};

type CartNotice = {
  id: number;
  message: string;
  undoEntries: Array<{ variantId: string; previousQuantity: number }>;
};

type CartContextValue = {
  lines: CartLine[];
  count: number;
  add: (variantId: string, quantity?: number) => void;
  addBatch: (entries: Array<{ variantId: string; quantity?: number }>, message?: string) => void;
  setQuantity: (variantId: string, quantity: number) => void;
  clear: () => void;
  open: boolean;
  setOpen: (open: boolean) => void;
  notice: CartNotice | null;
  dismissNotice: () => void;
  undoNotice: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);
const CartContext = createContext<CartContextValue | null>(null);
const CART_KEY = "yashoda.cart";

export function AppProviders({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const userRef = useRef<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [lines, setLines] = useState<CartLine[]>([]);
  const [cartHydrated, setCartHydrated] = useState(false);
  const linesRef = useRef<CartLine[]>([]);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    linesRef.current = lines;
  }, [lines]);

  useEffect(() => {
    const saved = window.localStorage.getItem(CART_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as CartLine[];
        if (Array.isArray(parsed)) {
          linesRef.current = parsed;
          setLines(parsed);
        }
      } catch {
        window.localStorage.removeItem(CART_KEY);
      }
    }
    setCartHydrated(true);
    const token = readToken();
    if (!token) { setLoading(false); return; }
    if (isJwtExpired(token)) {
      writeToken(null);
      setSessionExpired(true);
      setLoading(false);
      return;
    }
    getMe()
      .then(nextUser => { userRef.current = nextUser; setUser(nextUser); })
      .catch(() => {
        if (!readToken()) setSessionExpired(true);
        writeToken(null);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!cartHydrated) return;
    window.localStorage.setItem(CART_KEY, JSON.stringify(lines));
  }, [lines, cartHydrated]);

  // A token can expire while the page is open. When the API rejects an active
  // session, clear it and send the visitor to sign in instead of leaving them
  // on a page that looks signed in but fails every request.
  useEffect(() => {
    const onUnauthorized = () => {
      const hadSession = userRef.current !== null;
      userRef.current = null;
      setUser(null);
      if (hadSession) {
        setSessionExpired(true);
        if (pathname !== "/account/login" && pathname !== "/account/register") {
          const nextQuery = pathname.startsWith("/portal") || pathname === "/cart"
            ? `&next=${encodeURIComponent(pathname)}`
            : "";
          router.replace(`/account/login?expired=1${nextQuery}`);
        }
      }
    };
    const checkExpiry = () => {
      if (!userRef.current) return;
      const current = readToken();
      if (!current || isJwtExpired(current)) {
        writeToken(null);
        onUnauthorized();
      }
    };
    checkExpiry();
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    window.addEventListener("focus", checkExpiry);
    return () => {
      window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
      window.removeEventListener("focus", checkExpiry);
    };
  }, [pathname, router]);

  const login = useCallback(async (email: string, password: string) => {
    const auth = await apiRequest<{ access_token: string }>("/auth/login", {
      method: "POST", body: JSON.stringify({ email, password }),
    }, null);
    writeToken(auth.access_token);
    try {
      const nextUser = await getMe();
      setSessionExpired(false);
      userRef.current = nextUser;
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

  const logout = useCallback(() => { writeToken(null); setSessionExpired(false); userRef.current = null; setUser(null); }, []);
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState<CartNotice | null>(null);
  const noticeRef = useRef<CartNotice | null>(null);

  const add = useCallback((variantId: string, quantity = 1) => {
    const current = linesRef.current;
    const updated = addCartLine(current, variantId, quantity);
    if (updated === current) return;
    const existing = current.find(line => line.variantId === variantId);
    const next: CartNotice = {
      id: Date.now(),
      message: existing ? "Quantity updated in your bag." : "Added to your bag.",
      undoEntries: [{ variantId, previousQuantity: existing ? existing.quantity : 0 }],
    };
    linesRef.current = updated;
    noticeRef.current = next;
    setNotice(next);
    setLines(updated);
  }, []);

  const addBatch = useCallback((entries: Array<{ variantId: string; quantity?: number }>, message?: string) => {
    const current = linesRef.current;
    const updated = addCartLines(current, entries);
    if (updated === current) return;
    const seen = new Set<string>();
    const undoEntries: Array<{ variantId: string; previousQuantity: number }> = [];
    for (const entry of entries) {
      if (!entry?.variantId || seen.has(entry.variantId)) continue;
      seen.add(entry.variantId);
      const existing = current.find(line => line.variantId === entry.variantId);
      const after = updated.find(line => line.variantId === entry.variantId);
      if (after && (!existing || existing.quantity !== after.quantity)) {
        undoEntries.push({ variantId: entry.variantId, previousQuantity: existing ? existing.quantity : 0 });
      }
    }
    const countChanged = undoEntries.length;
    const next: CartNotice = {
      id: Date.now(),
      message: message || `Added ${countChanged} ${countChanged === 1 ? "pack" : "packs"} to your bag.`,
      undoEntries,
    };
    linesRef.current = updated;
    noticeRef.current = next;
    setNotice(next);
    setLines(updated);
  }, []);

  const setQuantity = useCallback((variantId: string, quantity: number) => {
    setLines(current => {
      const updated = setCartLineQuantity(current, variantId, quantity);
      linesRef.current = updated;
      return updated;
    });
  }, []);
  const clear = useCallback(() => { linesRef.current = []; setLines([]); }, []);
  const dismissNotice = useCallback(() => { noticeRef.current = null; setNotice(null); }, []);
  const undoNotice = useCallback(() => {
    const current = noticeRef.current;
    if (!current) return;
    noticeRef.current = null;
    setNotice(null);
    setLines(linesNow => {
      let updated = linesNow;
      for (const entry of current.undoEntries) {
        updated = setCartLineQuantity(updated, entry.variantId, entry.previousQuantity);
      }
      linesRef.current = updated;
      return updated;
    });
  }, []);

  const authValue = useMemo(
    () => ({ user, loading, sessionExpired, login, register, logout }),
    [user, loading, sessionExpired, login, register, logout],
  );
  const cartValue = useMemo(
    () => ({ lines, count: sumCartQuantity(lines), add, addBatch, setQuantity, clear, open, setOpen, notice, dismissNotice, undoNotice }),
    [lines, add, addBatch, setQuantity, clear, open, notice, dismissNotice, undoNotice],
  );

  return <AuthContext.Provider value={authValue}><CartContext.Provider value={cartValue}><CartDrawer/>{children}</CartContext.Provider></AuthContext.Provider>;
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
