// Enregistre le service worker (mode hors ligne et installation sur l'écran d'accueil).
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch((err) => console.warn("Service worker :", err));
  });
}
