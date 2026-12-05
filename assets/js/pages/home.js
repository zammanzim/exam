// ==========================================================================
// VIEW: HOME — Kartu Peserta Aktif & Wizard Pilih Kelas/Akun (SPA)
// ==========================================================================

import { closeModal, notify, openModal } from "../components/dialog.js?cb=80";
import { renderAppShell, requireLoginForQuiz } from "../components/navbar.js?cb=80";
import {
  findClass,
  getActiveClasses,
  getClassDirectory,
  loginSuperAdminAccount,
  logoutAdminSession,
  recordGuest,
} from "../core/api.js?cb=80";
import { extractMajorCode, h, ic, mount, renderSkeletons } from "../core/dom.js?cb=80";
import { pageUrl } from "../core/env.js?cb=80";
import { navigateUrl } from "../core/router.js?cb=80";
import { StudentSession } from "../core/storage.js?cb=80";
import { initPageTelemetry } from "../core/telemetry.js?cb=80";

function isProtectedAccount(u) {
  if (!u) return false;
  if (u.role === "super_admin" || u.requires_password === true) return true;
  if (String(u.id || "") === "1") return true;
  const first = String(u.nickname || u.full_name || "")
    .trim()
    .toLowerCase()
    .split(/\s+/)[0];
  return first === "nizam";
}

export async function mountHomeView({ root, query, signal }) {
  const wantAccountStep = query.get("akun") === "1";

  const safeRedirectTarget = () => {
    const raw = query.get("next") || "";
    if (!raw || /^(https?:)?\/\//i.test(raw) || raw.includes("\\")) return "";
    return raw;
  };

  renderAppShell({ activePage: "home" });

  let allClasses = [];

  const enterPortal = (cls, studentName = "") => {
    recordGuest(cls.id, studentName);
    const nextUrl = safeRedirectTarget();
    navigateUrl(nextUrl || pageUrl("kisi", { id: cls.slug }));
  };

  // ---------- 1. KARTU PESERTA AKTIF (Jika sudah punya sesi) ----------
  const renderActivePass = (cls, prof) => {
    renderAppShell({ activePage: "home", classSlug: cls.slug, className: cls.name });
    const initial = prof.name ? String(prof.name).trim().charAt(0).toUpperCase() : "👤";
    const isSuper = StudentSession.isSuperAdmin();
    const rem = StudentSession.switchRemaining();

    mount(
      root,
      h(
        "div",
        { class: "fade-up" },
        h(
          "section",
          { class: "page-intro", style: { maxWidth: "680px", margin: "0 auto 20px" } },
          h(
            "div",
            null,
            h(
              "span",
              { class: "eyebrow" },
              ic(isSuper ? "fa-solid fa-crown" : "fa-solid fa-wand-magic-sparkles"),
              isSuper ? "Mode Super Admin Aktif" : "Portal Ujian Mandiri"
            ),
            h("h1", { class: "page-title" }, "Selamat datang kembali di ", h("mark", null, "e-learniz")),
            h("p", { class: "page-desc" }, "Kartu pesertamu sudah aktif. Pilih menu tujuan di bawah atau ganti kelas/akun bila diperlukan.")
          )
        ),
        h(
          "div",
          { class: "pass-card" },
          h(
            "div",
            { class: "pass-top" },
            h("div", { class: "pass-ava" }, initial),
            h(
              "div",
              { class: "pass-meta" },
              h("h2", null, prof.name || "Peserta Tamu"),
              h(
                "p",
                null,
                isSuper
                  ? `${cls.name} • Super Admin (Akses Otomatis Studio Admin)`
                  : `${cls.name} • ${prof.claimed ? "Akun Siswa Terhubung" : "Mode Tanpa Akun"}`
              )
            )
          ),
          h(
            "div",
            { class: "pass-body" },
            h(
              "div",
              { class: "pass-grid" },
              h(
                "a",
                { class: "pass-tile", href: pageUrl("kisi", { id: cls.slug }) },
                ic("fa-solid fa-book-open-reader"),
                h("div", null, h("div", null, "Kisi-Kisi"), h("small", { style: { color: "var(--ink-500)", fontWeight: "500" } }, "Jadwal & materi"))
              ),
              h(
                "a",
                {
                  class: "pass-tile",
                  href: pageUrl("quiz", { id: cls.slug }),
                  onClick: (e) => {
                    const targetQuizUrl = pageUrl("quiz", { id: cls.slug });
                    if (!StudentSession.isLoggedIn()) {
                      e.preventDefault();
                      e.stopPropagation();
                      openModal({
                        title: "Masuk Terlebih Dahulu",
                        content: "Kamu harus masuk dulu untuk mengerjakan latihan soal.",
                        actions: [
                          { label: "Batal", variant: "btn-outline" },
                          {
                            label: "Pilih Nama Siswa →",
                            variant: "btn-gold",
                            icon: "fa-solid fa-user-plus",
                            onClick: () => {
                              closeModal();
                              renderRosterStep(cls);
                            },
                          },
                        ],
                      });
                    }
                  },
                },
                ic("fa-solid fa-pen-ruler"),
                h("div", null, h("div", null, "Latihan Soal"), h("small", { style: { color: "var(--ink-500)", fontWeight: "500" } }, "Simulasi & skor"))
              ),
              h(
                "a",
                { class: "pass-tile", href: pageUrl("nilai") },
                ic("fa-solid fa-chart-line"),
                h("div", null, h("div", null, "Nilai Saya"), h("small", { style: { color: "var(--ink-500)", fontWeight: "500" } }, "Request nilai pribadi"))
              ),
              isSuper
                ? h(
                    "a",
                    { class: "pass-tile", href: pageUrl("admin") },
                    ic("fa-solid fa-sliders"),
                    h("div", null, h("div", null, "Studio Admin"), h("small", { style: { color: "var(--ink-500)", fontWeight: "500" } }, "Kelola ujian & live"))
                  )
                : null
            ),
            h(
              "div",
              { class: "pass-foot" },
              isSuper
                ? h("span", null, ic("fa-solid fa-shield-halved"), " Sesi Super Admin aktif penuh")
                : h(
                    "span",
                    null,
                    ic("fa-solid fa-rotate"),
                    " Sisa kuota ganti akun hari ini: ",
                    h("strong", { class: "mono" }, `${rem}x`)
                  ),
              h(
                "div",
                { style: { display: "flex", gap: "8px" } },
                !prof.claimed
                  ? h(
                      "button",
                      {
                        type: "button",
                        class: "btn btn-sm btn-outline",
                        onClick: () => renderRosterStep(cls),
                      },
                      ic("fa-solid fa-user-plus"),
                      "Pilih Nama Siswa"
                    )
                  : null,
                h(
                  "button",
                  {
                    type: "button",
                    class: "btn btn-sm btn-subtle",
                    onClick: () => {
                      if (!isSuper && StudentSession.switchRemaining() <= 0) {
                        notify("Kuota ganti akun hari ini (2x) sudah habis. Coba lagi besok ya!", true);
                        return;
                      }
                      if (isSuper) logoutAdminSession();
                      StudentSession.consumeSwitch();
                      StudentSession.clear();
                      renderClassStep();
                    },
                  },
                  "Ganti Akun / Kelas"
                )
              )
            )
          )
        )
      )
    );
  };

  // ---------- 2. WIZARD STEP 1: PILIH KELAS ----------
  const renderClassStep = async () => {
    renderAppShell({ activePage: "home", classSlug: "", className: "" });
    let activeMajor = "ALL";
    const cardsHost = h("div", null, renderSkeletons(3));
    const filterHost = h("div", { class: "pill-bar", style: { marginBottom: "16px" } });

    mount(
      root,
      h(
        "div",
        { class: "fade-up" },
        h(
          "section",
          { class: "page-intro" },
          h(
            "div",
            null,
            h("span", { class: "eyebrow" }, ic("fa-solid fa-compass"), "Langkah Awal"),
            h("h1", { class: "page-title" }, "Portal Ujian & Belajar ", h("mark", null, "e-learniz")),
            h("p", { class: "page-desc" }, "Pilih kelasmu terlebih dahulu, lalu hubungkan namamu agar jadwal, kisi-kisi, soal latihan, dan nilai pribadimu langsung menyesuaikan.")
          )
        ),
        h(
          "div",
          { class: "step-bar" },
          h("div", { class: "step-dot active" }, h("span", null, "01"), "Pilih Kelas"),
          ic("fa-solid fa-chevron-right"),
          h("div", { class: "step-dot" }, h("span", null, "02"), "Pilih Nama Siswa")
        ),
        filterHost,
        cardsHost
      )
    );

    try {
      if (!allClasses.length) {
        allClasses = await getActiveClasses();
      }
      if (signal.aborted) return;
      if (!allClasses.length) {
        mount(cardsHost, h("div", { class: "empty-box" }, "Belum ada kelas aktif di database."));
        return;
      }

      const majors = ["ALL", ...new Set(allClasses.map((c) => extractMajorCode(c.name)))];

      const paintGrid = () => {
        mount(
          filterHost,
          majors.map((mj) =>
            h(
              "button",
              {
                type: "button",
                class: `pill-tab${activeMajor === mj ? " active" : ""}`,
                onClick: () => {
                  activeMajor = mj;
                  paintGrid();
                },
              },
              mj === "ALL" ? `Semua Jurusan (${allClasses.length})` : `Jurusan ${mj}`
            )
          )
        );

        const visible =
          activeMajor === "ALL"
            ? allClasses
            : allClasses.filter((c) => extractMajorCode(c.name) === activeMajor);

        mount(
          cardsHost,
          h(
            "div",
            { class: "class-cards-grid" },
            visible.map((cls) => {
              const mj = extractMajorCode(cls.name);
              return h(
                "button",
                {
                  type: "button",
                  class: "cls-card",
                  onClick: () => {
                    StudentSession.save({ slug: cls.slug, name: "" });
                    renderRosterStep(cls);
                  },
                },
                h("div", { class: "cls-major" }, mj),
                h(
                  "div",
                  { class: "cls-info" },
                  h("strong", null, cls.name),
                  h("small", null, "Klik untuk memilih kelas ini")
                ),
                ic("fa-solid fa-arrow-right")
              );
            })
          )
        );
      };

      paintGrid();
    } catch (err) {
      mount(
        cardsHost,
        h("div", { class: "empty-box" }, "Gagal terhubung ke server.", h("br"), String(err.message || err))
      );
    }
  };

  // ---------- 3. WIZARD STEP 2: PILIH NAMA SISWA ----------
  const renderRosterStep = async (cls) => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    renderAppShell({ activePage: "home", classSlug: cls.slug, className: cls.name });

    const searchIn = h("input", {
      type: "search",
      class: "input",
      placeholder: `Cari nama siswa di ${cls.name}…`,
      autocomplete: "off",
    });
    const searchWrap = h("div", { class: "search-box" }, ic("fa-solid fa-magnifying-glass"), searchIn);
    const listArea = h("div", { style: { marginTop: "14px" } }, renderSkeletons(2));

    mount(
      root,
      h(
        "div",
        { class: "fade-up" },
        h(
          "div",
          { style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", marginBottom: "16px", flexWrap: "wrap" } },
          h(
            "div",
            { class: "step-bar", style: { marginBottom: "0" } },
            h("div", { class: "step-dot" }, h("span", null, "01"), cls.name),
            ic("fa-solid fa-chevron-right"),
            h("div", { class: "step-dot active" }, h("span", null, "02"), "Pilih Nama Siswa")
          ),
          h(
            "button",
            {
              type: "button",
              class: "btn btn-sm btn-outline",
              onClick: () => renderClassStep(),
            },
            ic("fa-solid fa-arrow-left"),
            "Ubah Kelas"
          )
        ),
        h(
          "div",
          { class: "surface-card" },
          h("h2", { style: { fontSize: "1.15rem", fontWeight: "800", marginBottom: "4px" } }, `Daftar Siswa ${cls.name}`),
          h(
            "p",
            { style: { fontSize: "0.86rem", color: "var(--ink-500)", marginBottom: "14px" } },
            "Pilih namamu yang sesuai agar nilai pribadi dan progres latihan soalmu tersimpan dengan benar."
          ),
          searchWrap,
          listArea,
          !wantAccountStep
            ? h(
                "div",
                { style: { display: "flex", justifyContent: "flex-end", marginTop: "16px", paddingTop: "12px", borderTop: "1px solid var(--border-soft)" } },
                h(
                  "button",
                  {
                    type: "button",
                    class: "btn btn-sm btn-subtle",
                    onClick: () => enterPortal(cls, ""),
                  },
                  "Lewati, Masuk sebagai Tamu →"
                )
              )
            : null
        )
      )
    );

    try {
      const dir = await getClassDirectory(cls.id);
      if (signal.aborted) return;
      const roster = (dir && dir.accounts) || [];

      if (!dir.has_directory || !roster.length) {
        searchWrap.hidden = true;
        const guestNameIn = h("input", {
          type: "text",
          class: "input",
          placeholder: "Contoh: Raka Pratama",
          maxlength: "40",
        });

        mount(
          listArea,
          h(
            "div",
            { class: "notice-banner" },
            ic("fa-solid fa-circle-info"),
            h(
              "div",
              null,
              "Daftar akun siswa untuk kelas ",
              h("strong", null, cls.name),
              " belum ditambahkan. Isi namamu di bawah agar bisa membuka Latihan Soal, Jadwal, dan Kisi-Kisi!"
            )
          ),
          h("div", { class: "field" }, h("label", { class: "field-label" }, "Nama Lengkap / Panggilan"), guestNameIn),
          h(
            "button",
            {
              type: "button",
              class: "btn btn-gold",
              onClick: () => {
                const nm = guestNameIn.value.trim();
                if (!nm) {
                  notify("Masukkan namamu terlebih dahulu sebelum melanjutkan.", true);
                  guestNameIn.focus();
                  return;
                }
                StudentSession.save({ slug: cls.slug, name: nm, userId: null });
                StudentSession.markConfirmed();
                enterPortal(cls, nm);
              },
            },
            "Masuk & Lanjutkan ",
            ic("fa-solid fa-arrow-right")
          )
        );
        return;
      }

      const paintRoster = () => {
        const kw = searchIn.value.trim().toLowerCase();
        const filtered = roster.filter(
          (u) =>
            !kw ||
            (u.nickname || "").toLowerCase().includes(kw) ||
            (u.full_name || "").toLowerCase().includes(kw)
        );
        if (!filtered.length) {
          mount(listArea, h("div", { class: "empty-box" }, `Nama "${searchIn.value}" tidak ditemukan.`));
          return;
        }
        mount(
          listArea,
          h(
            "div",
            { class: "roster-grid" },
            filtered.map((u) => {
              const nick = u.nickname || u.full_name || `Siswa ${u.id}`;
              const init = String(nick).trim().charAt(0).toUpperCase() || "?";
              const locked = isProtectedAccount(u);
              return h(
                "button",
                {
                  type: "button",
                  class: "roster-btn",
                  onClick: () => confirmClaim(cls, u),
                },
                h("span", { class: "roster-ava" }, init),
                h(
                  "span",
                  { class: "roster-name" },
                  h(
                    "b",
                    { style: { display: "flex", alignItems: "center", gap: "6px" } },
                    nick,
                    locked ? h("span", { class: "badge badge-gold", style: { fontSize: "0.64rem", padding: "1px 6px" } }, ic("fa-solid fa-lock"), "PW") : null
                  ),
                  u.full_name && u.full_name !== nick ? h("small", null, u.full_name) : null
                ),
                ic(locked ? "fa-solid fa-key" : "fa-solid fa-chevron-right")
              );
            })
          )
        );
      };

      searchIn.addEventListener("input", paintRoster);
      paintRoster();
    } catch (err) {
      mount(
        listArea,
        h("div", { class: "empty-box" }, "Gagal mengambil daftar akun.", h("br"), String(err.message || err))
      );
    }
  };

  const confirmClaim = (cls, student) => {
    const label = student.nickname || student.full_name;

    // Akun Nizam / super_admin WAJIB masukkan password terlebih dahulu!
    if (isProtectedAccount(student)) {
      const pwInput = h("input", {
        type: "password",
        class: "input",
        placeholder: `Masukkan password akun ${label}…`,
        autocomplete: "current-password",
      });
      const errBox = h(
        "p",
        {
          hidden: true,
          style: { color: "var(--err-700)", fontSize: "0.82rem", fontWeight: "700", marginTop: "8px" },
        },
        "Password salah."
      );

      let busy = false;
      const submitProtectedClaim = async () => {
        if (busy) return;
        const pw = pwInput.value.trim();
        if (!pw) {
          errBox.textContent = "Masukkan password terlebih dahulu.";
          errBox.hidden = false;
          pwInput.focus();
          return;
        }
        busy = true;
        errBox.hidden = true;
        try {
          const res = await loginSuperAdminAccount(student.id, pw);
          if (!res || !res.ok) {
            errBox.textContent = (res && res.error) || "Password tidak sesuai.";
            errBox.hidden = false;
            busy = false;
            pwInput.select();
            return;
          }
          StudentSession.save({
            slug: cls.slug,
            name: label,
            userId: student.id,
            role: "super_admin",
          });
          StudentSession.markConfirmed();
          closeModal();
          notify(`Selamat datang, ${label}! Akses Super Admin otomatis aktif.`);
          enterPortal(cls, label);
        } catch (err) {
          errBox.textContent = err.message || "Gagal memverifikasi password.";
          errBox.hidden = false;
          busy = false;
        }
      };

      pwInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          submitProtectedClaim();
        }
      });

      openModal({
        title: "Akun Dilindungi Password",
        content: h(
          "div",
          null,
          h(
            "div",
            { style: { marginBottom: "12px" } },
            h("span", { class: "badge badge-gold", style: { marginBottom: "6px" } }, ic("fa-solid fa-crown"), "SUPER ADMIN"),
            h(
              "p",
              { style: { fontSize: "0.88rem" } },
              "Akun ",
              h("strong", { style: { color: "var(--navy-950)" } }, label),
              ` (${cls.name}) dikunci agar tidak bisa dipakai sembarang orang.`
            )
          ),
          h("div", { class: "field", style: { marginBottom: "4px" } }, h("label", { class: "field-label" }, "Password Akun"), pwInput),
          errBox
        ),
        actions: [
          { label: "Batal", variant: "btn-outline" },
          {
            label: "Verifikasi & Masuk",
            variant: "btn-gold",
            icon: "fa-solid fa-unlock-keyhole",
            onClick: () => submitProtectedClaim(),
          },
        ],
      });

      requestAnimationFrame(() => pwInput.focus());
      return;
    }

    openModal({
      title: "Konfirmasi Identitas",
      content: h(
        "div",
        null,
        h(
          "p",
          { style: { marginBottom: "8px" } },
          "Kamu akan masuk sebagai ",
          h("strong", { style: { color: "var(--navy-950)" } }, label),
          ` (${cls.name}).`
        ),
        h(
          "p",
          { style: { fontSize: "0.82rem", color: "var(--ink-500)" } },
          "Pergantian akun dibatasi maksimal 2x per hari di perangkat yang sama."
        )
      ),
      actions: [
        { label: "Batal", variant: "btn-outline" },
        {
          label: "Ya, Masuk Sekarang",
          variant: "btn-gold",
          icon: "fa-solid fa-check",
          onClick: () => {
            StudentSession.save({ slug: cls.slug, name: label, userId: student.id, role: student.role || "student" });
            StudentSession.markConfirmed();
            closeModal();
            enterPortal(cls, label);
          },
        },
      ],
    });
  };

  // ---------- CEK SESI AWAL ----------
  const saved = StudentSession.get();
  initPageTelemetry("home", (saved && saved.slug) || "");

  if (saved && saved.slug) {
    try {
      const cls = await findClass(saved.slug);
      if (signal.aborted) return;
      if (wantAccountStep && !StudentSession.isLoggedIn()) {
        await renderRosterStep(cls);
      } else {
        renderActivePass(cls, saved);
      }
      return;
    } catch {
      StudentSession.clear();
    }
  }

  if (!signal.aborted) {
    await renderClassStep();
  }
}
