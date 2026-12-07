// ==========================================================================
// VIEW: NILAI PRIBADI — Gate Opt-In ("Mauu!") → Otomatis Terbuka Saat Admin Tandai Selesai
// 100% pure nilai sendiri (tanpa peringkat, tanpa nilai kelas, tanpa dokumen kelas)
// ==========================================================================

import { closeModal, notify, openModal } from "../components/dialog.js?cb=85";
import { promptIdentityOnce, renderAppShell } from "../components/navbar.js?cb=85";
import {
  getActiveClasses,
  getMyScores,
  listAdminScoreStudents,
  runAdminMutation,
  submitNilaiRequest,
} from "../core/api.js?cb=85";
import { h, ic, mount, renderSkeletons } from "../core/dom.js?cb=85";
import { ENV, pageUrl } from "../core/env.js?cb=85";
import { navigate, syncRouteParams } from "../core/router.js?cb=85";
import { ScoreMaskPrefs, StudentSession } from "../core/storage.js?cb=85";
import { getDeviceKey, initPageTelemetry } from "../core/telemetry.js?cb=85";

const PERIOD_CHRONO = ENV.EXAM_PERIOD_ORDER || ["psasi", "psts", "psat", "asts", "asas"];
const PERIOD_NEWEST_FIRST = [...PERIOD_CHRONO].reverse();
const VALID_TABS = new Set(["rapor", "tren", "simulasi"]);

const COMMON_COMPARE_ROWS = [
  { label: "PABP", keys: { psasi: "pabp", psts: "pabp", psat: "pabp", asts: "pabp", asas: "pabp" } },
  { label: "Pendidikan Pancasila", keys: { psasi: "pp", psts: "pp", psat: "pp", asts: "pp", asas: "pp" } },
  { label: "B. Indonesia", keys: { psasi: "bindo", psts: "bindo", psat: "bindo", asts: "bindo", asas: "bindo" } },
  { label: "B. Inggris", keys: { psasi: "bing", psts: "bing", psat: "bing", asts: "bing", asas: "bing" } },
  { label: "Matematika", keys: { psasi: "mtk", psts: "mtk", psat: "mtk", asts: "mtk", asas: "mtk" } },
  { label: "Sejarah / Sindo", keys: { psasi: "sejarah", psts: "sejarah", psat: "sejarah", asts: "sindo", asas: "sindo" } },
  { label: "B. Jepang", keys: { psasi: "bjepang", psts: "bjepang", psat: "bjepang", asts: "bjepang", asas: "bjepang" } },
  { label: "B. Sunda", keys: { psasi: "bsunda", psts: "bsunda", psat: "bsunda", asts: "bsunda", asas: "bsunda" } },
  { label: "PJOK", keys: { psasi: "pjok", psts: "pjok", psat: "pjok", asts: "pjok", asas: "pjok" } },
];

const EXTRA_COMPARE_ROWS = [
  { label: "KIK", group: "XI", keys: { asts: "kik", asas: "kik" } },
  { label: "KK 1", group: "XI", keys: { asts: "kk1", asas: "kk1" } },
  { label: "KK 2", group: "XI", keys: { asts: "kk2", asas: "kk2" } },
  { label: "KK 3", group: "XI", keys: { asts: "kk3", asas: "kk3" } },
  { label: "Seni Budaya", group: "X", keys: { psasi: "senibudaya", psts: "senibudaya", psat: "senibudaya" } },
  { label: "Informatika", group: "X", keys: { psasi: "informatika", psts: "informatika", psat: "informatika" } },
  { label: "Proipas", group: "X", keys: { psasi: "proipas", psts: "proipas", psat: "proipas" } },
  { label: "DASPRO 1", group: "X", keys: { psasi: "dasprog1", psts: "dasprog1", psat: "dasprog1" } },
  { label: "DASPRO 2", group: "X", keys: { psasi: "dasprog2", psts: "dasprog2", psat: "dasprog2" } },
  { label: "DASPRO 3", group: "X", keys: { psasi: "dasprog3", psts: "dasprog3", psat: "dasprog3" } },
];

function subjectDictFor(periodId) {
  return periodId === "asts" || periodId === "asas" ? ENV.SUBJECTS_2026 : ENV.SUBJECTS_LEGACY;
}

function subjectLabel(periodId, key) {
  const dict = subjectDictFor(periodId);
  return dict[key] || String(key || "").toUpperCase();
}

function fmtScore(val) {
  if (val === null || val === undefined || val === "" || Number.isNaN(Number(val))) return "—";
  const n = Number(val);
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

function fmtAvg(val) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return "—";
  return Number(val).toFixed(2);
}

function formatReqDate(iso) {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function scoreMeta(val) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) {
    return { tier: "empty", badgeCls: "badge-navy", label: "Belum Ada", barCls: "is-empty" };
  }
  const n = Number(val);
  if (n >= 90) return { tier: "great", badgeCls: "badge-ok", label: "Sangat Baik", barCls: "is-ok" };
  if (n >= ENV.KKM) return { tier: "pass", badgeCls: "badge-gold", label: "Tuntas", barCls: "is-pass" };
  return { tier: "remedial", badgeCls: "badge-err", label: "Perlu Perbaikan", barCls: "is-err" };
}

function svgEl(tag, attrs = {}, text = null) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v !== null && v !== undefined) el.setAttribute(k, String(v));
  }
  if (text !== null && text !== undefined) el.textContent = String(text);
  return el;
}

function readSavedTarget() {
  try {
    const raw = Number(localStorage.getItem("nilai_sim_target"));
    if (Number.isFinite(raw) && raw >= 60 && raw <= 100) return raw;
  } catch {
    /* ignore */
  }
  return 85;
}

function saveTarget(val) {
  try {
    localStorage.setItem("nilai_sim_target", String(val));
  } catch {
    /* ignore */
  }
}

export async function mountNilaiView({ root, query, signal }) {
  const initialPeriodParam = (query.get("id") || "").toLowerCase();
  const initialTabParam = (query.get("tab") || "").toLowerCase();
  const initialPreviewUid = query.get("preview_uid") || null;
  const initialPreviewCid = query.get("preview_cid") ? Number(query.get("preview_cid")) : null;

  let activePeriod = ENV.EXAMS[initialPeriodParam] ? initialPeriodParam : "";
  let activeTab = VALID_TABS.has(initialTabParam) ? initialTabParam : "rapor";
  let payload = null;
  let subjectFilter = "all";
  let subjectSort = "default";
  let maskAllOnScreen = false;
  let busyOptIn = false;

  // State simulasi lokal (tidak mengubah database)
  let simTarget = readSavedTarget();
  const simEdits = {};

  // State khusus Super Admin
  let adminPreviewUserId = initialPreviewUid;
  let adminPreviewClassId = initialPreviewCid;
  let adminShowHidden = false;
  let adminViewOptInPreview = false;

  const prof = StudentSession.get();
  const deviceKey = getDeviceKey();
  const initialSlug = (prof && prof.slug) || ENV.DEFAULT_CLASS;

  renderAppShell({
    activePage: "nilai",
    classSlug: initialSlug,
    className: (prof && prof.className) || "",
  });

  initPageTelemetry("nilai", initialSlug);
  promptIdentityOnce();

  const wrapEl = h("div", { class: "fade-up" });
  mount(root, wrapEl);

  const syncUrl = () => {
    syncRouteParams({
      id: activePeriod && activePeriod !== PERIOD_NEWEST_FIRST[0] ? activePeriod : null,
      tab: activeTab && activeTab !== "rapor" ? activeTab : null,
      preview_uid: adminPreviewUserId || null,
      preview_cid: adminPreviewClassId || null,
    });
  };

  const getPeriodObj = (pid) => {
    const all = (payload && payload.periods) || {};
    return (
      all[pid] || {
        has_data: false,
        class_id: null,
        subject_keys: Object.keys(subjectDictFor(pid)),
        hidden_subjects: [],
        scores: {},
        average: null,
        filled_count: 0,
        visible_count: 0,
        pass_count: 0,
        remedial_count: 0,
        highest: null,
        lowest: null,
      }
    );
  };

  const getPrevPeriodWithData = (pid) => {
    const idx = PERIOD_CHRONO.indexOf(pid);
    for (let i = idx - 1; i >= 0; i--) {
      const cand = PERIOD_CHRONO[i];
      const po = getPeriodObj(cand);
      if (po.has_data && po.average !== null) return { id: cand, ...po };
    }
    return null;
  };

  const pickDefaultPeriod = () => {
    if (activePeriod && ENV.EXAMS[activePeriod]) return activePeriod;
    for (const pid of PERIOD_NEWEST_FIRST) {
      if (getPeriodObj(pid).has_data) return pid;
    }
    return PERIOD_NEWEST_FIRST[0] || "asas";
  };

  const updateShellForPayload = () => {
    const isAdm = Boolean(payload && payload.is_admin);
    const stu = (payload && payload.student) || null;
    renderAppShell({
      activePage: "nilai",
      classSlug: (stu && stu.class_slug) || initialSlug,
      className: (stu && stu.class_name) || (prof && prof.className) || "",
      adminActions: isAdm
        ? [
            {
              label: "Preview Siswa",
              icon: "fa-solid fa-user-check",
              onClick: () => openAdminPreviewModal(),
            },
            {
              label: "Atur Mapel Disembunyikan",
              icon: "fa-solid fa-eye-slash",
              onClick: () => openAdminHiddenModal(),
            },
            {
              label: adminShowHidden ? "Sembunyikan Mapel Terkunci" : "Tampilkan Mapel Disembunyikan",
              icon: adminShowHidden ? "fa-solid fa-lock" : "fa-solid fa-unlock-keyhole",
              onClick: () => {
                adminShowHidden = !adminShowHidden;
                loadScores(true);
              },
            },
          ]
        : [],
    });
  };

  async function loadScores(force = false) {
    const curProf = StudentSession.get();
    mount(wrapEl, renderSkeletons(2));

    try {
      const data = await getMyScores({
        viewerUserId: curProf && (curProf.user_id || curProf.userId) ? String(curProf.user_id || curProf.userId) : null,
        viewerName: curProf && curProf.name ? curProf.name : null,
        viewerSlug: curProf && curProf.slug ? curProf.slug : null,
        deviceKey,
        targetUserId: adminPreviewUserId,
        targetClassId: adminPreviewClassId,
        adminShowHidden,
        force,
        onFresh: (fresh) => {
          if (!signal.aborted) {
            payload = fresh;
            activePeriod = pickDefaultPeriod();
            renderPage();
          }
        },
      });
      if (signal.aborted) return;
      payload = data;
      activePeriod = pickDefaultPeriod();
      renderPage();
    } catch (err) {
      if (signal.aborted) return;
      mount(
        wrapEl,
        h(
          "div",
          { class: "empty-box" },
          h("strong", null, "Gagal memuat halaman nilai."),
          h("br"),
          String((err && err.message) || err),
          h(
            "div",
            { style: { marginTop: "12px" } },
            h(
              "button",
              { type: "button", class: "btn btn-sm btn-outline", onClick: () => loadScores(true) },
              ic("fa-solid fa-rotate-right"),
              "Coba Muat Ulang"
            )
          )
        )
      );
    }
  }

  // ==========================================================================
  // OPT-IN GATE ("MAUU!") — TAMPIL SEBELUM ADMIN KLIK SELESAI
  // ==========================================================================
  async function submitDirectOptIn({ name, classSlug, className, uid }) {
    if (busyOptIn) return;
    busyOptIn = true;
    renderPage();
    try {
      const res = await submitNilaiRequest({
        deviceKey,
        userId: uid || "",
        name,
        classSlug: classSlug || "",
        className: className || "",
      });
      if (signal.aborted) return;
      notify(
        res && res.already_requested
          ? "Permintaanmu sudah tercatat sebelumnya ✨"
          : "Siap! Permintaan halaman nilai pribadimu sudah tercatat ✨"
      );
      busyOptIn = false;
      await loadScores(true);
    } catch (err) {
      busyOptIn = false;
      if (!signal.aborted) {
        notify((err && err.message) || "Gagal mengirim permintaan. Coba lagi.", true);
        renderPage();
      }
    }
  }

  async function openGuestNameModal() {
    let classes = [];
    try {
      classes = await getActiveClasses();
    } catch {
      classes = [];
    }

    const curProf = StudentSession.get();
    const nameInput = h("input", {
      type: "text",
      class: "input",
      placeholder: "Tulis nama lengkap / panggilanmu...",
      maxlength: "100",
    });

    const classSelect = h(
      "select",
      { class: "select" },
      h("option", { value: "" }, "— Pilih Kelasmu —"),
      classes.map((c) =>
        h("option", { value: c.slug, selected: curProf && curProf.slug === c.slug }, c.name)
      )
    );

    const handleSend = async () => {
      const cleanName = String(nameInput.value || "").trim();
      if (!cleanName) {
        notify("Tulis namamu dulu supaya tercatat dengan benar.", true);
        nameInput.focus();
        return;
      }
      const selSlug = classSelect.value || "";
      const selCls = classes.find((c) => c.slug === selSlug);
      closeModal();
      await submitDirectOptIn({
        name: cleanName,
        classSlug: selSlug,
        className: selCls ? selCls.name : "",
        uid: "",
      });
    };

    nameInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        handleSend();
      }
    });

    openModal({
      title: "Isi Namamu Dulu",
      content: h(
        "div",
        { style: { display: "grid", gap: "10px" } },
        h(
          "p",
          { style: { fontSize: "0.84rem", color: "var(--ink-500)", lineHeight: "1.55" } },
          "Supaya Nizam tahu siapa yang mau dibuatkan halaman nilai pribadi, isi nama & kelasmu di sini atau pilih akunmu di Beranda."
        ),
        nameInput,
        classes.length ? classSelect : null
      ),
      actions: [
        {
          label: "Pilih Akun di Beranda",
          variant: "btn-outline",
          onClick: () => {
            closeModal();
            navigate("home", { akun: "1", next: pageUrl("nilai") });
          },
        },
        {
          label: "Kirim — Mauu!",
          variant: "btn-gold",
          icon: "fa-solid fa-hand-sparkles",
          onClick: handleSend,
        },
      ],
    });
    setTimeout(() => nameInput.focus(), 60);
  }

  function handleMauClick() {
    if (busyOptIn) return;
    const curProf = StudentSession.get();
    if (curProf && curProf.name) {
      submitDirectOptIn({
        name: curProf.name,
        classSlug: curProf.slug || "",
        className: curProf.className || "",
        uid: curProf.user_id || curProf.userId || "",
      });
    } else {
      openGuestNameModal();
    }
  }

  function renderOptInView() {
    document.title = "Nilai Pribadi • e-learniz";
    const curProf = StudentSession.get();
    const isAdmin = Boolean(payload && payload.is_admin);
    const hasReq = Boolean(payload && payload.requested && payload.request);
    const req = (payload && payload.request) || null;

    const actionBlock =
      hasReq && !adminViewOptInPreview
        ? h(
            "div",
            { class: "nilai-optin-done" },
            h(
              "div",
              { class: "nilai-optin-done-head" },
              ic("fa-solid fa-check-double"),
              h("strong", null, "Sip! Permintaanmu sudah masuk!")
            ),
            h(
              "p",
              null,
              "Tercatat atas nama ",
              h("strong", null, req.name || (curProf && curProf.name) || "Kamu"),
              req.class_name ? ` (${req.class_name})` : "",
              ". Tunggu ya — begitu selesai diproses admin, halaman nilai pribadimu otomatis langsung tampil di sini!"
            ),
            req.created_at
              ? h("small", { class: "mono" }, `Tercatat: ${formatReqDate(req.created_at)}`)
              : null
          )
        : h(
            "div",
            { class: "nilai-optin-cta" },
            h(
              "button",
              {
                type: "button",
                class: "btn btn-lg btn-gold nilai-mau-btn",
                disabled: busyOptIn,
                onClick: handleMauClick,
              },
              ic(busyOptIn ? "fa-solid fa-spinner fa-spin" : "fa-solid fa-hand-sparkles"),
              busyOptIn ? "Mengirim..." : "Mauu!"
            ),
            curProf && curProf.name
              ? h(
                  "div",
                  { class: "nilai-optin-who" },
                  ic("fa-solid fa-id-badge"),
                  h(
                    "span",
                    null,
                    "Akan tercatat sebagai ",
                    h("strong", null, curProf.name),
                    curProf.className ? ` • ${curProf.className}` : ""
                  )
                )
              : h(
                  "div",
                  { class: "nilai-optin-who" },
                  ic("fa-solid fa-circle-info"),
                  h("span", null, "Belum memilih akun? Kamu tetap bisa isi nama saat pencet tombol.")
                )
          );

    mount(
      wrapEl,
      h(
        "div",
        { class: "nilai-optin-wrap" },
        isAdmin ? buildAdminBar() : null,
        h(
          "section",
          { class: "nilai-optin-card" },
          h("div", { class: "nilai-optin-ico" }, ic("fa-solid fa-chart-line")),
          h("span", { class: "eyebrow" }, ic("fa-solid fa-sparkles"), "Halaman Nilai Pribadi"),
          h("h1", { class: "nilai-optin-title" }, "Mau dibikinin halaman nilai buat kamu sendiri?"),
          h(
            "p",
            { class: "nilai-optin-desc" },
            "Yang ada daftar nilai pribadi, analisis nilai, dan perkembangan nilai di setiap ulangan? Pencet ",
            h("strong", null, "Mauu"),
            " di bawah, nanti bakal dibuatin."
          ),
          h(
            "div",
            { class: "nilai-optin-chips" },
            h("span", { class: "nilai-optin-chip" }, ic("fa-solid fa-list-check"), "Daftar Nilai Pribadi"),
            h("span", { class: "nilai-optin-chip" }, ic("fa-solid fa-magnifying-glass-chart"), "Analisis Nilai"),
            h("span", { class: "nilai-optin-chip" }, ic("fa-solid fa-arrow-trend-up"), "Perkembangan Tiap Ulangan")
          ),
          actionBlock
        )
      )
    );
  }

  // ---------- SUPER ADMIN BAR ----------
  function buildAdminBar() {
    if (!payload || !payload.is_admin) return null;
    const stu = payload.student;
    return h(
      "div",
      { class: `nilai-admin-bar${payload.previewing ? " is-previewing" : ""}` },
      h(
        "div",
        { class: "nilai-admin-info" },
        ic(payload.previewing ? "fa-solid fa-user-secret" : "fa-solid fa-shield-halved"),
        payload.previewing && stu
          ? h(
              "span",
              null,
              "Mode Preview Super Admin: ",
              h("strong", null, stu.display_name),
              stu.class_name ? ` (${stu.class_name})` : ""
            )
          : h("span", null, "Super Admin • Siswa baru bisa melihat nilai pribadinya setelah ditandai Selesai di tab Request Nilai")
      ),
      h(
        "div",
        { class: "nilai-admin-actions" },
        payload.previewing
          ? h(
              "button",
              {
                type: "button",
                class: "btn btn-sm btn-gold",
                onClick: () => {
                  adminPreviewUserId = null;
                  adminPreviewClassId = null;
                  adminViewOptInPreview = false;
                  syncUrl();
                  loadScores(true);
                },
              },
              ic("fa-solid fa-arrow-rotate-left"),
              "Kembali ke Nilai Saya"
            )
          : null,
        h(
          "a",
          { class: "btn btn-sm btn-gold", href: pageUrl("admin", { tab: "nilai_req" }) },
          ic("fa-solid fa-hand-sparkles"),
          "Daftar Request"
        ),
        h(
          "button",
          {
            type: "button",
            class: `btn btn-sm ${adminViewOptInPreview ? "btn-primary" : "btn-outline"}`,
            onClick: () => {
              adminViewOptInPreview = !adminViewOptInPreview;
              renderPage();
            },
          },
          ic(adminViewOptInPreview ? "fa-solid fa-chart-line" : "fa-solid fa-eye"),
          adminViewOptInPreview ? "Lihat Nilai Saya" : "Preview Tombol Mauu"
        ),
        !adminViewOptInPreview
          ? h(
              "button",
              { type: "button", class: "btn btn-sm btn-outline", onClick: () => openAdminPreviewModal() },
              ic("fa-solid fa-user-check"),
              "Preview Siswa"
            )
          : null,
        !adminViewOptInPreview
          ? h(
              "button",
              { type: "button", class: "btn btn-sm btn-outline", onClick: () => openAdminHiddenModal() },
              ic("fa-solid fa-eye-slash"),
              "Atur Mapel"
            )
          : null,
        !adminViewOptInPreview
          ? h(
              "button",
              {
                type: "button",
                class: `btn btn-sm ${adminShowHidden ? "btn-primary" : "btn-subtle"}`,
                title: "Tampilkan nilai mapel yang sedang disembunyikan dari siswa",
                onClick: () => {
                  adminShowHidden = !adminShowHidden;
                  loadScores(true);
                },
              },
              ic(adminShowHidden ? "fa-solid fa-eye" : "fa-solid fa-lock"),
              adminShowHidden ? "Mapel Terkunci: Terbuka" : "Mapel Terkunci"
            )
          : null
      )
    );
  }

  // ---------- HERO PRIBADI ----------
  function buildHeroCard() {
    const stu = payload.student || {};
    const po = getPeriodObj(activePeriod);
    const meta = ENV.EXAMS[activePeriod] || { code: activePeriod.toUpperCase(), title: "Ujian Sekolah", term: "" };
    const initial = (stu.display_name || "S").trim().charAt(0).toUpperCase();
    const avg = po.average;
    const statusBadge =
      avg === null
        ? h("span", { class: "nilai-hero-pill is-muted" }, "Belum Ada Nilai")
        : avg >= ENV.KKM
          ? h("span", { class: "nilai-hero-pill is-ok" }, ic("fa-solid fa-circle-check"), `Tuntas KKM ≥ ${ENV.KKM}`)
          : h("span", { class: "nilai-hero-pill is-warn" }, ic("fa-solid fa-triangle-exclamation"), `Di Bawah KKM (${ENV.KKM})`);

    return h(
      "section",
      { class: "nilai-hero" },
      h(
        "div",
        { class: "nilai-hero-left" },
        h("div", { class: "nilai-ava" }, initial),
        h(
          "div",
          { class: "nilai-hero-id" },
          h(
            "div",
            { class: "nilai-hero-eyebrow" },
            ic("fa-solid fa-user-shield"),
            "Rapor Pribadi",
            stu.class_name ? ` • ${stu.class_name}` : ""
          ),
          h("h1", null, stu.display_name || "Siswa"),
          h("p", null, `${meta.code} — ${meta.title}`, meta.term ? ` (${meta.term})` : "")
        )
      ),
      h(
        "div",
        { class: "nilai-hero-right" },
        h("div", { class: "nilai-hero-avg-lbl" }, `Rata-Rata ${meta.code}`),
        h("div", { class: "nilai-hero-avg" }, maskAllOnScreen ? "••.••" : fmtAvg(avg)),
        h(
          "div",
          { class: "nilai-hero-meta" },
          statusBadge,
          po.visible_count > 0
            ? h("span", { class: "nilai-hero-count mono" }, `${po.filled_count}/${po.visible_count} mapel`)
            : null
        )
      )
    );
  }

  // ---------- TAB BAR ----------
  function buildTabsBar() {
    const tabs = [
      { key: "rapor", label: "Rapor Periode", icon: "fa-solid fa-file-lines" },
      { key: "tren", label: "Tren & Perbandingan", icon: "fa-solid fa-chart-line" },
      { key: "simulasi", label: "Simulasi Target", icon: "fa-solid fa-sliders" },
    ];
    return h(
      "div",
      { class: "nilai-tabs", role: "tablist" },
      tabs.map((t) =>
        h(
          "button",
          {
            type: "button",
            role: "tab",
            "aria-selected": activeTab === t.key ? "true" : "false",
            class: `nilai-tab-btn${activeTab === t.key ? " active" : ""}`,
            onClick: () => {
              if (activeTab === t.key) return;
              activeTab = t.key;
              syncUrl();
              renderPage();
            },
          },
          ic(t.icon),
          h("span", null, t.label)
        )
      )
    );
  }

  // ---------- PERIOD PILLS ----------
  function buildPeriodSwitcher() {
    return h(
      "div",
      { class: "nilai-period-bar" },
      PERIOD_NEWEST_FIRST.map((pid) => {
        const meta = ENV.EXAMS[pid];
        const po = getPeriodObj(pid);
        const isAct = activePeriod === pid;
        return h(
          "button",
          {
            type: "button",
            class: `nilai-period-pill${isAct ? " active" : ""}${!po.has_data ? " is-empty" : ""}`,
            onClick: () => {
              if (activePeriod === pid) return;
              activePeriod = pid;
              syncUrl();
              renderPage();
            },
          },
          h("span", { class: "nilai-period-code" }, meta.code),
          h(
            "span",
            { class: "nilai-period-sub mono" },
            po.has_data ? (maskAllOnScreen ? "••" : fmtAvg(po.average)) : "Kosong"
          )
        );
      })
    );
  }

  // ==========================================================================
  // TAB 1: RAPOR PERIODE PRIBADI
  // ==========================================================================
  function renderRaporTab(bodyHost) {
    const po = getPeriodObj(activePeriod);
    const meta = ENV.EXAMS[activePeriod];
    const hiddenSet = new Set(po.hidden_subjects || []);
    const maskedLocal = new Set(ScoreMaskPrefs.getMasked(activePeriod));

    const prevPeriod = getPrevPeriodWithData(activePeriod);
    const deltaAvg =
      po.has_data && po.average !== null && prevPeriod && prevPeriod.average !== null
        ? Number((po.average - prevPeriod.average).toFixed(2))
        : null;

    const allKeys = (po.subject_keys || []).filter(
      (k) => !hiddenSet.has(k) || Boolean(payload.show_hidden)
    );

    const rows = allKeys.map((k, idx) => {
      const raw = po.scores ? po.scores[k] : null;
      const val = raw !== null && raw !== undefined && !Number.isNaN(Number(raw)) ? Number(raw) : null;
      return {
        idx,
        key: k,
        label: subjectLabel(activePeriod, k),
        val,
        hiddenByAdmin: hiddenSet.has(k),
        masked: maskAllOnScreen || maskedLocal.has(k),
      };
    });

    const filtered = rows.filter((r) => {
      if (subjectFilter === "pass") return r.val !== null && r.val >= ENV.KKM;
      if (subjectFilter === "remedial") return r.val !== null && r.val < ENV.KKM;
      return true;
    });

    const sorted = [...filtered].sort((a, b) => {
      if (subjectSort === "desc") {
        if (a.val === null && b.val === null) return a.idx - b.idx;
        if (a.val === null) return 1;
        if (b.val === null) return -1;
        return b.val - a.val || a.idx - b.idx;
      }
      if (subjectSort === "asc") {
        if (a.val === null && b.val === null) return a.idx - b.idx;
        if (a.val === null) return 1;
        if (b.val === null) return -1;
        return a.val - b.val || a.idx - b.idx;
      }
      return a.idx - b.idx;
    });

    const highestTxt = po.highest
      ? `${maskAllOnScreen ? "••" : fmtScore(po.highest.score)} • ${subjectLabel(activePeriod, po.highest.key)}`
      : "—";
    const lowestTxt = po.lowest
      ? `${maskAllOnScreen ? "••" : fmtScore(po.lowest.score)} • ${subjectLabel(activePeriod, po.lowest.key)}`
      : "—";

    const kpiGrid = h(
      "div",
      { class: "nilai-kpi-grid" },
      h(
        "div",
        { class: "nilai-kpi-card" },
        h("div", { class: "nilai-kpi-lbl" }, "Rata-Rata Pribadi"),
        h("div", { class: "nilai-kpi-val" }, maskAllOnScreen ? "••.••" : fmtAvg(po.average)),
        deltaAvg !== null
          ? h(
              "div",
              { class: `nilai-kpi-sub ${deltaAvg > 0 ? "is-up" : deltaAvg < 0 ? "is-down" : ""}` },
              `${deltaAvg > 0 ? "▲ +" : deltaAvg < 0 ? "▼ " : "= "}${deltaAvg.toFixed(2)} vs ${ENV.EXAMS[prevPeriod.id].code}`
            )
          : h("div", { class: "nilai-kpi-sub" }, meta.term || "Periode aktif")
      ),
      h(
        "div",
        { class: "nilai-kpi-card" },
        h("div", { class: "nilai-kpi-lbl" }, `Tuntas KKM (≥ ${ENV.KKM})`),
        h("div", { class: "nilai-kpi-val" }, po.filled_count > 0 ? `${po.pass_count}/${po.filled_count}` : "—"),
        h(
          "div",
          { class: `nilai-kpi-sub ${po.remedial_count > 0 ? "is-down" : po.filled_count > 0 ? "is-up" : ""}` },
          po.filled_count === 0
            ? "Menunggu nilai masuk"
            : po.remedial_count === 0
              ? "Semua mapel tuntas"
              : `${po.remedial_count} mapel perlu perbaikan`
        )
      ),
      h(
        "div",
        { class: "nilai-kpi-card" },
        h("div", { class: "nilai-kpi-lbl" }, "Mapel Tertinggi"),
        h("div", { class: "nilai-kpi-val is-sm" }, po.highest ? (maskAllOnScreen ? "••" : fmtScore(po.highest.score)) : "—"),
        h("div", { class: "nilai-kpi-sub", title: highestTxt }, po.highest ? subjectLabel(activePeriod, po.highest.key) : "Belum ada data")
      ),
      h(
        "div",
        { class: "nilai-kpi-card" },
        h("div", { class: "nilai-kpi-lbl" }, po.remedial_count > 0 ? "Prioritas Perbaikan" : "Mapel Terendah"),
        h("div", { class: "nilai-kpi-val is-sm" }, po.lowest ? (maskAllOnScreen ? "••" : fmtScore(po.lowest.score)) : "—"),
        h("div", { class: "nilai-kpi-sub", title: lowestTxt }, po.lowest ? subjectLabel(activePeriod, po.lowest.key) : "Belum ada data")
      )
    );

    const filterToolbar = h(
      "div",
      { class: "nilai-sheet-controls" },
      h(
        "div",
        { class: "nilai-filter-pills" },
        [
          { key: "all", label: `Semua (${rows.length})` },
          { key: "pass", label: `Tuntas (${po.pass_count})` },
          { key: "remedial", label: `Di Bawah KKM (${po.remedial_count})` },
        ].map((f) =>
          h(
            "button",
            {
              type: "button",
              class: `pill-btn${subjectFilter === f.key ? " active" : ""}`,
              onClick: () => {
                subjectFilter = f.key;
                renderRaporTab(bodyHost);
              },
            },
            f.label
          )
        )
      ),
      h(
        "div",
        { class: "nilai-toolbar-right" },
        h(
          "select",
          {
            class: "select nilai-sort-select",
            "aria-label": "Urutkan mata pelajaran",
            onChange: (e) => {
              subjectSort = e.target.value;
              renderRaporTab(bodyHost);
            },
          },
          h("option", { value: "default", selected: subjectSort === "default" }, "Urutan Standar"),
          h("option", { value: "desc", selected: subjectSort === "desc" }, "Tertinggi → Terendah"),
          h("option", { value: "asc", selected: subjectSort === "asc" }, "Terendah → Tertinggi")
        ),
        h(
          "button",
          {
            type: "button",
            class: `btn btn-sm ${maskAllOnScreen ? "btn-primary" : "btn-outline"}`,
            title: "Sembunyikan sementara angka di layar saat ingin screenshot",
            onClick: () => {
              maskAllOnScreen = !maskAllOnScreen;
              renderPage();
            },
          },
          ic(maskAllOnScreen ? "fa-solid fa-eye" : "fa-solid fa-eye-slash"),
          maskAllOnScreen ? "Buka Sensor" : "Sensor Layar"
        )
      )
    );

    const listEl = !po.has_data
      ? h(
          "div",
          { class: "empty-box" },
          h("strong", null, `Belum ada nilai untuk periode ${meta.code}.`),
          h("br"),
          h(
            "span",
            { style: { fontSize: "0.85rem", color: "var(--ink-500)" } },
            payload.has_any_data
              ? "Coba pilih periode ujian lainnya di atas, atau gunakan tab Simulasi Target."
              : "Data rekap nilai ujian untuk akun atau kelas ini belum masuk ke database."
          )
        )
      : h(
          "section",
          { class: "nilai-sheet" },
          h(
            "div",
            { class: "nilai-sheet-head" },
            h(
              "div",
              { class: "nilai-sheet-title-wrap" },
              h("h2", null, ic("fa-solid fa-table-list"), `Daftar Nilai ${meta.code}`),
              h("span", { class: "nilai-sheet-sub mono" }, `KKM ${ENV.KKM} • ${po.filled_count}/${po.visible_count} terisi`)
            ),
            filterToolbar
          ),
          !sorted.length
            ? h("div", { class: "empty-box", style: { margin: "14px" } }, "Tidak ada mata pelajaran pada filter ini.")
            : h(
                "div",
                { class: "table-scroll" },
                h(
                  "table",
                  { class: "nilai-rapor-table" },
                  h(
                    "thead",
                    null,
                    h(
                      "tr",
                      null,
                      h("th", { class: "col-no" }, "#"),
                      h("th", { class: "col-mapel" }, "Mata Pelajaran"),
                      h("th", { class: "col-bar" }, "Capaian"),
                      h("th", { class: "col-status" }, "Status"),
                      h("th", { class: "col-score" }, "Nilai")
                    )
                  ),
                  h(
                    "tbody",
                    null,
                    sorted.map((r, pos) => {
                      const sm = scoreMeta(r.val);
                      const pct = r.val !== null ? Math.max(0, Math.min(100, r.val)) : 0;
                      const isRem = r.val !== null && r.val < ENV.KKM;
                      return h(
                        "tr",
                        { class: isRem ? "is-remedial" : "" },
                        h("td", { class: "col-no mono" }, String(pos + 1).padStart(2, "0")),
                        h(
                          "td",
                          { class: "col-mapel" },
                          h(
                            "div",
                            { class: "nilai-tbl-mapel" },
                            h("span", { class: "nilai-tbl-name" }, r.label),
                            r.hiddenByAdmin
                              ? h("span", { class: "badge badge-err" }, "Terkunci Admin")
                              : null
                          )
                        ),
                        h(
                          "td",
                          { class: "col-bar" },
                          h(
                            "div",
                            { class: "nilai-tbl-meter", title: `KKM ${ENV.KKM}` },
                            h("div", {
                              class: `nilai-meter-fill ${sm.barCls}`,
                              style: { width: r.masked ? "0%" : `${pct}%` },
                            }),
                            h("span", { class: "nilai-kkm-tick", style: { left: `${ENV.KKM}%` } })
                          )
                        ),
                        h(
                          "td",
                          { class: "col-status" },
                          h(
                            "span",
                            { class: `nilai-status-pill ${sm.barCls}` },
                            h("span", { class: "nilai-status-dot" }),
                            r.masked && r.val !== null ? "Disensor" : sm.label
                          )
                        ),
                        h(
                          "td",
                          { class: "col-score" },
                          h(
                            "div",
                            { class: "nilai-tbl-score-wrap" },
                            h(
                              "span",
                              { class: `nilai-tbl-score mono ${sm.barCls}` },
                              r.masked && r.val !== null ? "••" : fmtScore(r.val)
                            ),
                            r.val !== null
                              ? h(
                                  "button",
                                  {
                                    type: "button",
                                    class: "nilai-mask-btn is-compact",
                                    title: r.masked ? "Tampilkan nilai di layar" : "Sembunyikan sementara di layar",
                                    onClick: () => {
                                      if (maskAllOnScreen) {
                                        maskAllOnScreen = false;
                                        renderPage();
                                        return;
                                      }
                                      ScoreMaskPrefs.toggleMasked(activePeriod, r.key);
                                      renderRaporTab(bodyHost);
                                    },
                                  },
                                  ic(r.masked ? "fa-solid fa-eye" : "fa-regular fa-eye-slash")
                                )
                              : h("span", { class: "nilai-mask-spacer is-compact" })
                          )
                        )
                      );
                    })
                  ),
                  h(
                    "tfoot",
                    null,
                    h(
                      "tr",
                      { class: "nilai-tbl-foot" },
                      h("td", { class: "col-no mono" }, "Σ"),
                      h(
                        "td",
                        { class: "col-mapel" },
                        h(
                          "div",
                          { class: "nilai-tbl-foot-left" },
                          h("strong", null, `Rata-Rata ${meta.code}`),
                          h("span", { class: "nilai-tbl-foot-meta" }, `${po.pass_count}/${po.filled_count} tuntas KKM`)
                        )
                      ),
                      h("td", { class: "col-bar" }),
                      h(
                        "td",
                        { class: "col-status" },
                        deltaAvg !== null
                          ? h(
                              "span",
                              { class: `nilai-delta mono ${deltaAvg > 0 ? "is-up" : deltaAvg < 0 ? "is-down" : "is-flat"}` },
                              `${deltaAvg > 0 ? "▲ +" : deltaAvg < 0 ? "▼ " : "= "}${deltaAvg.toFixed(2)}`
                            )
                          : null
                      ),
                      h(
                        "td",
                        { class: "col-score" },
                        h(
                          "div",
                          { class: "nilai-tbl-score-wrap" },
                          h("strong", { class: "nilai-tbl-avg mono" }, maskAllOnScreen ? "••.••" : fmtAvg(po.average)),
                          h("span", { class: "nilai-mask-spacer is-compact" })
                        )
                      )
                    )
                  )
                )
              )
        );

    const hiddenCount = (po.hidden_subjects || []).length;
    const footerNote = h(
      "div",
      { class: "nilai-foot-note" },
      ic("fa-solid fa-lock"),
      h(
        "span",
        null,
        hiddenCount > 0 && !payload.show_hidden
          ? `Hanya nilai pribadimu yang ditampilkan. ${hiddenCount} mapel periode ${meta.code} masih disembunyikan admin sambil menunggu rekap selesai.`
          : "Hanya nilai pribadimu yang ditampilkan di halaman ini. Tidak ada peringkat maupun nilai siswa lain."
      )
    );

    mount(bodyHost, buildPeriodSwitcher(), kpiGrid, listEl, footerNote);
  }

  // ==========================================================================
  // TAB 2: TREN & PERBANDINGAN ANTAR PERIODE (PSAS → PSTS → PSAT → ASTS)
  // ==========================================================================
  function buildTrendChartSvg(points) {
    const W = 560;
    const H = 205;
    const padL = 42;
    const padR = 26;
    const padT = 26;
    const padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const validVals = points.filter((p) => p.avg !== null).map((p) => p.avg);
    const minVal = Math.max(0, Math.min(60, Math.floor((Math.min(...validVals, 70) - 5) / 5) * 5));
    const maxVal = 100;
    const span = Math.max(10, maxVal - minVal);

    const yFor = (v) => padT + plotH - ((v - minVal) / span) * plotH;
    const xFor = (i) =>
      points.length <= 1 ? padL + plotW / 2 : padL + (i / (points.length - 1)) * plotW;

    const svg = svgEl("svg", {
      viewBox: `0 0 ${W} ${H}`,
      class: "nilai-trend-svg",
      role: "img",
      "aria-label": "Grafik tren rata-rata nilai antar periode ujian",
    });

    const ticks = [minVal, ENV.KKM, 90, 100].filter(
      (v, i, arr) => v >= minVal && v <= maxVal && arr.indexOf(v) === i
    );
    ticks.forEach((tv) => {
      const y = yFor(tv);
      const isKkm = tv === ENV.KKM;
      svg.appendChild(
        svgEl("line", {
          x1: padL,
          y1: y.toFixed(1),
          x2: W - padR,
          y2: y.toFixed(1),
          stroke: isKkm ? "#c98a12" : "#e5dec9",
          "stroke-width": isKkm ? "1.4" : "1",
          "stroke-dasharray": isKkm ? "5 4" : "none",
        })
      );
      svg.appendChild(
        svgEl(
          "text",
          {
            x: padL - 8,
            y: (y + 3.5).toFixed(1),
            "text-anchor": "end",
            fill: isKkm ? "#9a6700" : "#78716c",
            "font-size": "10.5",
            "font-weight": isKkm ? "800" : "600",
            "font-family": "JetBrains Mono, monospace",
          },
          isKkm ? "KKM" : String(tv)
        )
      );
    });

    const plotted = points
      .map((p, i) => ({ ...p, x: xFor(i), y: p.avg !== null ? yFor(p.avg) : null }))
      .filter((p) => p.y !== null);

    if (plotted.length >= 2) {
      const areaD =
        `M ${plotted[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} ` +
        plotted.map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ") +
        ` L ${plotted[plotted.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;
      svg.appendChild(svgEl("path", { d: areaD, fill: "rgba(212, 160, 23, 0.14)" }));

      const lineD = plotted
        .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
        .join(" ");
      svg.appendChild(
        svgEl("path", {
          d: lineD,
          fill: "none",
          stroke: "#162544",
          "stroke-width": "3",
          "stroke-linecap": "round",
          "stroke-linejoin": "round",
        })
      );
    }

    points.forEach((p, i) => {
      const x = xFor(i);
      svg.appendChild(
        svgEl(
          "text",
          {
            x: x.toFixed(1),
            y: (H - 10).toFixed(1),
            "text-anchor": "middle",
            fill: p.avg !== null ? "#162544" : "#a8a29e",
            "font-size": "11.5",
            "font-weight": "800",
            "font-family": "Plus Jakarta Sans, sans-serif",
          },
          p.code
        )
      );

      if (p.avg !== null) {
        const y = yFor(p.avg);
        svg.appendChild(
          svgEl("circle", {
            cx: x.toFixed(1),
            cy: y.toFixed(1),
            r: "6.5",
            fill: "#d4a017",
            stroke: "#162544",
            "stroke-width": "2.5",
          })
        );
        svg.appendChild(
          svgEl(
            "text",
            {
              x: x.toFixed(1),
              y: Math.max(14, y - 12).toFixed(1),
              "text-anchor": "middle",
              fill: "#162544",
              "font-size": "11.5",
              "font-weight": "800",
              "font-family": "JetBrains Mono, monospace",
            },
            maskAllOnScreen ? "••" : p.avg.toFixed(1)
          )
        );
      }
    });

    return svg;
  }

  function renderTrenTab(bodyHost) {
    const points = PERIOD_CHRONO.map((pid) => {
      const po = getPeriodObj(pid);
      return {
        id: pid,
        code: ENV.EXAMS[pid].code,
        term: ENV.EXAMS[pid].term,
        avg: po.has_data && po.average !== null ? Number(po.average) : null,
        filled: po.filled_count,
        pass: po.pass_count,
      };
    });

    const activePts = points.filter((p) => p.avg !== null);

    if (!activePts.length) {
      mount(bodyHost, h("div", { class: "empty-box" }, "Belum ada data nilai di periode mana pun untuk dibandingkan."));
      return;
    }

    const firstPt = activePts[0];
    const lastPt = activePts[activePts.length - 1];
    const overallDelta = activePts.length >= 2 ? Number((lastPt.avg - firstPt.avg).toFixed(2)) : null;
    const bestPt = [...activePts].sort((a, b) => b.avg - a.avg)[0];

    const chartCard = h(
      "div",
      { class: "surface-card nilai-trend-card" },
      h(
        "div",
        { class: "nilai-section-head" },
        h(
          "div",
          null,
          h("h2", null, ic("fa-solid fa-chart-line"), "Tren Rata-Rata Pribadi"),
          h("p", null, "Perkembangan nilai rata-ratamu dari periode terlama hingga terbaru (PSAS → PSTS → PSAT → ASTS → ASAS).")
        ),
        overallDelta !== null
          ? h(
              "span",
              { class: `badge ${overallDelta > 0 ? "badge-ok" : overallDelta < 0 ? "badge-err" : "badge-gold"} mono` },
              `${overallDelta > 0 ? "▲ +" : overallDelta < 0 ? "▼ " : "= "}${overallDelta.toFixed(2)} (${firstPt.code} → ${lastPt.code})`
            )
          : h("span", { class: "badge badge-navy" }, "1 Periode Tersedia")
      ),
      buildTrendChartSvg(points),
      h(
        "div",
        { class: "nilai-period-cards" },
        points.map((pt, i) => {
          let prevAvg = null;
          for (let j = i - 1; j >= 0; j--) {
            if (points[j].avg !== null) {
              prevAvg = points[j].avg;
              break;
            }
          }
          const diff = pt.avg !== null && prevAvg !== null ? Number((pt.avg - prevAvg).toFixed(2)) : null;
          const isBest = bestPt && bestPt.id === pt.id && activePts.length >= 2;
          return h(
            "button",
            {
              type: "button",
              class: `nilai-mini-period${isBest ? " is-best" : ""}${pt.avg === null ? " is-empty" : ""}`,
              onClick: () => {
                activePeriod = pt.id;
                activeTab = "rapor";
                syncUrl();
                renderPage();
              },
            },
            h(
              "div",
              { class: "nilai-mini-top" },
              h("strong", null, pt.code),
              isBest ? h("span", { class: "badge badge-gold" }, "Terbaik") : null
            ),
            h("div", { class: "nilai-mini-val mono" }, pt.avg !== null ? (maskAllOnScreen ? "••.••" : pt.avg.toFixed(2)) : "—"),
            h(
              "div",
              { class: `nilai-mini-sub ${diff > 0 ? "is-up" : diff < 0 ? "is-down" : ""}` },
              pt.avg === null
                ? "Belum ada data"
                : diff !== null
                  ? `${diff > 0 ? "▲ +" : diff < 0 ? "▼ " : "= "}${diff.toFixed(2)}`
                  : `${pt.filled} mapel`
            )
          );
        })
      )
    );

    const buildCompareTr = (rowDef) => {
      const vals = {};
      const present = [];
      for (const pid of PERIOD_CHRONO) {
        const k = rowDef.keys[pid];
        if (!k) {
          vals[pid] = null;
          continue;
        }
        const po = getPeriodObj(pid);
        const raw = po.scores ? po.scores[k] : null;
        const num = raw !== null && raw !== undefined && !Number.isNaN(Number(raw)) ? Number(raw) : null;
        vals[pid] = num;
        if (num !== null) present.push({ pid, val: num });
      }
      if (!present.length) return null;

      let trendCell = h("span", { class: "nilai-delta is-flat mono" }, "—");
      if (present.length >= 2) {
        const d = Number((present[present.length - 1].val - present[present.length - 2].val).toFixed(1));
        trendCell = h(
          "span",
          { class: `nilai-delta mono ${d > 0 ? "is-up" : d < 0 ? "is-down" : "is-flat"}` },
          d > 0 ? `▲ +${fmtScore(d)}` : d < 0 ? `▼ ${fmtScore(d)}` : "= 0"
        );
      }

      return h(
        "tr",
        null,
        h(
          "td",
          { class: "nilai-cmp-name" },
          rowDef.label,
          rowDef.group ? h("span", { class: "nilai-cmp-tag" }, `Kls ${rowDef.group}`) : null
        ),
        PERIOD_CHRONO.map((pid) => {
          const v = vals[pid];
          const cls = v === null ? "is-empty" : v >= 90 ? "is-ok" : v >= ENV.KKM ? "is-pass" : "is-err";
          return h(
            "td",
            { style: { textAlign: "right" }, class: `mono nilai-cmp-cell ${cls}` },
            v !== null && maskAllOnScreen ? "••" : fmtScore(v)
          );
        }),
        h("td", { style: { textAlign: "right" } }, trendCell)
      );
    };

    const commonTrs = COMMON_COMPARE_ROWS.map(buildCompareTr).filter(Boolean);
    const extraTrs = EXTRA_COMPARE_ROWS.map(buildCompareTr).filter(Boolean);

    const compareCard = h(
      "div",
      { class: "surface-card", style: { marginTop: "16px", padding: "0", overflow: "hidden" } },
      h(
        "div",
        { class: "nilai-section-head", style: { padding: "18px 20px 12px" } },
        h(
          "div",
          null,
          h("h2", null, ic("fa-solid fa-table-columns"), "Perbandingan Nilai per Mapel"),
          h("p", null, "Bandingkan nilaimu sendiri pada tiap mapel lintas periode (kolom Tren membandingkan dua periode terakhir yang terisi).")
        )
      ),
      h(
        "div",
        { class: "table-scroll" },
        h(
          "table",
          { class: "data-table" },
          h(
            "thead",
            null,
            h(
              "tr",
              null,
              h("th", null, "Mata Pelajaran"),
              PERIOD_CHRONO.map((pid) => h("th", { style: { textAlign: "right" } }, ENV.EXAMS[pid].code)),
              h("th", { style: { textAlign: "right" } }, "Tren")
            )
          ),
          h(
            "tbody",
            null,
            commonTrs,
            extraTrs.length
              ? h("tr", { class: "nilai-cmp-sep" }, h("td", { colSpan: "6" }, "Mapel Khusus Jenjang / Kejuruan"))
              : null,
            extraTrs
          )
        )
      )
    );

    mount(bodyHost, chartCard, compareCard);
  }

  // ==========================================================================
  // TAB 3: SIMULASI & TARGET RATA-RATA (WHAT-IF CALCULATOR LOKAL)
  // ==========================================================================
  function renderSimulasiTab(bodyHost) {
    const po = getPeriodObj(activePeriod);
    const meta = ENV.EXAMS[activePeriod];
    const hiddenSet = new Set(po.hidden_subjects || []);
    const visibleKeys = (po.subject_keys || []).filter(
      (k) => !hiddenSet.has(k) || Boolean(payload.show_hidden)
    );

    if (!simEdits[activePeriod]) simEdits[activePeriod] = {};
    const edits = simEdits[activePeriod];

    const getOrigVal = (k) => {
      const raw = po.scores ? po.scores[k] : null;
      return raw !== null && raw !== undefined && !Number.isNaN(Number(raw)) ? Number(raw) : null;
    };

    const getSimVal = (k) => {
      if (Object.prototype.hasOwnProperty.call(edits, k)) return edits[k];
      return getOrigVal(k);
    };

    const summaryHost = h("div");
    const targetDisplay = h("strong", { class: "mono nilai-target-big" }, simTarget.toFixed(1));
    const targetSlider = h("input", {
      type: "range",
      min: "65",
      max: "100",
      step: "0.5",
      value: String(simTarget),
      class: "nilai-range",
      "aria-label": "Slider Target Rata-Rata",
    });

    const presetBtns = [];
    const syncPresets = () => {
      presetBtns.forEach(({ val, btn }) => {
        btn.classList.toggle("active", Math.abs(simTarget - val) < 0.01);
      });
    };

    const updateSummary = () => {
      const filledVals = [];
      let emptyCount = 0;
      let passCount = 0;
      let modifiedCount = 0;

      visibleKeys.forEach((k) => {
        const orig = getOrigVal(k);
        const cur = getSimVal(k);
        if (cur !== orig) modifiedCount++;
        if (cur === null) {
          emptyCount++;
        } else {
          filledVals.push(cur);
          if (cur >= ENV.KKM) passCount++;
        }
      });

      const sum = filledVals.reduce((acc, v) => acc + v, 0);
      const simAvg = filledVals.length > 0 ? sum / filledVals.length : null;
      const origAvg = po.average !== null ? Number(po.average) : null;
      const deltaVsOrig =
        simAvg !== null && origAvg !== null ? Number((simAvg - origAvg).toFixed(2)) : null;

      let adviceNode;
      if (simAvg === null) {
        adviceNode = h(
          "div",
          { class: "nilai-sim-advice" },
          ic("fa-solid fa-wand-magic-sparkles"),
          h("span", null, "Geser slider mapel di bawah atau tekan tombol cepat untuk mencoba simulasi rata-ratamu.")
        );
      } else if (simAvg >= simTarget) {
        const lead = (simAvg - simTarget).toFixed(2);
        adviceNode = h(
          "div",
          { class: "nilai-sim-advice is-ok" },
          ic("fa-solid fa-circle-check"),
          h(
            "span",
            null,
            "Target rata-rata ",
            h("strong", { class: "mono" }, simTarget.toFixed(1)),
            " tercapai! Proyeksi unggul ",
            h("strong", { class: "mono" }, `+${lead}`),
            ` poin (${passCount}/${filledVals.length} mapel tuntas KKM).`
          )
        );
      } else {
        const totalNeedFilled = Math.max(1, Math.ceil(simTarget * filledVals.length - sum));
        const parts = [
          "Kurang ",
          h("strong", { class: "mono" }, `+${totalNeedFilled} poin total`),
          ` (rata-rata +${(simTarget - simAvg).toFixed(2)}) di ${filledVals.length} mapel terisi untuk mencapai target `,
          h("strong", { class: "mono" }, simTarget.toFixed(1)),
          ".",
        ];

        if (emptyCount > 0) {
          const totalSubjectsWithBlank = filledVals.length + emptyCount;
          const neededAvgBlank = (simTarget * totalSubjectsWithBlank - sum) / emptyCount;
          if (neededAvgBlank <= 100) {
            parts.push(
              h("br"),
              `Jika ${emptyCount} mapel kosong diisi, rata-rata minimalnya adalah `,
              h("strong", { class: "mono" }, `${Math.max(0, neededAvgBlank).toFixed(1)}`),
              "."
            );
          } else {
            parts.push(
              h("br"),
              `Walau ${emptyCount} mapel kosong mendapat 100, kamu tetap perlu menaikkan sebagian mapel lain.`
            );
          }
        }

        adviceNode = h(
          "div",
          { class: "nilai-sim-advice is-warn" },
          ic("fa-solid fa-bullseye"),
          h("span", null, ...parts)
        );
      }

      mount(
        summaryHost,
        h(
          "div",
          { class: "nilai-sim-stats" },
          h(
            "div",
            { class: "nilai-sim-stat" },
            h("small", null, `Asli (${meta.code})`),
            h("div", { class: "mono nilai-sim-big" }, fmtAvg(origAvg))
          ),
          h("div", { class: "nilai-sim-arrow" }, ic("fa-solid fa-arrow-right")),
          h(
            "div",
            { class: "nilai-sim-stat is-proj" },
            h("small", null, modifiedCount > 0 ? `Proyeksi (${modifiedCount} diubah)` : "Proyeksi Saat Ini"),
            h(
              "div",
              { class: "mono nilai-sim-big" },
              fmtAvg(simAvg),
              deltaVsOrig !== null && deltaVsOrig !== 0
                ? h(
                    "span",
                    { class: `nilai-sim-delta ${deltaVsOrig > 0 ? "is-up" : "is-down"}` },
                    `${deltaVsOrig > 0 ? "+" : ""}${deltaVsOrig.toFixed(2)}`
                  )
                : null
            )
          ),
          h(
            "div",
            { class: "nilai-sim-stat" },
            h("small", null, "Targetmu"),
            h("div", { class: "mono nilai-sim-big is-target" }, simTarget.toFixed(1))
          )
        ),
        adviceNode
      );
    };

    targetSlider.addEventListener("input", (e) => {
      simTarget = Number(e.target.value);
      targetDisplay.textContent = simTarget.toFixed(1);
      saveTarget(simTarget);
      syncPresets();
      updateSummary();
    });

    const targetCard = h(
      "div",
      { class: "surface-card nilai-sim-head-card" },
      h(
        "div",
        { class: "nilai-section-head" },
        h(
          "div",
          null,
          h("h2", null, ic("fa-solid fa-bullseye"), `Simulasi & Target Rata-Rata (${meta.code})`),
          h("p", null, "Coba ubah nilai sementara untuk melihat dampaknya terhadap rata-ratamu. Tidak mengubah data asli.")
        ),
        targetDisplay
      ),
      targetSlider,
      h(
        "div",
        { class: "nilai-preset-row" },
        [75, 80, 85, 90, 95].map((val) => {
          const btn = h(
            "button",
            {
              type: "button",
              class: `pill-btn${Math.abs(simTarget - val) < 0.01 ? " active" : ""}`,
              onClick: () => {
                simTarget = val;
                targetSlider.value = String(val);
                targetDisplay.textContent = simTarget.toFixed(1);
                saveTarget(simTarget);
                syncPresets();
                updateSummary();
              },
            },
            val === 75 ? "75 (KKM)" : String(val)
          );
          presetBtns.push({ val, btn });
          return btn;
        })
      ),
      summaryHost,
      h(
        "div",
        { class: "nilai-sim-actions" },
        h(
          "button",
          {
            type: "button",
            class: "btn btn-sm btn-outline",
            onClick: () => {
              let changed = 0;
              visibleKeys.forEach((k) => {
                const cur = getSimVal(k);
                if (cur !== null && cur < ENV.KKM) {
                  edits[k] = ENV.KKM;
                  changed++;
                }
              });
              if (!changed) notify("Tidak ada mapel di bawah KKM pada simulasi ini.");
              else renderSimulasiTab(bodyHost);
            },
          },
          ic("fa-solid fa-arrow-up-right-dots"),
          `Naikkan Remedial → ${ENV.KKM}`
        ),
        h(
          "button",
          {
            type: "button",
            class: "btn btn-sm btn-outline",
            onClick: () => {
              let changed = 0;
              const fillVal = Math.min(100, Math.round(simTarget));
              visibleKeys.forEach((k) => {
                if (getSimVal(k) === null) {
                  edits[k] = fillVal;
                  changed++;
                }
              });
              if (!changed) notify("Semua mapel pada periode ini sudah terisi.");
              else renderSimulasiTab(bodyHost);
            },
          },
          ic("fa-solid fa-fill-drip"),
          "Isi Mapel Kosong → Target"
        ),
        h(
          "button",
          {
            type: "button",
            class: "btn btn-sm btn-subtle",
            onClick: () => {
              simEdits[activePeriod] = {};
              renderSimulasiTab(bodyHost);
            },
          },
          ic("fa-solid fa-rotate-left"),
          "Reset ke Nilai Asli"
        )
      )
    );

    const simListEl = h(
      "div",
      { class: "nilai-sim-list" },
      visibleKeys.map((k) => {
        const orig = getOrigVal(k);
        const cur = getSimVal(k);
        const diffEl = h("span", { class: "nilai-sim-row-diff mono" });

        const paintDiff = (v) => {
          if (v === orig) {
            diffEl.textContent = orig === null ? "Kosong" : "Asli";
            diffEl.className = "nilai-sim-row-diff mono is-flat";
          } else if (orig === null && v !== null) {
            diffEl.textContent = "Baru";
            diffEl.className = "nilai-sim-row-diff mono is-up";
          } else if (v === null) {
            diffEl.textContent = "Dikosongkan";
            diffEl.className = "nilai-sim-row-diff mono is-flat";
          } else {
            const d = Number((v - orig).toFixed(1));
            diffEl.textContent = d > 0 ? `+${fmtScore(d)}` : fmtScore(d);
            diffEl.className = `nilai-sim-row-diff mono ${d > 0 ? "is-up" : "is-down"}`;
          }
        };

        const rangeEl = h("input", {
          type: "range",
          min: "0",
          max: "100",
          step: "1",
          value: String(cur !== null ? cur : Math.round(simTarget)),
          class: "nilai-range nilai-row-range",
          "aria-label": `Simulasi nilai ${subjectLabel(activePeriod, k)}`,
        });

        const numEl = h("input", {
          type: "number",
          min: "0",
          max: "100",
          step: "1",
          placeholder: "—",
          value: cur !== null ? String(cur) : "",
          class: "input mono nilai-row-num",
          "aria-label": `Input angka simulasi ${subjectLabel(activePeriod, k)}`,
        });

        const applyVal = (nextVal) => {
          if (nextVal === orig) delete edits[k];
          else edits[k] = nextVal;
          paintDiff(nextVal);
          updateSummary();
        };

        rangeEl.addEventListener("input", (e) => {
          const n = Math.max(0, Math.min(100, Number(e.target.value)));
          numEl.value = String(n);
          applyVal(n);
        });

        numEl.addEventListener("input", (e) => {
          const rawStr = String(e.target.value).trim();
          if (rawStr === "") {
            applyVal(null);
            return;
          }
          const n = Math.max(0, Math.min(100, Number(rawStr)));
          if (Number.isNaN(n)) return;
          rangeEl.value = String(n);
          applyVal(n);
        });

        paintDiff(cur);

        return h(
          "div",
          { class: "nilai-sim-row" },
          h(
            "div",
            { class: "nilai-sim-row-top" },
            h(
              "div",
              { class: "nilai-sim-row-title" },
              h("strong", null, subjectLabel(activePeriod, k)),
              h("small", { class: "mono" }, orig !== null ? `Asli: ${fmtScore(orig)}` : "Asli: —")
            ),
            diffEl
          ),
          h("div", { class: "nilai-sim-row-ctrl" }, rangeEl, numEl)
        );
      })
    );

    updateSummary();
    mount(bodyHost, buildPeriodSwitcher(), targetCard, simListEl);
  }

  // ==========================================================================
  // MODAL SUPER ADMIN: PREVIEW NILAI SISWA TERTENTU
  // ==========================================================================
  function openAdminPreviewModal() {
    if (!payload || !payload.is_admin) return;
    const classes = payload.classes || [];
    if (!classes.length) {
      notify("Daftar kelas tidak tersedia.", true);
      return;
    }

    let selClassId =
      adminPreviewClassId ||
      (payload.student && payload.student.class_id) ||
      classes[0].id;
    let searchText = "";
    let studentsList = [];

    const clsSelect = h(
      "select",
      { class: "select", style: { width: "100%" } },
      classes.map((c) =>
        h("option", { value: String(c.id), selected: String(c.id) === String(selClassId) }, c.name)
      )
    );
    const searchInput = h("input", {
      type: "search",
      class: "input",
      placeholder: "Cari nama siswa...",
    });
    const listHost = h("div", { class: "nilai-adm-stu-list" }, renderSkeletons(2));

    const paintStudents = () => {
      const q = searchText.trim().toLowerCase();
      const filtered = studentsList.filter(
        (s) =>
          !q ||
          (s.display_name || "").toLowerCase().includes(q) ||
          (s.full_name || "").toLowerCase().includes(q)
      );
      if (!filtered.length) {
        mount(listHost, h("div", { class: "empty-box" }, "Siswa tidak ditemukan di kelas ini."));
        return;
      }
      mount(
        listHost,
        filtered.map((s) =>
          h(
            "button",
            {
              type: "button",
              class: `nilai-adm-stu-btn${String(adminPreviewUserId) === String(s.user_id) ? " is-active" : ""}`,
              onClick: () => {
                adminPreviewUserId = String(s.user_id);
                adminPreviewClassId = Number(selClassId);
                adminViewOptInPreview = false;
                syncUrl();
                closeModal();
                loadScores(true);
              },
            },
            h(
              "span",
              null,
              h("strong", null, s.display_name),
              s.full_name && s.full_name !== s.display_name
                ? h("small", { style: { display: "block", color: "var(--ink-500)" } }, s.full_name)
                : null
            ),
            h("span", { class: `badge ${s.has_scores ? "badge-ok" : "badge-navy"}` }, s.has_scores ? "Ada Nilai" : "Kosong")
          )
        )
      );
    };

    const fetchClassStudents = async (cid) => {
      mount(listHost, renderSkeletons(2));
      try {
        const res = await listAdminScoreStudents(cid);
        studentsList = res.students || [];
        paintStudents();
      } catch (err) {
        mount(listHost, h("div", { class: "empty-box" }, String(err.message || err)));
      }
    };

    clsSelect.addEventListener("change", (e) => {
      selClassId = Number(e.target.value);
      fetchClassStudents(selClassId);
    });
    searchInput.addEventListener("input", (e) => {
      searchText = e.target.value;
      paintStudents();
    });

    openModal({
      title: "Preview Nilai Pribadi Siswa (Super Admin)",
      content: h(
        "div",
        { style: { display: "grid", gap: "10px" } },
        h(
          "p",
          { style: { fontSize: "0.82rem", color: "var(--ink-500)" } },
          "Pilih kelas lalu klik nama siswa untuk memeriksa tampilan nilai pribadinya."
        ),
        clsSelect,
        searchInput,
        listHost
      ),
      actions: [
        ...(adminPreviewUserId
          ? [
              {
                label: "Kembali ke Nilai Saya",
                variant: "btn-gold",
                onClick: () => {
                  adminPreviewUserId = null;
                  adminPreviewClassId = null;
                  syncUrl();
                  closeModal();
                  loadScores(true);
                },
              },
            ]
          : []),
        { label: "Tutup", variant: "btn-outline" },
      ],
    });

    fetchClassStudents(selClassId);
  }

  // ==========================================================================
  // MODAL SUPER ADMIN: ATUR MAPEL DISEMBUNYIKAN (nilai_config)
  // ==========================================================================
  function openAdminHiddenModal() {
    if (!payload || !payload.is_admin) return;
    const classes = payload.classes || [];
    if (!classes.length) {
      notify("Daftar kelas tidak tersedia.", true);
      return;
    }

    let selClassId =
      adminPreviewClassId ||
      (payload.student && payload.student.class_id) ||
      classes[0].id;
    let selTest = activePeriod || PERIOD_NEWEST_FIRST[0] || "asas";
    let hiddenByTest = {};
    let checkboxes = [];

    const clsSelect = h(
      "select",
      { class: "select" },
      classes.map((c) =>
        h("option", { value: String(c.id), selected: String(c.id) === String(selClassId) }, c.name)
      )
    );
    const testSelect = h(
      "select",
      { class: "select" },
      PERIOD_NEWEST_FIRST.map((pid) =>
        h("option", { value: pid, selected: pid === selTest }, `${ENV.EXAMS[pid].code} — ${ENV.EXAMS[pid].term}`)
      )
    );
    const pillsHost = h("div", { class: "check-pills" }, renderSkeletons(1));

    const paintCheckboxes = () => {
      const dict = subjectDictFor(selTest);
      const keys = Object.keys(dict);
      const curHidden = new Set(hiddenByTest[selTest] || []);
      checkboxes = keys.map((k) => {
        const inp = h("input", { type: "checkbox", value: k, checked: curHidden.has(k) });
        return { key: k, inp, node: h("label", { class: "check-pill" }, inp, dict[k]) };
      });
      mount(pillsHost, checkboxes.map((c) => c.node));
    };

    const loadHiddenConfig = async (cid) => {
      mount(pillsHost, renderSkeletons(1));
      try {
        const res = await listAdminScoreStudents(cid);
        hiddenByTest = res.hidden_by_test || {};
        paintCheckboxes();
      } catch (err) {
        mount(pillsHost, h("div", { class: "empty-box" }, String(err.message || err)));
      }
    };

    clsSelect.addEventListener("change", (e) => {
      selClassId = Number(e.target.value);
      loadHiddenConfig(selClassId);
    });
    testSelect.addEventListener("change", (e) => {
      selTest = e.target.value;
      paintCheckboxes();
    });

    openModal({
      title: "Atur Mapel Disembunyikan",
      content: h(
        "div",
        { style: { display: "grid", gap: "12px" } },
        h(
          "p",
          { style: { fontSize: "0.82rem", color: "var(--ink-500)" } },
          "Centang mata pelajaran yang sementara ingin disembunyikan dari tampilan nilai siswa (misalnya saat nilai belum final)."
        ),
        h("div", { class: "form-grid-2" }, clsSelect, testSelect),
        pillsHost
      ),
      actions: [
        { label: "Batal", variant: "btn-outline" },
        {
          label: "Simpan Pengaturan",
          variant: "btn-gold",
          icon: "fa-solid fa-floppy-disk",
          onClick: async () => {
            const hiddenList = checkboxes.filter((c) => c.inp.checked).map((c) => c.key);
            try {
              await runAdminMutation("save_nilai_hidden", {
                test_id: selTest,
                class_id: Number(selClassId),
                hidden_subjects: hiddenList,
              });
              hiddenByTest[selTest] = hiddenList;
              notify(`Pengaturan mapel ${ENV.EXAMS[selTest].code} tersimpan.`);
              closeModal();
              loadScores(true);
            } catch (err) {
              notify(err.message || "Gagal menyimpan pengaturan.", true);
            }
          },
        },
      ],
    });

    loadHiddenConfig(selClassId);
  }

  // ---------- RENDER UTAMA ----------
  function renderPage() {
    updateShellForPayload();

    if (!payload) return;

    // Belum ditandai Selesai oleh admin (atau Super Admin sedang cek tampilan tombol Mauu)
    if ((!payload.approved && !payload.is_admin) || (payload.is_admin && adminViewOptInPreview)) {
      renderOptInView();
      return;
    }

    // Super Admin belum memilih akun siswa & tidak sedang preview siswa lain
    if (!payload.connected && payload.is_admin) {
      renderOptInView();
      return;
    }

    const meta = ENV.EXAMS[activePeriod] || { code: "Nilai" };
    document.title = `Nilai Pribadi ${meta.code} • e-learniz`;

    const bodyHost = h("div", { class: "nilai-body" });
    mount(
      wrapEl,
      h("div", { class: "nilai-wrap" }, buildAdminBar(), buildHeroCard(), buildTabsBar(), bodyHost)
    );

    if (activeTab === "tren") renderTrenTab(bodyHost);
    else if (activeTab === "simulasi") renderSimulasiTab(bodyHost);
    else renderRaporTab(bodyHost);
  }

  await loadScores(false);
  return () => {};
}
