// ==========================================================================
// VIEW: STUDIO ADMIN — Otomatis Terbuka untuk Akun Super Admin (Tanpa PIN Gate!)
// ==========================================================================

import { renderAppShell } from "../components/navbar.js?cb=83";
import { getActiveClasses, getClassBundle } from "../core/api.js?cb=83";
import { h, ic, mount, renderSkeletons } from "../core/dom.js?cb=83";
import { ENV, pageUrl } from "../core/env.js?cb=83";
import { StudentSession } from "../core/storage.js?cb=83";
import {
  mountGuruPanel,
  mountJadwalPanel,
  mountKisiPanel,
  mountMonitorPanel,
  mountNilaiRequestsPanel,
  mountSoalPanel,
} from "./admin-panels.js?cb=83";

export async function mountAdminView({ root, query, signal }) {
  let stopMonitor = null;

  const clearMonitor = () => {
    if (typeof stopMonitor === "function") {
      stopMonitor();
      stopMonitor = null;
    }
  };

  const prof = StudentSession.get();
  const isSuper = StudentSession.isSuperAdmin();

  renderAppShell({
    activePage: "admin",
    classSlug: (prof && prof.slug) || "",
  });

  // Jika belum masuk sebagai akun super_admin, tampilkan kartu info (tanpa form PIN terpisah)
  if (!isSuper) {
    mount(
      root,
      h(
        "div",
        { class: "vault-card fade-up" },
        h("div", { class: "vault-icon" }, ic("fa-solid fa-crown")),
        h("h1", { style: { fontSize: "1.32rem", fontWeight: "800", marginBottom: "6px" } }, "Khusus Akun Super Admin"),
        h(
          "p",
          { style: { fontSize: "0.86rem", color: "var(--ink-500)", marginBottom: "18px" } },
          "Studio Admin tidak memakai PIN terpisah dan otomatis terbuka ketika kamu masuk menggunakan akun Super Admin di Beranda."
        ),
        h(
          "a",
          {
            class: "btn btn-gold",
            style: { width: "100%" },
            href: pageUrl("index", { next: pageUrl("admin"), akun: "1" }),
          },
          ic("fa-solid fa-id-badge"),
          "Pilih Akun di Beranda →"
        )
      )
    );
    return () => clearMonitor();
  }

  // ---------- LANGSUNG BUKA STUDIO WORKSPACE UNTUK SUPER ADMIN ----------
  mount(root, renderSkeletons(3));
  let classes = [];
  let subjects = [];

  try {
    classes = await getActiveClasses({ force: true });
    if (signal.aborted) return () => clearMonitor();
    if (classes.length) {
      const b = await getClassBundle(String(classes[0].id));
      if (signal.aborted) return () => clearMonitor();
      subjects = b.subjects || [];
    }
  } catch (err) {
    if (signal.aborted) return () => clearMonitor();
    mount(root, h("div", { class: "empty-box" }, "Gagal menyiapkan Studio Admin.", h("br"), String(err.message || err)));
    return () => clearMonitor();
  }

  if (!classes.length) {
    mount(root, h("div", { class: "empty-box" }, "Belum ada kelas terdaftar di tabel exam_classes."));
    return () => clearMonitor();
  }

  const defaultCls = classes.find((c) => prof && c.slug === prof.slug) || classes[0];
  let currentClassId = Number(defaultCls.id);
  const initialTab = (query && query.get("tab")) || "jadwal";
  let activeTab = ["jadwal", "kisi", "soal", "guru", "nilai_req", "monitor"].includes(initialTab)
    ? initialTab
    : "jadwal";
  const panelHost = h("div", { style: { marginTop: "16px" } });

  const classSelect = h(
    "select",
    {
      class: "select",
      style: { width: "auto", minWidth: "200px", fontWeight: "800" },
      onChange: () => {
        currentClassId = Number(classSelect.value);
        renderActivePanel();
      },
    },
    classes.map((c) => h("option", { value: String(c.id), selected: c.id === defaultCls.id }, c.name))
  );

  const tabs = [
    { key: "jadwal", icon: "fa-solid fa-calendar-days", label: "Jadwal Ujian" },
    { key: "kisi", icon: "fa-solid fa-book-open", label: "Kisi-Kisi & R2" },
    { key: "soal", icon: "fa-solid fa-list-check", label: "Bank Soal" },
    { key: "guru", icon: "fa-solid fa-chalkboard-user", label: "Guru Mapel" },
    { key: "nilai_req", icon: "fa-solid fa-hand-sparkles", label: "Request Nilai" },
    { key: "monitor", icon: "fa-solid fa-tower-broadcast", label: "Live Monitor" },
  ];

  const tabBar = h("div", { class: "pill-bar" });
  const syncTabsUI = () => {
    mount(
      tabBar,
      tabs.map((t) =>
        h(
          "button",
          {
            type: "button",
            class: `pill-tab${t.key === activeTab ? " active" : ""}`,
            onClick: () => {
              if (activeTab === t.key) return;
              activeTab = t.key;
              syncTabsUI();
              renderActivePanel();
            },
          },
          ic(t.icon),
          t.label
        )
      )
    );
  };

  const renderActivePanel = () => {
    clearMonitor();
    if (activeTab === "jadwal") mountJadwalPanel(panelHost, { classId: currentClassId });
    else if (activeTab === "kisi") mountKisiPanel(panelHost, { classId: currentClassId, classes });
    else if (activeTab === "soal") mountSoalPanel(panelHost, { classId: currentClassId, classes });
    else if (activeTab === "guru") mountGuruPanel(panelHost, { classId: currentClassId });
    else if (activeTab === "nilai_req") mountNilaiRequestsPanel(panelHost, { classes });
    else if (activeTab === "monitor") {
      stopMonitor = mountMonitorPanel(panelHost, { classes, subjects });
    }
  };

  syncTabsUI();

  mount(
    root,
    h(
      "div",
      { class: "fade-up" },
      h(
        "div",
        { class: "studio-bar" },
        h(
          "div",
          { style: { display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" } },
          h("span", { class: "badge badge-gold" }, ic("fa-solid fa-crown"), `Super Admin: ${(prof && prof.name) || "Nizam"}`),
          h("span", { class: "badge badge-navy" }, ic("fa-solid fa-cloud"), ENV.R2_ENABLED ? "Cloudflare R2 Aktif" : "R2 Nonaktif")
        ),
        classSelect
      ),
      tabBar,
      panelHost
    )
  );

  renderActivePanel();
  return () => clearMonitor();
}
