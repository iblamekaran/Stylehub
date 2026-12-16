import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiClient, getApiError } from "../api/client.js";
import { useAuth } from "./AuthContext.jsx";

const StoreContext = createContext(null);

function getSystemTheme() {
  try {
    if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
      return "dark";
    }
  } catch {
    // Ignore matchMedia error
  }
  return "light";
}

export function StoreProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [theme, setTheme] = useState(getSystemTheme);
  const [cartItems, setCartItems] = useState([]);
  const [cartSummary, setCartSummary] = useState({
    itemCount: 0,
    mrpSubtotal: 0,
    discountAmount: 0,
    subtotal: 0,
    shippingFee: 0,
    totalAmount: 0,
    freeShippingThreshold: 2500,
  });
  const [cartLoading, setCartLoading] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [wishlistItems, setWishlistItems] = useState([]);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  const showToast = useCallback((message, tone = "info") => {
    setToast({ id: Date.now(), message, tone });
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === "light" ? "dark" : "light";
      showToast(`Switched to ${next} mode`);
      return next;
    });
  };

  const resetStoreState = useCallback(() => {
    setCartItems([]);
    setCartSummary({
      itemCount: 0,
      mrpSubtotal: 0,
      discountAmount: 0,
      subtotal: 0,
      shippingFee: 0,
      totalAmount: 0,
      freeShippingThreshold: 2500,
    });
    setWishlistItems([]);
  }, []);

  const refreshCart = useCallback(async () => {
    if (!isAuthenticated) {
      resetStoreState();
      return;
    }
    setCartLoading(true);
    try {
      const { data } = await apiClient.get("/cart");
      setCartItems(data.items || []);
      if (data.summary) setCartSummary(data.summary);
    } catch {
      // Keep prior state if network blip
    } finally {
      setCartLoading(false);
    }
  }, [isAuthenticated, resetStoreState]);

  const refreshWishlist = useCallback(async () => {
    if (!isAuthenticated) {
      setWishlistItems([]);
      return;
    }
    try {
      const { data } = await apiClient.get("/wishlist");
      setWishlistItems(data.items || []);
    } catch {
      // Ignore silent load errors
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated) {
      refreshCart();
      refreshWishlist();
    } else {
      resetStoreState();
    }
  }, [isAuthenticated, refreshCart, refreshWishlist, resetStoreState]);

  const addToCart = async (variantId, quantity = 1, { openDrawer = true } = {}) => {
    if (!isAuthenticated) {
      showToast("Please log in to add pieces to your bag.", "error");
      return { ok: false, requiresAuth: true };
    }
    try {
      const { data } = await apiClient.post("/cart", { variantId, quantity });
      setCartItems(data.items || []);
      if (data.summary) setCartSummary(data.summary);
      showToast("Added to your bag", "success");
      if (openDrawer) setIsCartOpen(true);
      return { ok: true };
    } catch (err) {
      const msg = getApiError(err, "Could not add item to bag.");
      showToast(msg, "error");
      return { ok: false, error: msg };
    }
  };

  const updateCartQty = async (cartItemId, quantity) => {
    try {
      const { data } = await apiClient.patch(`/cart/${cartItemId}`, { quantity });
      setCartItems(data.items || []);
      if (data.summary) setCartSummary(data.summary);
      return { ok: true };
    } catch (err) {
      const msg = getApiError(err, "Could not update quantity.");
      showToast(msg, "error");
      return { ok: false, error: msg };
    }
  };

  const removeCartItem = async (cartItemId) => {
    try {
      const { data } = await apiClient.delete(`/cart/${cartItemId}`);
      setCartItems(data.items || []);
      if (data.summary) setCartSummary(data.summary);
      showToast("Removed from bag");
      return { ok: true };
    } catch (err) {
      const msg = getApiError(err, "Could not remove item.");
      showToast(msg, "error");
      return { ok: false, error: msg };
    }
  };

  const isInWishlist = (productId) => wishlistItems.some((item) => item.productId === productId);

  const toggleWishlist = async (productId) => {
    if (!isAuthenticated) {
      showToast("Please log in to save items to your wishlist.", "error");
      return { ok: false, requiresAuth: true };
    }
    try {
      const exists = isInWishlist(productId);
      const { data } = exists
        ? await apiClient.delete(`/wishlist/${productId}`)
        : await apiClient.post("/wishlist", { productId });
      setWishlistItems(data.items || []);
      showToast(exists ? "Removed from wishlist" : "Saved to wishlist", exists ? "info" : "success");
      return { ok: true };
    } catch (err) {
      const msg = getApiError(err, "Could not update wishlist.");
      showToast(msg, "error");
      return { ok: false, error: msg };
    }
  };

  return (
    <StoreContext.Provider
      value={{
        theme,
        toggleTheme,
        cartItems,
        cartSummary,
        cartLoading,
        isCartOpen,
        openCart: () => setIsCartOpen(true),
        closeCart: () => setIsCartOpen(false),
        addToCart,
        updateCartQty,
        removeCartItem,
        refreshCart,
        wishlistItems,
        isInWishlist,
        toggleWishlist,
        refreshWishlist,
        toast,
        showToast,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
