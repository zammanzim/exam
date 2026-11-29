// ==========================================================================
// ROUTER — Hybrid SPA Router (Hash Mode di Local/Live Server & Clean URL di Prod)
// ==========================================================================

const VALID_PAGES = new Set(["home", "kisi", "quiz", "nilai", "admin"]);

// Gunakan Hash Mode (#/kisi, #/admin) otomatis pada server statis lokal (VS Code Live Server)
// agar tekan F5 / Refresh di rute mana pun tidak pernah menghasilkan 404 "Cannot GET /admin".
// Di produksi (Cloudflare Pages + _redirects), otomatis memakai Clean Path (/kisi, /admin).
export const IS_HASH_ROUTER =
  location.protocol === "file:" ||
  location.hostname === "localhost" ||
  location.hostname === "127.0.0.1" ||
  /\.local$/i.test(location.hostname);

function normalizePageName(raw) {
  const cleaned = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/^\/+|\/+$/g, "")
    .replace(/\.html$/i, "");
  if (!cleaned || cleaned === "index") return "home";
  return VALID_PAGES.has(cleaned) ? cleaned : "home";
}

function pageToPath(page) {
  const norm = normalizePageName(page);
  return norm === "home" ? "/" : `/${norm}`;
}

function buildSearch(params = {}) {
  const qs = new URLSearchParams();
  if (params instanceof URLSearchParams) {
    for (const [k, v] of params.entries()) {
      if (v !== null && v !== undefined && v !== "") qs.set(k, v);
    }
  } else if (params && typeof params === "object") {
    for (const [k, v] of Object.entries(params)) {
      if (v !== null && v !== undefined && v !== "") qs.set(k, String(v));
    }
  }
  const str = qs.toString();
  return str ? `?${str}` : "";
}

export function routeHref(page, params = {}) {
  const path = pageToPath(page);
  const search = buildSearch(params);
  if (IS_HASH_ROUTER) {
    return `#${path}${search}`;
  }
  return `${path}${search}`;
}

export function parseCurrentRoute() {
  const rawHash = location.hash || "";

  // 1. Jika ada hash route (#/kisi?id=xrpl2), utamakan itu (baik di local maupun link lama)
  if (rawHash.startsWith("#/")) {
    const withoutHash = rawHash.slice(1); // "/kisi?id=xrpl2"
    const qIdx = withoutHash.indexOf("?");
    const rawPath = qIdx === -1 ? withoutHash : withoutHash.slice(0, qIdx);
    const rawQuery = qIdx === -1 ? "" : withoutHash.slice(qIdx + 1);
    const page = normalizePageName(rawPath);
    const query = new URLSearchParams(rawQuery);
    return {
      page,
      path: pageToPath(page),
      query,
      signature: `${page}?${query.toString()}`,
    };
  }

  // 2. Clean pathname (/kisi, /admin, atau /kisi.html) + location.search
  const query = new URLSearchParams(location.search);
  const queryPage = query.get("p") || query.get("view");
  const segs = location.pathname.split("/").filter(Boolean);
  const lastSeg = segs.length ? segs[segs.length - 1] : "";
  const candidate = queryPage || lastSeg;
  const page = normalizePageName(candidate);
  return {
    page,
    path: pageToPath(page),
    query,
    signature: `${page}?${query.toString()}`,
  };
}

let routeListener = null;
let activeSignature = "";

function emitRouteChange(force = false) {
  const route = parseCurrentRoute();

  // Di produksi (Clean URL), jika user membuka /#/admin atau /index.html, rapikan URL bar
  if (!IS_HASH_ROUTER && (location.hash.startsWith("#/") || /\.html$/i.test(location.pathname))) {
    const cleanTarget = routeHref(route.page, route.query);
    history.replaceState(null, "", cleanTarget);
  }

  if (!force && route.signature === activeSignature) return;
  activeSignature = route.signature;
  if (typeof routeListener === "function") {
    routeListener(route);
  }
}

export function navigate(page, params = {}, { replace = false, force = false } = {}) {
  const href = routeHref(page, params);
  if (IS_HASH_ROUTER) {
    if (replace) {
      const base = location.pathname + location.search;
      history.replaceState(null, "", `${base}${href}`);
    } else if (location.hash !== href) {
      location.hash = href;
      if (force) emitRouteChange(true);
      return; // hashchange akan memanggil emitRouteChange
    }
    emitRouteChange(force);
  } else {
    if (replace) history.replaceState(null, "", href);
    else history.pushState(null, "", href);
    emitRouteChange(force);
  }
}

export function navigateUrl(rawTarget, { replace = false } = {}) {
  const str = String(rawTarget || "").trim();
  if (!str) return navigate("home", {}, { replace });

  if (str.startsWith("#/")) {
    const withoutHash = str.slice(1);
    const qIdx = withoutHash.indexOf("?");
    const p = qIdx === -1 ? withoutHash : withoutHash.slice(0, qIdx);
    const q = qIdx === -1 ? "" : withoutHash.slice(qIdx + 1);
    return navigate(p, new URLSearchParams(q), { replace });
  }

  try {
    const u = new URL(str, location.origin);
    if (u.origin !== location.origin) {
      location.href = str;
      return;
    }
    if (u.hash && u.hash.startsWith("#/")) {
      return navigateUrl(u.hash, { replace });
    }
    const segs = u.pathname.split("/").filter(Boolean);
    const lastSeg = segs.length ? segs[segs.length - 1] : "home";
    return navigate(lastSeg, u.searchParams, { replace });
  } catch {
    return navigate("home", {}, { replace });
  }
}

// Perbarui query parameter rute aktif tanpa me-remount ulang halaman yang sedang tampil
export function syncRouteParams(patch = {}) {
  const cur = parseCurrentRoute();
  const nextQuery = new URLSearchParams(cur.query);
  for (const [k, v] of Object.entries(patch)) {
    if (v === null || v === undefined || v === "") nextQuery.delete(k);
    else nextQuery.set(k, String(v));
  }
  const nextSig = `${cur.page}?${nextQuery.toString()}`;
  activeSignature = nextSig;
  const href = routeHref(cur.page, nextQuery);
  if (IS_HASH_ROUTER) {
    const base = location.pathname + location.search;
    history.replaceState(null, "", `${base}${href}`);
  } else {
    history.replaceState(null, "", href);
  }
}

export function startRouter(onRoute) {
  routeListener = onRoute;

  window.addEventListener("popstate", () => emitRouteChange(false));
  window.addEventListener("hashchange", () => {
    // Abaikan anchor in-page seperti #materi-mtk yang bukan rute SPA (#/...)
    if (location.hash && !location.hash.startsWith("#/")) return;
    emitRouteChange(false);
  });

  // Intercept klik pada <a href="..."> internal agar murni berpindah via SPA tanpa reload
  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

    const anchor = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!anchor) return;
    if (anchor.target && anchor.target !== "_self") return;
    if (anchor.hasAttribute("download") || anchor.dataset.external === "1") return;

    const rawHref = anchor.getAttribute("href") || "";
    if (!rawHref || /^(mailto:|tel:|javascript:)/i.test(rawHref)) return;

    // Anchor lompat di dalam halaman (contoh: #materi-mtk) tidak diproses sebagai pindah halaman
    if (rawHref.startsWith("#") && !rawHref.startsWith("#/")) return;

    if (rawHref.startsWith("#/")) {
      e.preventDefault();
      navigateUrl(rawHref);
      return;
    }

    try {
      const resolved = new URL(rawHref, location.href);
      if (resolved.origin !== location.origin) return;
      // Jangan tangkap file media/statis (.pdf, .png, .json, dll)
      if (/\.(pdf|png|jpe?g|webp|gif|svg|json|txt|zip)$/i.test(resolved.pathname)) return;

      e.preventDefault();
      navigateUrl(rawHref);
    } catch {
      /* biarkan default browser */
    }
  });

  // Pastikan di mode hash lokal, URL awal langsung ternormalisasi ke #/...
  if (IS_HASH_ROUTER && !location.hash.startsWith("#/")) {
    const initial = parseCurrentRoute();
    const base = location.pathname;
    history.replaceState(null, "", `${base}${routeHref(initial.page, initial.query)}`);
  }

  emitRouteChange(true);
}
