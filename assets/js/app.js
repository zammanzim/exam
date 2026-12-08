// ==========================================================================
// APP — Entry Point Tunggal SPA e-learniz (Router + View Lifecycle Controller)
// ==========================================================================

import { closeModal } from "./components/dialog.js?cb=88";
import { closeLightbox } from "./components/lightbox.js?cb=88";
import { h, mount, renderSkeletons } from "./core/dom.js?cb=88";
import { startRouter } from "./core/router.js?cb=88";
import { mountAdminView } from "./pages/admin.js?cb=88";
import { mountAnalisisView } from "./pages/analisis.js?cb=88";
import { mountHomeView } from "./pages/home.js?cb=88";
import { mountKisiView } from "./pages/kisi.js?cb=88";
import { mountNilaiView } from "./pages/nilai.js?cb=88";
import { mountQuizView } from "./pages/quiz.js?cb=88";

const VIEWS = {
  home: mountHomeView,
  kisi: mountKisiView,
  quiz: mountQuizView,
  nilai: mountNilaiView,
  analisis: mountAnalisisView,
  admin: mountAdminView,
};

const DEFAULT_TITLES = {
  home: "Beranda • Portal Ujian e-learniz",
  kisi: "Jadwal & Kisi-Kisi • e-learniz",
  quiz: "Arena Latihan Soal • e-learniz",
  nilai: "Nilai Pribadi • e-learniz",
  analisis: "Analisis Nilai Siswa • e-learniz",
  admin: "Studio Admin Ujian • e-learniz",
};

let activeController = null;
let activeCleanup = null;

async function handleRoute(route) {
  // Bersihkan view sebelumnya (timer, listener keyboard, polling live monitor, modal terbuka)
  if (activeController) {
    activeController.abort();
    activeController = null;
  }
  if (typeof activeCleanup === "function") {
    try {
      activeCleanup();
    } catch {
      /* ignore */
    }
    activeCleanup = null;
  }

  closeModal();
  closeLightbox();
  window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });

  const root = document.getElementById("pageRoot");
  if (!root) return;

  const controller = new AbortController();
  activeController = controller;

  document.title = DEFAULT_TITLES[route.page] || DEFAULT_TITLES.home;
  mount(root, renderSkeletons(2));

  const viewFn = VIEWS[route.page] || VIEWS.home;
  try {
    const cleanup = await viewFn({
      root,
      route,
      query: route.query,
      signal: controller.signal,
    });
    if (controller.signal.aborted) {
      if (typeof cleanup === "function") cleanup();
      return;
    }
    activeCleanup = cleanup || null;
  } catch (err) {
    if (controller.signal.aborted) return;
    mount(
      root,
      h(
        "div",
        { class: "empty-box" },
        "Terjadi kesalahan saat memuat tampilan.",
        h("br"),
        String((err && err.message) || err)
      )
    );
  }
}

startRouter(handleRoute);
