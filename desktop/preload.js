// 🜂 Lumina Desktop — Preload (sandboxed, contextIsolated)
// Currently a no-op shim; left in place for future native bridges
// (e.g., system tray, local file vault, OS-level notifications).
window.addEventListener("DOMContentLoaded", () => {
  // Mark the wrapped page so app code can detect desktop context if useful
  try { document.documentElement.setAttribute("data-lumina-desktop", "1"); } catch (_) {}
});
