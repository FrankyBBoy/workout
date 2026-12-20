// Petits utilitaires partagés.

/** Échappe le texte avant de l'insérer dans du HTML. */
export function esc(s) {
  return s.replace(/[&<>"]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[m]);
}

/** Lien de recherche YouTube pour une requête vidéo. */
export function videoUrl(query) {
  return "https://www.youtube.com/results?search_query=" + encodeURIComponent(query + " tutorial");
}

/** Copie un texte dans le presse-papier et met à jour le libellé du bouton. */
export function copyText(text, btn, onDone) {
  const ok = () => { btn.textContent = "Copié ✓"; if (onDone) onDone(); };
  const fallback = () => {
    const a = document.createElement("textarea");
    a.value = text;
    document.body.appendChild(a);
    a.select();
    try { document.execCommand("copy"); ok(); } catch (x) { /* rien */ }
    a.remove();
  };
  try { navigator.clipboard.writeText(text).then(ok, fallback); } catch (x) { fallback(); }
}
