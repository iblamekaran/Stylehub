import React from "react";
import { useStore } from "../context/StoreContext.jsx";

export function Toast() {
  const { toast } = useStore();
  if (!toast) return null;

  return (
    <div className={`toast show ${toast.tone || "info"}`} role="status" aria-live="polite">
      {toast.message}
    </div>
  );
}
