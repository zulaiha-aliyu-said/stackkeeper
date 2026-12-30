// Registers the offline app-shell service worker (public/sw.js).
// Production only, so local dev is never served stale assets.
// The worker never caches Supabase API/auth traffic — see sw.js.
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD) return;
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Offline support is a progressive enhancement; ignore failures.
    });
  });
}
