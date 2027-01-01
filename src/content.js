/**
 * Change youtube font
 *
 * Titles can use one of three fonts:
 *   "sans"    - removes "YouTube Marquee" from YouTube's Google Fonts request,
 *               then loads YouTube Sans and registers it under both names.
 *   "roboto"  - only removes Marquee, so titles fall back to Roboto.
 *   "marquee" - leaves YouTube unchanged.
 */
(() => {
  "use strict";

  const MARQUEE = /^YouTube Marquee\b/i;
  const LINK_SELECTOR = 'link[href*="fonts.googleapis.com"]';
  const ORIGINAL = "data-change-youtube-font-original";
  const ROOT_FLAG = "data-change-youtube-font";

  const SANS_CSS =
    "https://fonts.googleapis.com/css?family=YouTube+Sans:300,400,500,600,700,800,900&display=swap";

  let sansStyle = null;
  let sansRequest = null;

  // Roboto until the setting has loaded: Marquee is held back and nothing is downloaded.
  let font = "roboto";

  /** Returns the URL without Marquee families, null if nothing is left, or undefined if unchanged. */
  function rewrite(href) {
    let url;
    try {
      url = new URL(href, location.href);
    } catch {
      return undefined;
    }
    if (url.hostname !== "fonts.googleapis.com") return undefined;

    // css2 uses one "family" param per font; the legacy css API joins them with "|".
    const families = url.searchParams.getAll("family").flatMap((f) => f.split("|"));
    if (!families.some((f) => MARQUEE.test(f))) return undefined;

    const kept = families.filter((f) => !MARQUEE.test(f));
    if (kept.length === 0) return null;

    url.searchParams.delete("family");
    if (url.pathname.startsWith("/css2")) {
      kept.forEach((f) => url.searchParams.append("family", f));
    } else {
      url.searchParams.set("family", kept.join("|"));
    }
    return url.toString();
  }

  function fixLink(link) {
    if (font === "marquee" || link.hasAttribute(ORIGINAL)) return;
    const href = link.getAttribute("href");
    if (!href) return;
    const next = rewrite(href);
    if (next === undefined) return;

    link.setAttribute(ORIGINAL, href);
    if (next === null) link.disabled = true;
    else link.setAttribute("href", next);
  }

  function restoreLink(link) {
    const original = link.getAttribute(ORIGINAL);
    if (original === null) return;
    link.removeAttribute(ORIGINAL);
    link.disabled = false;
    if (link.getAttribute("href") !== original) link.setAttribute("href", original);
  }

  function scan(node) {
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    if (node.matches(LINK_SELECTOR)) fixLink(node);
    node.querySelectorAll(LINK_SELECTOR).forEach(fixLink);
  }

  /** Downloads the YouTube Sans rules once, plus a copy of them named "YouTube Marquee". */
  function loadSans() {
    sansRequest ??= fetch(SANS_CSS, { credentials: "omit", referrerPolicy: "no-referrer" })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .then((css) => css + css.replace(/(['"])YouTube Sans\1/g, '"YouTube Marquee"'))
      .catch((error) => {
        sansRequest = null; // Try again on the next change.
        throw error;
      });
    return sansRequest;
  }

  function addSans() {
    loadSans()
      .then((css) => {
        // The setting may have changed while the request was running.
        if (font !== "sans" || sansStyle) return;
        sansStyle = document.createElement("style");
        sansStyle.textContent = css;
        document.documentElement.append(sansStyle);
      })
      .catch((error) => console.warn("Change youtube font: YouTube Sans failed to load", error));
  }

  function removeSans() {
    sansStyle?.remove();
    sansStyle = null;
  }

  function apply(next) {
    font = next;
    const root = document.documentElement;
    if (font === "marquee") {
      root.removeAttribute(ROOT_FLAG);
      root.querySelectorAll(`[${ORIGINAL}]`).forEach(restoreLink);
    } else {
      root.setAttribute(ROOT_FLAG, font);
      scan(root);
    }
    if (font === "sans") addSans();
    else removeSans();
  }

  new MutationObserver((mutations) => {
    if (font === "marquee") return;
    for (const m of mutations) {
      if (m.type === "attributes") {
        if (m.target.matches?.(LINK_SELECTOR)) fixLink(m.target);
      } else {
        m.addedNodes.forEach(scan);
      }
    }
  }).observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["href"],
  });

  apply(font);

  // "enabled: false" is the old on/off setting switched off, which meant Marquee.
  chrome.storage.sync.get({ font: null, enabled: true }).then((saved) => {
    apply(saved.font ?? (saved.enabled ? "sans" : "marquee"));
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "sync" && changes.font?.newValue) apply(changes.font.newValue);
  });
})();
