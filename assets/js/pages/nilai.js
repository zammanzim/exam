// ==========================================================================
// VIEW: NILAI — Halaman Opt-In Request Nilai Pribadi ("Mauu!")
// Mencatat siswa yang ingin dibuatkan halaman nilai pribadi ke Supabase DB
// ==========================================================================

import { closeModal, notify, openModal } from "../components/dialog.js?cb=80";
import { promptIdentityOnce, renderAppShell } from "../components/navbar.js?cb=80";
import { checkMyNilaiRequest, getActiveClasses, submitNilaiRequest } from "../core/api.js?cb=80";
import { h, ic, mount, renderSkeletons } from "../core/dom.js?cb=80";
import { ENV, pageUrl } from "../core/env.js?cb=80";
import { navigate } from "../core/router.js?cb=80";
import { StudentSession } from "../core/storage.js?cb=80";
import { getDeviceKey, initPageTelemetry } from "../core/telemetry.js?cb=80";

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

export async function mountNilaiView({ root, signal }) {
  const prof = StudentSession.get();
  const isSuper = StudentSession.isSuperAdmin();
  const slug = (prof && prof.slug) || ENV.DEFAULT_CLASS;

  renderAppShell({
    activePage: "nilai",
    classSlug: slug,
    className: (prof && prof.className) || "",
  });

  document.title = "Nilai Pribadi • e-learniz";
  initPageTelemetry("nilai", slug);
  promptIdentityOnce();

  const wrapEl = h("div", { class: "fade-up nilai-optin-wrap" });
  mount(root, wrapEl);
  mount(wrapEl, renderSkeletons(1));

  let reqState = { requested: false, request: null };
  let busy = false;

  const deviceKey = getDeviceKey();
  const userId = (prof && prof.userId) || "";

  async function submitDirect({ name, classSlug, className, uid }) {
    if (busy) return;
    busy = true;
    renderCard();
    try {
      const res = await submitNilaiRequest({
        deviceKey,
        userId: uid || "",
        name,
        classSlug: classSlug || "",
        className: className || "",
      });
      if (signal.aborted) return;
      reqState = { requested: true, request: res && res.request ? res.request : { name, class_name: className, status: "pending" } };
      notify(
        res && res.already_requested
          ? "Permintaanmu sudah tercatat sebelumnya ✨"
          : "Siap! Permintaan halaman nilai pribadimu sudah tercatat ✨"
      );
    } catch (err) {
      if (!signal.aborted) {
        notify((err && err.message) || "Gagal mengirim permintaan. Coba lagi.", true);
      }
    } finally {
      busy = false;
      if (!signal.aborted) renderCard();
    }
  }

  async function openGuestNameModal() {
    let classes = [];
    try {
      classes = await getActiveClasses();
    } catch {
      classes = [];
    }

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
        h("option", { value: c.slug, selected: prof && prof.slug === c.slug }, c.name)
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
      await submitDirect({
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
    if (busy) return;
    const curProf = StudentSession.get();
    if (curProf && curProf.name) {
      submitDirect({
        name: curProf.name,
        classSlug: curProf.slug || "",
        className: curProf.className || "",
        uid: curProf.userId || "",
      });
    } else {
      openGuestNameModal();
    }
  }

  function renderCard() {
    const curProf = StudentSession.get();
    const hasReq = Boolean(reqState && reqState.requested && reqState.request);
    const req = (reqState && reqState.request) || null;
    const isDone = Boolean(req && req.status === "done");

    const actionBlock = hasReq
      ? h(
          "div",
          { class: `nilai-optin-done${isDone ? " is-ready" : ""}` },
          h(
            "div",
            { class: "nilai-optin-done-head" },
            ic(isDone ? "fa-solid fa-circle-check" : "fa-solid fa-check-double"),
            h("strong", null, isDone ? "Permintaanmu sudah ditandai selesai!" : "Sip! Permintaanmu sudah masuk!")
          ),
          h(
            "p",
            null,
            "Tercatat atas nama ",
            h("strong", null, req.name || (curProf && curProf.name) || "Kamu"),
            req.class_name ? ` (${req.class_name})` : "",
            ". ",
            isDone
              ? "Halaman nilai pribadimu sudah diproses oleh admin."
              : "Tunggu ya, nanti bakal dibuatin halaman nilai pribadimu!"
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
              disabled: busy,
              onClick: handleMauClick,
            },
            ic(busy ? "fa-solid fa-spinner fa-spin" : "fa-solid fa-hand-sparkles"),
            busy ? "Mengirim..." : "Mauu!"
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
        actionBlock,
        isSuper
          ? h(
              "div",
              { class: "nilai-optin-admin-link" },
              h(
                "a",
                { class: "btn btn-sm btn-outline", href: pageUrl("admin", { tab: "nilai_req" }) },
                ic("fa-solid fa-crown"),
                "Lihat Daftar yang Pencet Mauu di Admin →"
              )
            )
          : null
      )
    );
  }

  try {
    const chk = await checkMyNilaiRequest({ deviceKey, userId });
    if (signal.aborted) return () => {};
    reqState = chk || { requested: false, request: null };
  } catch {
    if (signal.aborted) return () => {};
    reqState = { requested: false, request: null };
  }

  renderCard();
  return () => {};
}
