// ==========================================================================
// NAVBAR & SHELL — iOS 26 "Liquid Glass" (60/120fps Mobile GPU-Optimized)
// Zero DOM Layout Reads & Zero Paint inside rAF Hold-Scrub Loop!
// ==========================================================================

import { logoutAdminSession } from "../core/api.js?cb=88";
import { h, ic, mount } from "../core/dom.js?cb=88";
import { ENV, pageUrl } from "../core/env.js?cb=88";
import { navigate, navigateUrl } from "../core/router.js?cb=88";
import { PageCache, StudentSession } from "../core/storage.js?cb=88";
import { closeModal, notify, openModal } from "./dialog.js?cb=88";

let currentShellOpts = {
  activePage: "home",
  classSlug: "",
  className: "",
  extraMenu: [],
};

let dropdownOpen = false;
let globalBound = false;

const desktopGliderState = {
  ready: false,
  scrubbing: false,
  left: 0,
  width: 0,
  key: "",
  timer: null,
};

const mobileGliderState = {
  ready: false,
  scrubbing: false,
  left: 0,
  width: 0,
  key: "",
  timer: null,
};

// Fisika kapsul: blokir context menu mobile, efek tahan (opacity GPU), & kilau mouse desktop via translate3d
function bindCapsuleGlassPhysics(el) {
  if (!el || el._glassBound) return;
  el._glassBound = true;

  el.addEventListener("contextmenu", (e) => e.preventDefault());
  el.addEventListener("selectstart", (e) => e.preventDefault());

  let pressTimer = null;
  let pointerDown = false;

  const clearCapsuleHold = () => {
    pointerDown = false;
    clearTimeout(pressTimer);
    el.classList.remove("is-capsule-held");
    const accBtn = document.getElementById("shellAccountBtn");
    if (accBtn) accBtn.classList.remove("is-btn-held");
  };

  el.addEventListener(
    "pointerdown",
    (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      const drop = document.getElementById("shellAccountDrop");
      if (drop && !drop.hidden && drop.contains(e.target)) return;

      pointerDown = true;
      const hitAccBtn = e.target && e.target.closest ? e.target.closest("#shellAccountBtn") : null;

      clearTimeout(pressTimer);
      pressTimer = setTimeout(() => {
        if (!pointerDown) return;
        el.classList.add("is-capsule-held");
        if (hitAccBtn) hitAccBtn.classList.add("is-btn-held");
      }, 115);
    },
    { passive: true }
  );

  el.addEventListener("pointerup", clearCapsuleHold, { passive: true });
  el.addEventListener("pointercancel", clearCapsuleHold, { passive: true });

  // Glare mengikuti kursor HANYA di perangkat mouse/trackpad desktop (murni GPU translate3d, 0 kerja di HP!)
  if (window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    const glare = el.querySelector(".glass-glare");
    if (glare) {
      let glareRaf = 0;
      let gx = 0;
      let gy = 0;
      let cachedLeft = 0;
      let cachedTop = 0;

      el.addEventListener(
        "pointerenter",
        () => {
          const r = el.getBoundingClientRect();
          cachedLeft = r.left;
          cachedTop = r.top;
          glare.style.opacity = "1";
        },
        { passive: true }
      );

      el.addEventListener(
        "pointermove",
        (e) => {
          if (e.pointerType === "touch") return;
          gx = e.clientX - cachedLeft;
          gy = e.clientY - cachedTop;
          if (!glareRaf) {
            glareRaf = requestAnimationFrame(() => {
              glareRaf = 0;
              glare.style.transform = `translate3d(${gx.toFixed(1)}px, ${gy.toFixed(1)}px, 0)`;
            });
          }
        },
        { passive: true }
      );

      el.addEventListener(
        "pointerleave",
        () => {
          glare.style.opacity = "0";
          clearCapsuleHold();
        },
        { passive: true }
      );
    }
  }
}

// Engine Hold & Scrub 60/120fps:
// - Geometri diukur 1x saja saat pointerdown (0 getBoundingClientRect / offsetLeft saat geser!)
// - Selama jari menggeser, HANYA mengubah transform: translate3d & scale3d di dalam requestAnimationFrame!
function bindDockLensScrubbing(navEl, state, getCapsuleEl) {
  if (!navEl || navEl._lensBound) return;
  navEl._lensBound = true;

  let activePointerId = null;
  let holdTimer = null;
  let relaxTimer = null;
  let rafId = 0;

  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let latestX = 0;
  let latestVx = 0;
  let lastTime = 0;
  let currentCenter = 0;

  let cachedNavLeft = 0;
  let cachedNavWidth = 0;
  let baseGliderWidth = 84;
  let cachedTabs = [];
  let gliderEl = null;
  let gliderBodyEl = null;

  let startTapLink = null;
  let focusedTab = null;
  let suppressClickUntil = 0;

  navEl.addEventListener("dragstart", (e) => e.preventDefault());
  navEl.addEventListener("contextmenu", (e) => e.preventDefault());
  navEl.addEventListener("selectstart", (e) => e.preventDefault());

  // Cegah preview URL / callout iOS Safari & Chrome Mobile saat long-press <a href>
  navEl.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches && e.touches.length === 1) {
        e.preventDefault();
      }
    },
    { passive: false }
  );

  navEl.addEventListener(
    "click",
    (e) => {
      if (performance.now() < suppressClickUntil) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    true
  );

  // Snapshot posisi tab 1x di awal sentuhan (bukan tiap frame!)
  const snapshotGeometry = () => {
    gliderEl = navEl.querySelector(".nav-glider");
    gliderBodyEl = navEl.querySelector(".nav-glider-body");
    const rect = navEl.getBoundingClientRect();
    cachedNavLeft = rect.left;
    cachedNavWidth = navEl.clientWidth || rect.width;
    cachedTabs = [...navEl.querySelectorAll("a[data-nav-key]")].map((el) => {
      const left = el.offsetLeft;
      const width = el.offsetWidth;
      return { el, left, width, center: left + width * 0.5 };
    });
    baseGliderWidth = state.width || (cachedTabs[0] && cachedTabs[0].width) || 84;
    if (gliderEl && baseGliderWidth > 0) {
      gliderEl.style.width = `${baseGliderWidth}px`;
    }
  };

  // Dieksekusi maksimal 1x per VSync frame (0 pembacaan DOM, murni matematika + 2 penulisan GPU transform!)
  const flushLensFrame = () => {
    rafId = 0;
    if (!state.scrubbing || !gliderEl || !gliderBodyEl || !cachedTabs.length) return;

    const relX = latestX - cachedNavLeft;

    let nearest = cachedTabs[0];
    let bestDist = Math.abs(relX - nearest.center);
    for (let i = 1; i < cachedTabs.length; i++) {
      const t = cachedTabs[i];
      const d = Math.abs(relX - t.center);
      if (d < bestDist) {
        bestDist = d;
        nearest = t;
      }
    }

    // Sentuh classList HANYA ketika jari berpindah melewati batas tab (bukan 120x/detik!)
    if (nearest !== focusedTab) {
      if (focusedTab) focusedTab.el.classList.remove("lens-focus");
      nearest.el.classList.add("lens-focus");
      focusedTab = nearest;
    }

    const halfLens = nearest.width * 0.5 * 1.06;
    const blendedCenter = relX * 0.72 + nearest.center * 0.28;
    const minCenter = Math.max(4 + nearest.width * 0.5, halfLens + 2);
    const maxCenter = Math.max(minCenter, cachedNavWidth - minCenter);

    let clampedCenter = blendedCenter;
    if (blendedCenter < minCenter) {
      clampedCenter = minCenter - Math.min(4, (minCenter - blendedCenter) * 0.14);
    } else if (blendedCenter > maxCenter) {
      clampedCenter = maxCenter + Math.min(4, (blendedCenter - maxCenter) * 0.14);
    }

    currentCenter = clampedCenter;
    const tx = clampedCenter - baseGliderWidth * 0.5;
    const widthRatio = baseGliderWidth > 0 ? nearest.width / baseGliderWidth : 1;
    const stretch = Math.min(0.12, Math.abs(latestVx) * 0.07);
    const sx = 1.08 * widthRatio * (1 + stretch);
    const sy = 1.22 * (1 - stretch * 0.42);

    gliderEl.style.transform = `translate3d(${tx.toFixed(1)}px, 0, 0)`;
    gliderBodyEl.style.transform = `scale3d(${sx.toFixed(3)}, ${sy.toFixed(3)}, 1)`;

    clearTimeout(relaxTimer);
    relaxTimer = setTimeout(() => {
      if (!state.scrubbing || !gliderBodyEl || !focusedTab) return;
      const steadyRatio = baseGliderWidth > 0 ? focusedTab.width / baseGliderWidth : 1;
      gliderBodyEl.style.transform = `scale3d(${(1.08 * steadyRatio).toFixed(3)}, 1.22, 1)`;
    }, 80);
  };

  const scheduleLensFrame = () => {
    if (!rafId) {
      rafId = requestAnimationFrame(flushLensFrame);
    }
  };

  const enterLensMode = (clientX) => {
    if (state.scrubbing) return;
    if (!cachedTabs.length) snapshotGeometry();
    if (!gliderEl || !gliderBodyEl || !cachedTabs.length) return;

    state.scrubbing = true;
    latestX = clientX;
    latestVx = 0;
    clearTimeout(state.timer);

    navEl.classList.add("is-lens-mode", "glider-ready");
    gliderEl.classList.remove("is-gliding");
    gliderEl.classList.add("is-lens", "is-scrubbing");
    gliderEl.style.opacity = "1";

    const cap = getCapsuleEl();
    if (cap) cap.classList.add("is-capsule-held");

    if (activePointerId !== null) {
      try {
        navEl.setPointerCapture(activePointerId);
      } catch {
        /* ignore */
      }
    }

    flushLensFrame();
  };

  const finishInteraction = (e, cancelled = false) => {
    if (activePointerId === null || (e && e.pointerId !== activePointerId)) return;

    clearTimeout(holdTimer);
    clearTimeout(relaxTimer);
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }

    const pid = activePointerId;
    const tapCandidate = startTapLink;
    activePointerId = null;
    startTapLink = null;

    if (!state.scrubbing) {
      // Tap cepat di HP (<115ms): langsung pindah halaman 0ms delay + animasi slide mulus!
      if (
        !cancelled &&
        e &&
        e.pointerType === "touch" &&
        tapCandidate &&
        Math.abs(e.clientX - startX) <= 10 &&
        Math.abs(e.clientY - startY) <= 18
      ) {
        suppressClickUntil = performance.now() + 340;
        const href = tapCandidate.getAttribute("href");
        if (href) navigateUrl(href);
      }
      return;
    }

    state.scrubbing = false;
    suppressClickUntil = performance.now() + 340;

    try {
      if (navEl.hasPointerCapture(pid)) navEl.releasePointerCapture(pid);
    } catch {
      /* ignore */
    }

    if (focusedTab) {
      focusedTab.el.classList.remove("lens-focus");
    }
    navEl.classList.remove("is-lens-mode");

    const cap = getCapsuleEl();
    if (cap) cap.classList.remove("is-capsule-held");

    let targetTab = !cancelled && focusedTab ? focusedTab : null;
    if (!targetTab && cachedTabs.length) {
      targetTab = cachedTabs.find((t) => t.el.classList.contains("active")) || cachedTabs[0];
    }
    focusedTab = null;

    if (targetTab && gliderEl && gliderBodyEl) {
      const destLeft = targetTab.left;
      const destWidth = targetTab.width;
      const destKey = targetTab.el.dataset.navKey || currentShellOpts.activePage;

      for (let i = 0; i < cachedTabs.length; i++) {
        cachedTabs[i].el.classList.toggle("active", cachedTabs[i] === targetTab);
      }

      // Selaraskan lebar aktual dari posisi tengah terakhir sebelum melepaskan pegas (bebas loncat!)
      const startSettleLeft = currentCenter - destWidth * 0.5;
      gliderEl.style.width = `${destWidth}px`;
      gliderEl.style.transform = `translate3d(${startSettleLeft.toFixed(1)}px, 0, 0)`;
      void gliderEl.offsetWidth;

      gliderEl.classList.remove("is-scrubbing", "is-lens");
      gliderBodyEl.style.transform = "";
      gliderEl.style.transform = `translate3d(${destLeft}px, 0, 0)`;

      state.left = destLeft;
      state.width = destWidth;
      state.key = destKey;
      state.ready = true;

      if (!cancelled) {
        const href = targetTab.el.getAttribute("href");
        if (href) navigateUrl(href);
      }
    }
  };

  navEl.addEventListener("pointerdown", (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    activePointerId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    lastX = e.clientX;
    latestX = e.clientX;
    latestVx = 0;
    lastTime = performance.now();
    startTapLink = e.target && e.target.closest ? e.target.closest("a[data-nav-key]") : null;
    focusedTab = null;

    snapshotGeometry();

    clearTimeout(holdTimer);
    holdTimer = setTimeout(() => {
      if (activePointerId !== null) {
        enterLensMode(latestX);
      }
    }, 115);
  });

  navEl.addEventListener(
    "pointermove",
    (e) => {
      if (activePointerId === null || e.pointerId !== activePointerId) return;
      const now = performance.now();
      const dt = Math.max(8, now - lastTime);
      latestVx = (e.clientX - lastX) / dt;
      lastX = e.clientX;
      latestX = e.clientX;
      lastTime = now;

      if (!state.scrubbing && Math.abs(e.clientX - startX) > 6) {
        clearTimeout(holdTimer);
        enterLensMode(e.clientX);
        return;
      }

      if (state.scrubbing) {
        scheduleLensFrame();
      }
    },
    { passive: true }
  );

  navEl.addEventListener("pointerup", (e) => finishInteraction(e, false), { passive: true });
  navEl.addEventListener("pointercancel", (e) => finishInteraction(e, true), { passive: true });
}

// Perbarui link in-place TANPA menghancurkan DOM .nav-glider supaya animasi slide 100% konsisten!
function reconcileNavLinks(navEl, links, activeKey, isMobile = false) {
  const existing = [...navEl.querySelectorAll("a[data-nav-key]")];
  const sameShape =
    existing.length === links.length &&
    existing.every((el, idx) => el.dataset.navKey === links[idx].key);

  if (sameShape) {
    existing.forEach((el, idx) => {
      const item = links[idx];
      if (el.getAttribute("href") !== item.href) {
        el.setAttribute("href", item.href);
      }
      el.classList.toggle("active", item.key === activeKey);
    });
    return;
  }

  existing.forEach((el) => el.remove());
  for (const item of links) {
    const a = h(
      "a",
      {
        href: item.href,
        dataset: { navKey: item.key },
        class: item.key === activeKey ? "active" : "",
      },
      ic(item.icon),
      isMobile ? h("span", null, item.short) : item.label
    );
    navEl.appendChild(a);
  }
}

function syncNavGlider(navEl, state, forceSnap = false) {
  if (!navEl || state.scrubbing) return;
  const glider = navEl.querySelector(".nav-glider");
  const activeLink = navEl.querySelector("a.active");
  if (!glider || !activeLink || !activeLink.offsetWidth) {
    if (glider) glider.style.opacity = "0";
    navEl.classList.remove("glider-ready");
    state.ready = false;
    return;
  }

  const nextLeft = activeLink.offsetLeft;
  const nextWidth = activeLink.offsetWidth;
  navEl.classList.add("glider-ready");

  if (!state.ready || forceSnap) {
    glider.style.transition = "none";
    glider.style.width = `${nextWidth}px`;
    glider.style.transform = `translate3d(${nextLeft}px, 0, 0)`;
    glider.style.opacity = "1";
    state.left = nextLeft;
    state.width = nextWidth;
    state.key = currentShellOpts.activePage;
    state.ready = true;
    requestAnimationFrame(() => {
      glider.style.transition = "";
    });
    return;
  }

  const samePos = Math.abs(state.left - nextLeft) < 0.5 && Math.abs(state.width - nextWidth) < 0.5;
  if (samePos && state.key === currentShellOpts.activePage) {
    return;
  }

  glider.style.transition = "";
  glider.style.opacity = "1";
  glider.classList.remove("is-gliding");
  void glider.offsetWidth;
  glider.classList.add("is-gliding");

  glider.style.width = `${nextWidth}px`;
  glider.style.transform = `translate3d(${nextLeft}px, 0, 0)`;

  state.left = nextLeft;
  state.width = nextWidth;
  state.key = currentShellOpts.activePage;

  clearTimeout(state.timer);
  state.timer = setTimeout(() => {
    glider.classList.remove("is-gliding");
  }, 480);
}

function refreshAllGliders(forceSnap = false) {
  syncNavGlider(document.getElementById("shellDesktopNav"), desktopGliderState, forceSnap);
  syncNavGlider(document.getElementById("appMobileNav"), mobileGliderState, forceSnap);
}

export function renderAppShell(options = {}) {
  dropdownOpen = false;
  currentShellOpts = {
    extraMenu: [],
    ...currentShellOpts,
    ...options,
  };

  if (!globalBound) {
    globalBound = true;
    document.addEventListener("click", (e) => {
      if (!dropdownOpen) return;
      const wrap = document.getElementById("shellAccountWrap");
      if (wrap && !wrap.contains(e.target)) {
        dropdownOpen = false;
        syncDropdownDOM();
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && dropdownOpen) {
        dropdownOpen = false;
        syncDropdownDOM();
      }
    });

    window.addEventListener(
      "resize",
      () => {
        refreshAllGliders(true);
      },
      { passive: true }
    );

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => refreshAllGliders(true)).catch(() => {});
    }

    startVersionPoller();
  }

  paintHeader();
  paintMobileNav();
  paintFooter();
}

function syncDropdownDOM() {
  const btn = document.getElementById("shellAccountBtn");
  const menu = document.getElementById("shellAccountDrop");
  if (btn) btn.classList.toggle("open", dropdownOpen);
  if (menu) menu.hidden = !dropdownOpen;
}

function navLinksFor(slug) {
  const clsParam = slug ? { id: slug } : {};
  const showAdminTab = StudentSession.isSuperAdmin();
  const items = [
    { key: "home", label: "Beranda", short: "Beranda", icon: "fa-solid fa-id-badge", href: pageUrl("index") },
    { key: "kisi", label: "Kisi-Kisi", short: "Kisi", icon: "fa-solid fa-book-open-reader", href: pageUrl("kisi", clsParam) },
    { key: "quiz", label: "Latihan Soal", short: "Soal", icon: "fa-solid fa-pen-ruler", href: pageUrl("quiz", clsParam) },
    { key: "nilai", label: "Nilai Saya", short: "Nilai", icon: "fa-solid fa-chart-line", href: pageUrl("nilai") },
  ];
  if (showAdminTab) {
    items.push(
      {
        key: "analisis",
        label: "Analisis",
        short: "Analisis",
        icon: "fa-solid fa-chart-pie",
        href: pageUrl("analisis"),
      },
      {
        key: "admin",
        label: "Admin",
        short: "Admin",
        icon: "fa-solid fa-sliders",
        href: pageUrl("admin"),
      }
    );
  }
  return items;
}

function ensureHeaderScaffold(headerHost) {
  let capsule = document.getElementById("shellHeaderCapsule");
  if (capsule) return capsule;

  const brandLink = h(
    "a",
    { class: "brand-link", id: "shellBrandLink", href: pageUrl("index") },
    h("span", { class: "brand-mark" }, ic("fa-solid fa-graduation-cap")),
    h(
      "span",
      { class: "brand-text" },    
      h("span", { class: "brand-name" }, "e-learniz"),
      h("span", { class: "brand-sub" }, "an exam web created by nimi (nizam)")
    )
  );

  const classBadge = h(
    "a",
    {
      class: "class-badge-top",
      id: "shellClassBadge",
      href: pageUrl("index"),
      title: "Klik untuk lihat Kartu Peserta",
      hidden: true,
    },
    ic("fa-solid fa-graduation-cap"),
    h("span", { id: "shellClassBadgeText" })
  );

  const desktopNav = h(
    "nav",
    { class: "desktop-nav", id: "shellDesktopNav", "aria-label": "Navigasi Utama" },
    h("span", { class: "nav-glider" }, h("span", { class: "nav-glider-body" }))
  );

  const accountBtn = h(
    "button",
    {
      type: "button",
      class: "account-trigger",
      id: "shellAccountBtn",
      onClick: (e) => {
        e.stopPropagation();
        dropdownOpen = !dropdownOpen;
        syncDropdownDOM();
      },
    },
    h("span", { class: "account-ava", id: "shellAccountAva" }, "👤"),
    h("span", { class: "account-name", id: "shellAccountName" }, "Tamu"),
    ic("fa-solid fa-chevron-down account-caret")
  );

  const dropdownMenu = h("div", {
    class: "account-dropdown",
    id: "shellAccountDrop",
    hidden: true,
  });

  capsule = h(
    "div",
    { class: "header-capsule", id: "shellHeaderCapsule" },
    h(
      "div",
      { class: "glass-surface", "aria-hidden": "true" },
      h("span", { class: "glass-glare" })
    ),
    h(
      "div",
      { class: "header-inner", id: "shellHeaderInner" },
      h("div", { class: "brand-group" }, brandLink, classBadge),
      desktopNav,
      h("div", { class: "account-menu-wrap", id: "shellAccountWrap" }, accountBtn, dropdownMenu)
    )
  );

  mount(headerHost, capsule);
  bindCapsuleGlassPhysics(capsule);
  bindDockLensScrubbing(desktopNav, desktopGliderState, () => capsule);
  return capsule;
}

function paintHeader() {
  const headerHost = document.getElementById("appHeader");
  if (!headerHost) return;

  ensureHeaderScaffold(headerHost);

  const prof = StudentSession.get();
  const slug = currentShellOpts.classSlug || (prof && prof.slug) || "";
  const clsLabel = currentShellOpts.className || (slug ? slug.toUpperCase() : "");
  const links = navLinksFor(slug);

  const hasProfile = Boolean(prof && prof.name);
  const initial = hasProfile ? String(prof.name).trim().charAt(0).toUpperCase() : "👤";
  const displayName = hasProfile ? prof.name : "Tamu";
  const extraItems = currentShellOpts.extraMenu || [];

  const brandLink = document.getElementById("shellBrandLink");
  if (brandLink) {
    brandLink.setAttribute("href", slug ? pageUrl("kisi", { id: slug }) : pageUrl("index"));
  }
  const classBadge = document.getElementById("shellClassBadge");
  const classBadgeText = document.getElementById("shellClassBadgeText");
  if (classBadge && classBadgeText) {
    classBadge.setAttribute("href", pageUrl("index"));
    classBadge.hidden = !clsLabel;
    classBadgeText.textContent = clsLabel;
  }

  const desktopNav = document.getElementById("shellDesktopNav");
  if (desktopNav) {
    reconcileNavLinks(desktopNav, links, currentShellOpts.activePage, false);
    syncNavGlider(desktopNav, desktopGliderState, false);
  }

  const avaEl = document.getElementById("shellAccountAva");
  const nameEl = document.getElementById("shellAccountName");
  if (avaEl) avaEl.textContent = initial;
  if (nameEl) nameEl.textContent = displayName;
  syncDropdownDOM();

  const dropdownMenu = document.getElementById("shellAccountDrop");
  if (dropdownMenu) {
    const isSuper = StudentSession.isSuperAdmin();
    mount(
      dropdownMenu,
      h(
        "div",
        { class: "drop-header" },
        h("strong", null, hasProfile ? prof.name : "Belum Pilih Akun"),
        h(
          "span",
          null,
          isSuper
            ? `${clsLabel || "Portal"} • Super Admin`
            : clsLabel
              ? `Kelas aktif: ${clsLabel}`
              : "Pilih kelas di Beranda"
        )
      ),
      extraItems.map((item) =>
        h(
          "button",
          {
            type: "button",
            class: `drop-item${item.danger ? " danger" : ""}`,
            onClick: () => {
              dropdownOpen = false;
              syncDropdownDOM();
              item.onClick();
            },
          },
          ic(item.icon || "fa-solid fa-circle"),
          item.label
        )
      ),
      extraItems.length ? h("div", { class: "drop-divider" }) : null,
      h(
        "a",
        {
          class: "drop-item",
          href: pageUrl("index"),
          onClick: () => {
            dropdownOpen = false;
            syncDropdownDOM();
          },
        },
        ic("fa-solid fa-user-check"),
        hasProfile ? "Kartu Peserta / Ganti Akun" : "Pilih Kelas & Akun"
      ),
      isSuper
        ? [
            h(
              "a",
              {
                class: "drop-item",
                href: pageUrl("analisis"),
                onClick: () => {
                  dropdownOpen = false;
                  syncDropdownDOM();
                },
              },
              ic("fa-solid fa-chart-pie"),
              "Analisis Nilai Siswa"
            ),
            h(
              "a",
              {
                class: "drop-item",
                href: pageUrl("admin"),
                onClick: () => {
                  dropdownOpen = false;
                  syncDropdownDOM();
                },
              },
              ic("fa-solid fa-sliders"),
              "Buka Studio Admin"
            ),
          ]
        : null,
      hasProfile
        ? [
            h("div", { class: "drop-divider" }),
            h(
              "button",
              {
                type: "button",
                class: "drop-item danger",
                onClick: () => {
                  dropdownOpen = false;
                  syncDropdownDOM();
                  if (!isSuper && StudentSession.switchRemaining() <= 0) {
                    notify("Kuota ganti akun hari ini (2x) sudah habis. Coba besok ya!", true);
                    return;
                  }
                  if (isSuper) logoutAdminSession();
                  StudentSession.consumeSwitch();
                  StudentSession.clear();
                  navigate("home", {}, { replace: true, force: true });
                },
              },
              ic("fa-solid fa-arrow-right-from-bracket"),
              isSuper ? "Keluar Akun" : `Keluar Akun (sisa ${StudentSession.switchRemaining()}x)`
            ),
          ]
        : null
    );
  }
}

function paintMobileNav() {
  let navHost = document.getElementById("appMobileNav");
  if (!navHost) {
    navHost = h(
      "nav",
      { class: "mobile-nav", id: "appMobileNav", "aria-label": "Menu Bawah" },
      h("div", { class: "glass-surface", "aria-hidden": "true" }),
      h("span", { class: "nav-glider" }, h("span", { class: "nav-glider-body" }))
    );
    document.body.appendChild(navHost);
    bindCapsuleGlassPhysics(navHost);
    bindDockLensScrubbing(navHost, mobileGliderState, () => navHost);
  }

  const prof = StudentSession.get();
  const slug = currentShellOpts.classSlug || (prof && prof.slug) || "";
  const links = navLinksFor(slug);

  reconcileNavLinks(navHost, links, currentShellOpts.activePage, true);
  syncNavGlider(navHost, mobileGliderState, false);
}

function paintFooter() {
  const footHost = document.getElementById("appFooter");
  if (!footHost) return;
  const prof = StudentSession.get();
  const slug = currentShellOpts.classSlug || (prof && prof.slug) || "";
  const clsParam = slug ? { id: slug } : {};

  mount(
    footHost,
    h("span", null, "© 2026 e-learniz.my.id • Dibuat oleh Nizam (nimi)"),
    h(
      "div",
      { class: "footer-links" },
      h("a", { href: pageUrl("kisi", clsParam) }, "Kisi-Kisi"),
      h("a", { href: pageUrl("quiz", clsParam) }, "Latihan Soal"),
      h("a", { href: pageUrl("nilai") }, "Nilai Saya"),
      StudentSession.isSuperAdmin() ? h("a", { href: pageUrl("analisis") }, "Analisis Siswa") : null,
      StudentSession.isSuperAdmin() ? h("a", { href: pageUrl("admin") }, "Studio Admin") : null
    )
  );
}

export function requireLoginForQuiz(nextQuizHref = "") {
  if (StudentSession.isLoggedIn()) return true;

  const params = { akun: "1" };
  if (nextQuizHref) params.next = nextQuizHref;

  openModal({
    title: "Masuk Terlebih Dahulu",
    content: h(
      "div",
      null,
      h(
        "p",
        { style: { fontWeight: "700", color: "var(--navy-950)", marginBottom: "8px" } },
        "Kamu harus masuk dulu untuk mengerjakan latihan soal."
      ),
      h(
        "p",
        { style: { fontSize: "0.85rem", color: "var(--ink-500)" } },
        "Silakan pilih kelas dan akun namamu di halaman Beranda agar progres serta skor latihanmu tercatat."
      )
    ),
    actions: [
      { label: "Batal", variant: "btn-outline" },
      {
        label: "Masuk di Beranda →",
        variant: "btn-gold",
        icon: "fa-solid fa-right-to-bracket",
        onClick: () => {
          closeModal();
          navigate("home", params);
        },
      },
    ],
  });
  return false;
}

export function promptIdentityOnce() {
  if (StudentSession.isConfirmed()) return;
  const prof = StudentSession.get();
  if (!prof || !prof.name) return;

  openModal({
    title: `Konfirmasi Akun`,
    content: h(
      "p",
      null,
      "Kamu terdeteksi masuk sebagai ",
      h("strong", null, prof.name),
      ". Pastikan ini benar namamu supaya nilai pribadi dan progres latihanmu tampil akurat."
    ),
    actions: [
      {
        label: "Bukan, Ganti Akun",
        variant: "btn-outline",
        onClick: () => {
          closeModal();
          navigate("home");
        },
      },
      {
        label: "Ya, Benar Ini Aku",
        variant: "btn-gold",
        onClick: () => {
          StudentSession.markConfirmed();
          closeModal();
        },
      },
    ],
  });
}

// ---------- POLLING VERSION.JSON & AUTO CACHE-BUST ----------
let updatePromptShown = false;

function hardReloadWithBust(targetVer) {
  PageCache.bust();
  try {
    sessionStorage.setItem("exam_reloaded_ver", String(targetVer));
  } catch {
    /* ignore */
  }
  const base = location.pathname.replace(/index\.html$/i, "") || "/";
  const hash = location.hash || "#/";
  location.replace(`${base}?_cb=${encodeURIComponent(targetVer)}${hash}`);
}

function startVersionPoller() {
  let bootCheck = true;

  const checkVersion = async () => {
    if (updatePromptShown || document.visibilityState === "hidden") return;
    try {
      const res = await fetch(`/version.json?_=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const remoteVer = Number(data && data.v);
      if (!Number.isFinite(remoteVer)) return;

      if (remoteVer !== ENV.APP_VERSION) {
        let alreadyTried = "";
        try {
          alreadyTried = sessionStorage.getItem("exam_reloaded_ver") || "";
        } catch {
          /* ignore */
        }

        // Jika saat pertama buka tab ternyata HTML/JS lokal masih versi cache lama, langsung auto-refresh pakai ?_cb= baru!
        if (bootCheck && alreadyTried !== String(remoteVer)) {
          bootCheck = false;
          hardReloadWithBust(remoteVer);
          return;
        }

        if (!updatePromptShown && alreadyTried !== String(remoteVer)) {
          updatePromptShown = true;
          openModal({
            title: "Pembaruan Tersedia",
            content: "Versi terbaru halaman ujian sudah tayang. Muat ulang sekarang agar data & tampilan langsung terbarui.",
            actions: [
              {
                label: "Muat Ulang Sekarang",
                variant: "btn-gold",
                icon: "fa-solid fa-rotate",
                onClick: () => hardReloadWithBust(remoteVer),
              },
            ],
          });
        }
      }
      bootCheck = false;
    } catch {
      bootCheck = false;
    }
  };

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      PageCache.bust();
      checkVersion();
    }
  });

  checkVersion();
  setInterval(checkVersion, 45_000);
}
