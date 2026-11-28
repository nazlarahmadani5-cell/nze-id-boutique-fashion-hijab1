import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from '../lib/api.ts';
import type { AuthUser, CartItem, Product } from '../types.ts';

interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'error';
}

interface AppContextValue {
  user: AuthUser | null;
  authLoading: boolean;
  cart: CartItem[];
  wishlist: number[];
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  authModalOpen: boolean;
  authModalTab: 'login' | 'register';
  authRedirectTo: string | null;
  openAuthModal: (redirectTo?: string, initialTab?: 'login' | 'register') => void;
  closeAuthModal: () => void;
  totalCartItems: number;
  cartSubtotal: number;
  setSession: (token: string, user: AuthUser) => void;
  updateUser: (user: AuthUser) => void;
  logout: () => void;
  addToCart: (product: Product, qty: number, variant?: string) => void;
  updateCartQty: (productId: number, qty: number, variant?: string) => void;
  removeFromCart: (productId: number, variant?: string) => void;
  clearCart: () => void;
  toggleWishlist: (productId: number, productName?: string) => void;
  notify: (text: string, tone?: 'success' | 'error') => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

const CART_STORAGE_KEY = 'nze_id_cart_v1';
const WISHLIST_STORAGE_KEY = 'nze_id_wishlist_v1';

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [cartOpen, setCartOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'login' | 'register'>('login');
  const [authRedirectTo, setAuthRedirectTo] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [wishlist, setWishlist] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem(WISHLIST_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as number[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlist));
  }, [wishlist]);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setAuthLoading(false);
      return;
    }

    apiRequest<{ user: AuthUser }>('/api/auth/me')
      .then((res) => setUser(res.user))
      .catch(() => {
        setStoredToken(null);
        setUser(null);
      })
      .finally(() => setAuthLoading(false));
  }, []);

  const notify = useCallback((text: string, tone: 'success' | 'error' = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const openAuthModal = useCallback(
    (redirectTo?: string, initialTab: 'login' | 'register' = 'login') => {
      setAuthRedirectTo(redirectTo ?? null);
      setAuthModalTab(initialTab);
      setAuthModalOpen(true);
    },
    []
  );

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
    setAuthRedirectTo(null);
  }, []);

  const setSession = useCallback((token: string, nextUser: AuthUser) => {
    setStoredToken(token);
    setUser(nextUser);
  }, []);

  const updateUser = useCallback((nextUser: AuthUser) => {
    setUser(nextUser);
  }, []);

  const logout = useCallback(() => {
    setStoredToken(null);
    setUser(null);
    setCartOpen(false);
    notify('Anda telah keluar dari akun.');
  }, [notify]);

  const addToCart = useCallback(
    (product: Product, qty: number, variant?: string) => {
      if (product.stock <= 0) {
        notify(`Stok "${product.product_name}" sedang habis.`, 'error');
        return;
      }
      const chosenVariant = variant?.trim() || undefined;
      setCart((prev) => {
        const existing = prev.find(
          (i) => i.product.product_id === product.product_id && (i.variant || undefined) === chosenVariant
        );
        if (existing) {
          const nextQty = Math.min(product.stock, existing.quantity + qty);
          return prev.map((i) =>
            i.product.product_id === product.product_id && (i.variant || undefined) === chosenVariant
              ? { product, quantity: nextQty, variant: chosenVariant }
              : i
          );
        }
        return [...prev, { product, quantity: Math.min(product.stock, qty), variant: chosenVariant }];
      });
      notify(
        `${product.product_name}${chosenVariant ? ` (${chosenVariant})` : ''} ditambahkan ke keranjang.`
      );
    },
    [notify]
  );

  const updateCartQty = useCallback((productId: number, qty: number, variant?: string) => {
    const chosenVariant = variant?.trim() || undefined;
    if (qty <= 0) {
      setCart((prev) =>
        prev.filter((i) => !(i.product.product_id === productId && (i.variant || undefined) === chosenVariant))
      );
      return;
    }
    setCart((prev) =>
      prev.map((i) =>
        i.product.product_id === productId && (i.variant || undefined) === chosenVariant
          ? { ...i, quantity: Math.min(i.product.stock, qty) }
          : i
      )
    );
  }, []);

  const removeFromCart = useCallback((productId: number, variant?: string) => {
    const chosenVariant = variant?.trim() || undefined;
    setCart((prev) =>
      prev.filter((i) => !(i.product.product_id === productId && (i.variant || undefined) === chosenVariant))
    );
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const toggleWishlist = useCallback(
    (productId: number, productName?: string) => {
      setWishlist((prev) => {
        const exists = prev.includes(productId);
        const next = exists ? prev.filter((id) => id !== productId) : [...prev, productId];
        if (productName) {
          notify(
            exists
              ? `${productName} dihapus dari daftar favorit.`
              : `${productName} disimpan ke daftar favorit.`
          );
        }
        return next;
      });
    },
    [notify]
  );

  const totalCartItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        cart,
        wishlist,
        cartOpen,
        setCartOpen,
        authModalOpen,
        authModalTab,
        authRedirectTo,
        openAuthModal,
        closeAuthModal,
        totalCartItems,
        cartSubtotal,
        setSession,
        updateUser,
        logout,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        toggleWishlist,
        notify,
      }}
    >
      {children}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm pointer-events-none"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`pointer-events-auto px-4 py-3 rounded-lg border shadow-sm text-sm font-medium transition-all duration-200 ${
                t.tone === 'error'
                  ? 'bg-white border-[#E11D48]/30 text-[#E11D48]'
                  : 'bg-[#1C1917] border-[#1C1917] text-[#FAF8F5]'
              }`}
            >
              {t.text}
            </div>
          ))}
        </div>
      )}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
