export type Language = "en" | "es";
const key = "site.language";
const root = document.documentElement;
const base = new URL(root.lang === "es" ? "../" : "./", location.href);
const offline = location.protocol === "file:";
const links = document.querySelectorAll<HTMLAnchorElement>(".site-language a");
export function refreshLinks() {
  for (const a of links)
    a.href =
      new URL((a.lang === "es" ? "es/" : "") + (offline ? "index.html" : ""), base).href +
      location.search +
      location.hash;
}
export function language(change: (lang: Language) => void) {
  const robot =
    navigator.webdriver ||
    /bot|crawler|spider|slurp|facebookexternalhit|preview|lighthouse|headless|whatsapp/i.test(
      navigator.userAgent,
    );
  let saved;
  try {
    saved = localStorage.getItem(key);
  } catch {
    /* Storage is optional. */
  }
  const preferred = navigator.languages.find((tag) => /^(en|es)(-|$)/i.test(tag));
  const initial =
    root.lang === "es" || (!robot && (saved ?? preferred?.slice(0, 2).toLowerCase()) === "es")
      ? "es"
      : "en";
  function select(lang: Language) {
    root.lang = lang;
    refreshLinks();
    for (const a of links) {
      if (a.lang === lang) {
        a.setAttribute("aria-current", "page");
        if (!offline && location.href !== a.href) history.replaceState(history.state, "", a.href);
      } else a.removeAttribute("aria-current");
    }
    for (const el of document.querySelectorAll<HTMLElement>("[data-en]")) {
      const value = el.dataset[lang]!;
      if (el instanceof HTMLMetaElement) el.content = value;
      else if (el instanceof HTMLLinkElement) el.href = value;
      else el.textContent = value;
    }
    for (const nav of document.querySelectorAll(".site-language"))
      nav.setAttribute("aria-label", lang === "es" ? "Idioma" : "Language");
    change(lang);
  }
  for (const a of links)
    a.onclick = (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
      e.preventDefault();
      try {
        localStorage.setItem(key, a.lang);
      } catch {
        /* Apply the choice in memory. */
      }
      select(a.lang as Language);
      a.parentElement
        ?.querySelector<HTMLAnchorElement>("a:not([aria-current])")
        ?.focus({ preventScroll: true });
    };
  select(initial);
}
