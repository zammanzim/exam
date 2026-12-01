// ==========================================================================
// VIEW: NILAI — Rapor Pribadi, KPI Kelas, Podium & Arsip Berkas (SPA)
// ==========================================================================

import { closeModal, notify, openModal } from "../components/dialog.js?cb=76";
import { removeFileFromR2, uploadFileToR2 } from "../components/editor.js?cb=76";
import { openLightbox, resolveMediaUrl } from "../components/lightbox.js?cb=76";
import { renderAppShell } from "../components/navbar.js?cb=76";
import { getScoresReport, runAdminMutation, toggleStudentPrivacy } from "../core/api.js?cb=76";
import { extractMajorCode, h, ic, mount, renderSkeletons } from "../core/dom.js?cb=76";
import { ENV, pageUrl } from "../core/env.js?cb=76";
import { syncRouteParams } from "../core/router.js?cb=76";
import { ScorePrefs, StudentSession } from "../core/storage.js?cb=76";
import { initPageTelemetry } from "../core/telemetry.js?cb=76";

function colorForScore(num) {
  const v = Number(num);
  if (!Number.isFinite(v)) return "var(--ink-400)";
  if (v >= 85) return "var(--ok-700)";
  if (v >= ENV.KKM) return "var(--gold-600)";
  if (v >= 60) return "var(--warn-700)";
  return "var(--err-700)";
}

export async function mountNilaiView({ root, query, signal }) {
  const initialTestParam = query.get("id") || "asts";
  let activeTest = ENV.EXAMS[initialTestParam] ? initialTestParam : "asts";
  let targetClassId = null;
  let adminUnmaskAll = false;
  let report = null;

  let tableSubjectKey = "";
  let tableSortBy = "nilai";
  let tableSearch = "";

  const prof = StudentSession.get();
  const activeSlug = (prof && prof.slug) || ENV.DEFAULT_CLASS;

  const subjectDict = () => (activeTest === "asts" ? ENV.SUBJECTS_2026 : ENV.SUBJECTS_LEGACY);

  const labelForSubject = (key) => {
    if (key === "kk1" || key === "kk2" || key === "kk3") {
      const clsObj = ((report && report.classes) || []).find(
        (c) => String(c.id) === String(report.class_id)
      );
      const mj = clsObj ? extractMajorCode(clsObj.name) : "";
      return `KK ${mj ? mj + " " : ""}${key.slice(2)}`;
    }
    return subjectDict()[key] || key.toUpperCase();
  };

  const syncShellMenu = () => {
    const extraMenu = [];
    if (StudentSession.isSuperAdmin()) {
      extraMenu.push(
        {
          icon: "fa-solid fa-sliders",
          label: "Atur Mapel & Upload File",
          onClick: () => openNilaiAdminModal(),
        },
        {
          icon: adminUnmaskAll ? "fa-solid fa-eye-slash" : "fa-solid fa-eye",
          label: adminUnmaskAll ? "Kembali ke Tampilan Siswa" : "Intip Semua Nilai",
          onClick: () => {
            adminUnmaskAll = !adminUnmaskAll;
            syncShellMenu();
            loadScores(true);
          },
        }
      );
    }
    renderAppShell({
      activePage: "nilai",
      classSlug: activeSlug,
      extraMenu,
    });
  };

  syncShellMenu();
  initPageTelemetry("nilai", activeSlug);

  const introHost = h("div");
  const toolbarHost = h("div", { class: "nilai-toolbar" });
  const leftHost = h("div", { class: "rapor-sticky" }, renderSkeletons(2));
  const rightHost = h("div", null, renderSkeletons(3));

  mount(
    root,
    h(
      "div",
      { class: "fade-up" },
      introHost,
      toolbarHost,
      h("div", { class: "nilai-grid" }, leftHost, rightHost)
    )
  );

  const syncQueryTest = (tid) => {
    syncRouteParams({ id: tid === "asts" ? null : tid });
  };

  async function loadScores(force = false) {
    const curProf = StudentSession.get();
    try {
      const data = await getScoresReport({
        testId: activeTest,
        classId: targetClassId,
        viewerUserId: curProf && curProf.user_id ? curProf.user_id : null,
        viewerName: curProf && curProf.name ? curProf.name : null,
        viewerSlug: curProf && curProf.slug ? curProf.slug : null,
        adminViewAll: adminUnmaskAll,
        force,
        onFresh: (fresh) => {
          if (!signal.aborted) renderReport(fresh);
        },
      });
      if (signal.aborted) return;
      renderReport(data);
    } catch (err) {
      if (signal.aborted) return;
      mount(
        leftHost,
        h("div", { class: "empty-box" }, "Gagal memuat data nilai.", h("br"), String(err.message || err))
      );
      mount(rightHost);
    }
  }

  function renderReport(data) {
    if (!data) return;
    report = data;
    targetClassId = data.class_id;
    const examMeta = ENV.EXAMS[activeTest] || ENV.EXAMS.asts;
    document.title = `Rapor ${examMeta.code} • e-learniz`;

    const classes = report.classes || [];
    const activeCls = classes.find((c) => String(c.id) === String(report.class_id));

    // Intro Banner
    mount(
      introHost,
      h(
        "section",
        { class: "page-intro" },
        h(
          "div",
          null,
          h("span", { class: "eyebrow" }, ic("fa-solid fa-award"), examMeta.title),
          h(
            "h1",
            { class: "page-title" },
            `Rapor & Peringkat `,
            h("mark", null, activeCls ? activeCls.name : examMeta.code)
          ),
          h(
            "p",
            { class: "page-desc" },
            "Rekap nilai murni mata pelajaran, statistik ketuntasan KKM (75), podium peringkat kelas, dan arsip dokumen asli guru."
          )
        ),
        StudentSession.isSuperAdmin()
          ? h(
              "div",
              { class: "intro-actions" },
              h(
                "button",
                {
                  type: "button",
                  class: `btn btn-sm ${adminUnmaskAll ? "btn-gold" : "btn-outline"}`,
                  onClick: () => {
                    adminUnmaskAll = !adminUnmaskAll;
                    syncShellMenu();
                    loadScores(true);
                  },
                },
                ic(adminUnmaskAll ? "fa-solid fa-eye-slash" : "fa-solid fa-eye"),
                adminUnmaskAll ? "Mode Intip Aktif" : "Intip Semua"
              ),
              h(
                "button",
                {
                  type: "button",
                  class: "btn btn-sm btn-primary",
                  onClick: () => openNilaiAdminModal(),
                },
                ic("fa-solid fa-gear"),
                "Pengaturan & Berkas"
              )
            )
          : null
      )
    );

    // Toolbar: Exam Period Tabs + Class Selector
    const clsPicker = h(
      "select",
      {
        class: "select",
        style: { width: "auto", minWidth: "175px", fontWeight: "700" },
        "aria-label": "Pilih Kelas Nilai",
        onChange: () => {
          targetClassId = Number(clsPicker.value);
          loadScores(false);
        },
      },
      classes.map((c) =>
        h("option", { value: String(c.id), selected: String(c.id) === String(report.class_id) }, c.name)
      )
    );

    mount(
      toolbarHost,
      h(
        "div",
        { class: "pill-bar" },
        Object.entries(ENV.EXAMS).map(([tid, meta]) =>
          h(
            "button",
            {
              type: "button",
              class: `pill-tab${tid === activeTest ? " active" : ""}`,
              onClick: () => {
                if (tid === activeTest) return;
                activeTest = tid;
                syncQueryTest(tid);
                loadScores(false);
              },
            },
            meta.code
          )
        )
      ),
      clsPicker
    );

    paintPersonalRapor();
    paintClassAnalytics();
  }

  // ---------- KOLOM KIRI: RAPOR PRIBADI ----------
  function paintPersonalRapor() {
    const myRow = report.my_row;
    const keys = report.subject_keys || Object.keys(subjectDict());
    const curProf = StudentSession.get();

    if (!myRow) {
      const nextBack = pageUrl("nilai", activeTest === "asts" ? {} : { id: activeTest });
      mount(
        leftHost,
        h(
          "div",
          { class: "rapor-card" },
          h(
            "div",
            { class: "rapor-head" },
            h(
              "div",
              { class: "rapor-student" },
              h("div", { class: "rapor-ava" }, "👤"),
              h("div", null, h("h2", null, "Rapor Belum Terhubung"), h("p", null, "Pilih nama siswa terlebih dahulu"))
            )
          ),
          h(
            "div",
            { style: { padding: "22px 20px", textAlign: "center" } },
            h(
              "p",
              { style: { fontSize: "0.88rem", color: "var(--ink-500)", marginBottom: "16px" } },
              "Hubungkan akun siswamu di halaman Beranda agar nilai rapor pribadimu muncul otomatis di sini."
            ),
            h(
              "a",
              {
                class: "btn btn-gold",
                href: pageUrl("index", { next: nextBack, akun: "1" }),
              },
              ic("fa-solid fa-id-card"),
              "Pilih Nama Siswa"
            )
          )
        )
      );
      return;
    }

    const name = (curProf && curProf.name) || myRow.display_name || myRow.nama_siswa || "Siswa";
    const initial = String(name).trim().charAt(0).toUpperCase() || "?";
    const avg = Number(myRow.average || 0);
    const rank = report.my_rank || myRow.rank || "-";
    const hiddenLocal = ScorePrefs.getHidden(activeTest);

    const statusQuote =
      avg >= 85
        ? "Sangat Memuaskan • Pertahankan!"
        : avg >= ENV.KKM
          ? "Tuntas di Atas KKM"
          : avg >= 60
            ? "Mendekati KKM • Tingkatkan!"
            : "Tetap Semangat Belajar!";

    // Saklar privasi publik
    const privInput = h("input", {
      type: "checkbox",
      checked: Boolean(myRow.is_private),
      onChange: async () => {
        const wantPriv = privInput.checked;
        if (wantPriv && Number(rank) >= 1 && Number(rank) <= 5) {
          privInput.checked = false;
          openModal({
            title: "Privasi Tidak Diizinkan",
            content: "Peringkat Top 5 kelas bersifat publik sebagai apresiasi prestasi dan tidak dapat disembunyikan.",
            actions: [{ label: "Mengerti", variant: "btn-gold" }],
          });
          return;
        }
        privInput.disabled = true;
        try {
          const res = await toggleStudentPrivacy(activeTest, myRow.user_id, wantPriv);
          if (!res || !res.ok) {
            privInput.checked = false;
            notify(
              res && res.reason === "top5"
                ? "Peringkat Top 5 tidak dapat diprivasi."
                : "Gagal mengubah status privasi.",
              true
            );
            return;
          }
          notify(wantPriv ? "Nilai per mapelmu kini disembunyikan dari teman lain." : "Nilai per mapelmu kini ditampilkan kembali.");
          await loadScores(true);
        } catch (err) {
          privInput.checked = !wantPriv;
          notify(err.message || "Gagal menyimpan privasi.", true);
        } finally {
          privInput.disabled = false;
        }
      },
    });

    mount(
      leftHost,
      h(
        "div",
        { class: "rapor-card" },
        h(
          "div",
          { class: "rapor-head" },
          h(
            "div",
            { class: "rapor-student" },
            h("div", { class: "rapor-ava" }, initial),
            h("div", null, h("h2", null, name), h("p", null, statusQuote))
          ),
          h(
            "div",
            { class: "rapor-avg-box" },
            h("div", { class: "rapor-avg-num" }, avg.toFixed(2)),
            h("small", { class: "mono" }, `Peringkat #${rank}`)
          )
        ),
        myRow.user_id != null
          ? h(
              "label",
              { class: "privacy-bar" },
              h("span", null, ic("fa-solid fa-user-shield"), " Privasi nilai dari orang lain"),
              h("span", { class: "toggle-switch" }, privInput, h("span", { class: "toggle-track" }))
            )
          : null,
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
                h("th", { style: { textAlign: "right" } }, "Nilai"),
                h("th", { style: { textAlign: "center" } }, "KKM"),
                h("th", { style: { width: "36px" } })
              )
            ),
            h(
              "tbody",
              null,
              keys.map((k) => {
                const raw = myRow.scores ? myRow.scores[k] : null;
                const val = raw === null || raw === undefined ? NaN : Number(raw);
                const locallyHidden = hiddenLocal.includes(k);
                const visible = Number.isFinite(val) && !locallyHidden;

                return h(
                  "tr",
                  { style: locallyHidden ? { opacity: "0.45" } : undefined },
                  h("td", { style: { fontWeight: "700" } }, labelForSubject(k)),
                  h(
                    "td",
                    {
                      class: "mono",
                      style: { textAlign: "right", fontWeight: "800", color: visible ? colorForScore(val) : "var(--ink-400)" },
                    },
                    visible ? val.toFixed(1) : "—"
                  ),
                  h(
                    "td",
                    { style: { textAlign: "center" } },
                    visible
                      ? h(
                          "span",
                          { class: `badge ${val >= ENV.KKM ? "badge-ok" : "badge-err"}` },
                          val >= ENV.KKM ? "Lulus" : "Remed"
                        )
                      : "—"
                  ),
                  h(
                    "td",
                    { style: { textAlign: "center" } },
                    h(
                      "button",
                      {
                        type: "button",
                        style: { border: "none", background: "transparent", cursor: "pointer", color: "var(--ink-400)" },
                        title: "Sembunyikan/tampilkan di layarmu",
                        onClick: () => {
                          ScorePrefs.toggleHidden(activeTest, k);
                          paintPersonalRapor();
                        },
                      },
                      ic(`fa-solid fa-${locallyHidden ? "eye-slash" : "eye"}`)
                    )
                  )
                );
              })
            )
          )
        )
      )
    );
  }

  // ---------- KOLOM KANAN: KPI, PODIUM, TABEL KELAS & BERKAS ----------
  function paintClassAnalytics() {
    const rows = report.rows || [];
    const stats = report.stats || {};
    const keys = report.subject_keys || Object.keys(subjectDict());
    if (!tableSubjectKey || !keys.includes(tableSubjectKey)) {
      tableSubjectKey = keys[0] || "pabp";
    }

    // 1. KPI Summary + Rata-Rata per Mapel
    const subjAvgs = stats.subject_averages || {};
    const kpiSection = rows.length
      ? h(
          "div",
          null,
          h(
            "div",
            { class: "kpi-row" },
            h(
              "div",
              { class: "kpi-box" },
              h("div", { class: "kpi-val" }, Number(stats.overall_average || 0).toFixed(1)),
              h("div", { class: "kpi-lbl" }, "Rata-Rata Kelas")
            ),
            h(
              "div",
              { class: "kpi-box" },
              h("div", { class: "kpi-val" }, Number(stats.top_average || 0).toFixed(1)),
              h("div", { class: "kpi-lbl" }, "Rata-Rata Tertinggi")
            ),
            h(
              "div",
              { class: "kpi-box" },
              h("div", { class: "kpi-val" }, `${stats.pass_count || 0}/${stats.total_students || rows.length}`),
              h("div", { class: "kpi-lbl" }, "Tuntas KKM (≥75)")
            )
          ),
          h(
            "details",
            { class: "review-item", style: { marginBottom: "20px" } },
            h(
              "summary",
              null,
              h("span", null, ic("fa-solid fa-chart-column"), " Lihat Rata-Rata Kelas per Mata Pelajaran"),
              ic("fa-solid fa-chevron-down")
            ),
            h(
              "div",
              { class: "review-body" },
              keys.map((k) => {
                const v = subjAvgs[k];
                const ok = v !== null && v !== undefined && Number.isFinite(Number(v));
                return h(
                  "div",
                  {
                    style: {
                      display: "flex",
                      justifyContent: "space-between",
                      padding: "6px 0",
                      borderBottom: "1px solid var(--border-soft)",
                    },
                  },
                  h("span", null, labelForSubject(k)),
                  h(
                    "strong",
                    { class: "mono", style: { color: ok ? colorForScore(v) : "var(--ink-400)" } },
                    ok ? Number(v).toFixed(1) : "—"
                  )
                );
              })
            )
          )
        )
      : null;

    // 2. Podium Top 3 & Peringkat 4-15
    const medals = ["🥇", "🥈", "🥉"];
    const top3 = rows.slice(0, 3);
    const podiumSection = !rows.length
      ? h("div", { class: "empty-box" }, "Data nilai untuk periode/kelas ini belum tersedia.")
      : h(
          "div",
          null,
          h(
            "div",
            { class: "podium-stage" },
            [1, 0, 2].map((pos) => {
              const s = top3[pos];
              if (!s) return h("div");
              return h(
                "button",
                {
                  type: "button",
                  class: `podium-card rank-${pos + 1}`,
                  onClick: () => inspectStudentModal(s),
                },
                h("div", { class: "podium-medal" }, medals[pos]),
                h("div", { class: "podium-student" }, `${s.display_name}${s.is_private ? " 🔒" : ""}`),
                h("div", { class: "podium-avg" }, Number(s.average || 0).toFixed(1))
              );
            })
          ),
          h(
            "div",
            { class: "rank-list" },
            rows.slice(3, 15).map((s) =>
              h(
                "button",
                {
                  type: "button",
                  class: "rank-row",
                  onClick: () => inspectStudentModal(s),
                },
                h("span", { class: "rank-num" }, `#${s.rank}`),
                h("span", { class: "rank-name" }, `${s.display_name}${s.is_private ? " 🔒" : ""}`),
                h(
                  "strong",
                  { class: "mono", style: { color: colorForScore(s.average), fontSize: "0.86rem" } },
                  Number(s.average || 0).toFixed(1)
                )
              )
            )
          )
        );

    // 3. Tabel Nilai Kelas per Mapel + Pencarian
    const tbody = h("tbody");
    const subjSel = h(
      "select",
      {
        class: "select",
        onChange: () => {
          tableSubjectKey = subjSel.value;
          paintSubjectTableRows(tbody);
        },
      },
      keys.map((k) => h("option", { value: k, selected: k === tableSubjectKey }, labelForSubject(k)))
    );
    const sortSel = h(
      "select",
      {
        class: "select",
        onChange: () => {
          tableSortBy = sortSel.value;
          paintSubjectTableRows(tbody);
        },
      },
      h("option", { value: "nilai", selected: tableSortBy === "nilai" }, "Urut Nilai Tertinggi"),
      h("option", { value: "nama", selected: tableSortBy === "nama" }, "Urut Abjad Nama (A–Z)")
    );
    const searchStudentIn = h("input", {
      type: "search",
      class: "input",
      placeholder: "Filter nama siswa di tabel…",
      value: tableSearch,
      onInput: () => {
        tableSearch = searchStudentIn.value.trim();
        paintSubjectTableRows(tbody);
      },
    });

    paintSubjectTableRows(tbody);

    // 4. Dokumen Nilai Asli Guru
    const files = report.files || [];
    const filesBlock = files.length
      ? h(
          "div",
          { class: "doc-attachments" },
          files.map((f) => {
            const fullUrl = resolveMediaUrl(f.file_url || "");
            const isPdf = /\.pdf($|\?)/i.test(fullUrl);
            const title = f.label || f.file_name || "Dokumen Nilai";

            const rowBtn = isPdf
              ? h(
                  "button",
                  {
                    type: "button",
                    class: "doc-row",
                    onClick: () => openLightbox([fullUrl], 0),
                  },
                  ic("fa-solid fa-file-pdf"),
                  h("span", null, title),
                  h("small", { class: "badge badge-navy" }, "Pratinjau")
                )
              : h(
                  "a",
                  {
                    class: "doc-row",
                    href: fullUrl,
                    target: "_blank",
                    rel: "noopener noreferrer",
                  },
                  ic("fa-solid fa-file-arrow-down"),
                  h("span", null, title),
                  ic("fa-solid fa-arrow-up-right-from-square")
                );

            const delBtn = StudentSession.isSuperAdmin()
              ? h(
                  "button",
                  {
                    type: "button",
                    class: "btn btn-sm btn-danger",
                    title: "Hapus dokumen",
                    onClick: async () => {
                      if (!confirm(`Hapus berkas "${title}"?`)) return;
                      try {
                        const res = await runAdminMutation("delete_nilai_file", { id: f.id });
                        if (res && res.deleted_url) {
                          try {
                            await removeFileFromR2(res.deleted_url);
                          } catch {
                            /* ignore legacy non-R2 */
                          }
                        }
                        notify("Berkas nilai dihapus.");
                        await loadScores(true);
                      } catch (err) {
                        notify(err.message || "Gagal menghapus berkas.", true);
                      }
                    },
                  },
                  ic("fa-solid fa-trash")
                )
              : null;

            return h("div", { style: { display: "flex", gap: "8px", alignItems: "center" } }, h("div", { style: { flex: "1", minWidth: "0" } }, rowBtn), delBtn);
          })
        )
      : h("p", { style: { color: "var(--ink-500)", fontSize: "0.86rem" } }, "Belum ada berkas dokumen asli yang diunggah untuk kelas ini.");

    mount(
      rightHost,
      kpiSection,
      h("div", { class: "sec-head", style: { marginTop: "0" } }, h("span", { class: "sec-title" }, ic("fa-solid fa-trophy"), "Podium & Peringkat Kelas")),
      podiumSection,
      h("div", { class: "sec-head" }, h("span", { class: "sec-title" }, ic("fa-solid fa-table-list"), "Daftar Nilai per Mata Pelajaran")),
      h(
        "div",
        { class: "surface-card", style: { padding: "18px" } },
        h(
          "div",
          { class: "form-grid-2", style: { marginBottom: "10px" } },
          h("div", null, subjSel),
          h("div", null, sortSel)
        ),
        h("div", { class: "search-box", style: { marginBottom: "12px" } }, ic("fa-solid fa-magnifying-glass"), searchStudentIn),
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
                h("th", { style: { width: "42px" } }, "#"),
                h("th", null, "Nama Siswa"),
                h("th", { style: { textAlign: "right" } }, "Nilai")
              )
            ),
            tbody
          )
        )
      ),
      h("div", { class: "sec-head" }, h("span", { class: "sec-title" }, ic("fa-solid fa-folder-tree"), "Dokumen Nilai Asli Guru")),
      h(
        "div",
        { class: "surface-card" },
        h(
          "div",
          { class: "notice-banner" },
          ic("fa-solid fa-triangle-exclamation"),
          h("span", null, "Data rekap di atas diinput ulang oleh admin dan ", h("strong", null, "bisa memiliki selisih ketik"), ". Selalu verifikasi dengan berkas asli dari guru di bawah ini.")
        ),
        filesBlock
      )
    );
  }

  function paintSubjectTableRows(tbody) {
    const rows = report.rows || [];
    const kw = tableSearch.toLowerCase();
    const filtered = rows.filter(
      (r) =>
        !kw ||
        String(r.display_name || "").toLowerCase().includes(kw) ||
        String(r.nama_siswa || "").toLowerCase().includes(kw)
    );

    if (!filtered.length) {
      mount(
        tbody,
        h("tr", null, h("td", { colspan: "3", style: { textAlign: "center", padding: "24px", color: "var(--ink-400)" } }, "Tidak ada data siswa."))
      );
      return;
    }

    const myId = report.my_row ? report.my_row.id : null;
    const sorted = [...filtered].sort((a, b) => {
      if (tableSortBy === "nama") {
        return String(a.display_name || "").localeCompare(String(b.display_name || ""));
      }
      const va = a.scores && a.scores[tableSubjectKey] != null ? Number(a.scores[tableSubjectKey]) : -1;
      const vb = b.scores && b.scores[tableSubjectKey] != null ? Number(b.scores[tableSubjectKey]) : -1;
      return vb - va || String(a.display_name || "").localeCompare(String(b.display_name || ""));
    });

    mount(
      tbody,
      sorted.map((s, idx) => {
        const raw = s.scores ? s.scores[tableSubjectKey] : null;
        const val = raw == null ? NaN : Number(raw);
        const visible = !s.locked && Number.isFinite(val);
        const isMe = myId != null && s.id === myId;

        return h(
          "tr",
          {
            class: `clickable${isMe ? " is-me" : ""}`,
            onClick: () => inspectStudentModal(s),
          },
          h("td", { class: "mono", style: { color: "var(--ink-400)", fontWeight: "700" } }, String(idx + 1)),
          h("td", { style: { fontWeight: "700" } }, `${s.display_name}${s.is_private ? " 🔒" : ""}`),
          h(
            "td",
            {
              class: "mono",
              style: { textAlign: "right", fontWeight: "800", color: visible ? colorForScore(val) : "var(--ink-400)" },
            },
            visible ? val.toFixed(1) : "—"
          )
        );
      })
    );
  }

  function inspectStudentModal(student) {
    if (student.locked) {
      openModal({
        title: student.display_name,
        content: h(
          "div",
          { style: { textAlign: "center", padding: "14px 4px" } },
          h("div", { style: { fontSize: "2rem", color: "var(--ink-400)", marginBottom: "8px" } }, ic("fa-solid fa-lock")),
          h("p", null, "Siswa ini mengaktifkan fitur privasi nilai mata pelajaran.")
        ),
        actions: [{ label: "Tutup", variant: "btn-outline" }],
      });
      return;
    }

    const keys = report.subject_keys || Object.keys(subjectDict());
    openModal({
      wide: true,
      title: `${student.display_name} (#${student.rank})`,
      content: h(
        "div",
        null,
        h(
          "p",
          { style: { fontSize: "0.84rem", color: "var(--ink-500)", marginBottom: "10px" } },
          "Rata-rata keseluruhan: ",
          h("strong", { class: "mono", style: { color: "var(--navy-950)" } }, Number(student.average || 0).toFixed(2))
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
                h("th", { style: { textAlign: "right" } }, "Nilai"),
                h("th", { style: { textAlign: "center" } }, "KKM")
              )
            ),
            h(
              "tbody",
              null,
              keys.map((k) => {
                const raw = student.scores ? student.scores[k] : null;
                const val = raw == null ? NaN : Number(raw);
                const ok = Number.isFinite(val);
                return h(
                  "tr",
                  null,
                  h("td", { style: { fontWeight: "700" } }, labelForSubject(k)),
                  h(
                    "td",
                    {
                      class: "mono",
                      style: { textAlign: "right", fontWeight: "800", color: ok ? colorForScore(val) : "var(--ink-400)" },
                    },
                    ok ? val.toFixed(1) : "—"
                  ),
                  h(
                    "td",
                    { style: { textAlign: "center" } },
                    ok ? (val >= ENV.KKM ? "✅" : "❌") : "—"
                  )
                );
              })
            )
          )
        )
      ),
      actions: [{ label: "Tutup", variant: "btn-outline" }],
    });
  }

  function openNilaiAdminModal() {
    if (!report) return;
    const keys = report.subject_keys || Object.keys(subjectDict());
    const hiddenSet = new Set(report.hidden_subjects || []);

    const checks = keys.map((k) => {
      const cb = h("input", { type: "checkbox", value: k, checked: hiddenSet.has(k) });
      return { key: k, cb, node: h("label", { class: "check-pill" }, cb, labelForSubject(k)) };
    });

    const fileInput = h("input", { type: "file", class: "input", accept: ".pdf,.jpg,.jpeg,.png,.webp" });
    const labelInput = h("input", { type: "text", class: "input", placeholder: "Contoh: Rekap Nilai Matematika" });

    openModal({
      wide: true,
      title: "Pengaturan Nilai & Berkas R2",
      content: h(
        "div",
        null,
        h("div", { class: "field-label" }, "Sembunyikan Mata Pelajaran (Tampil '—' di Siswa)"),
        h("div", { class: "check-pills", style: { marginBottom: "12px" } }, checks.map((c) => c.node)),
        h(
          "button",
          {
            type: "button",
            class: "btn btn-sm btn-gold",
            style: { marginBottom: "20px" },
            onClick: async (e) => {
              const btn = e.currentTarget;
              btn.disabled = true;
              try {
                const selected = checks.filter((c) => c.cb.checked).map((c) => c.key);
                await runAdminMutation("save_nilai_hidden", {
                  test_id: activeTest,
                  class_id: report.class_id,
                  hidden_subjects: selected,
                });
                notify("Konfigurasi sembunyi mapel tersimpan.");
                closeModal();
                await loadScores(true);
              } catch (err) {
                notify(err.message || "Gagal menyimpan.", true);
                btn.disabled = false;
              }
            },
          },
          ic("fa-solid fa-floppy-disk"),
          "Simpan Visibilitas Mapel"
        ),
        h("div", { class: "field-label", style: { borderTop: "1px solid var(--border-soft)", paddingTop: "14px" } }, "Unggah Dokumen Nilai Asli ke Cloudflare R2"),
        h("div", { class: "field" }, h("label", { class: "field-label" }, "Pilih Berkas (PDF / Foto)"), fileInput),
        h("div", { class: "field" }, h("label", { class: "field-label" }, "Judul Dokumen"), labelInput),
        h(
          "button",
          {
            type: "button",
            class: "btn btn-sm btn-primary",
            onClick: async (e) => {
              if (!fileInput.files || !fileInput.files.length) {
                notify("Pilih berkas terlebih dahulu.", true);
                return;
              }
              const btn = e.currentTarget;
              const f = fileInput.files[0];
              const lbl = labelInput.value.trim() || f.name;
              btn.disabled = true;
              btn.textContent = "Mengunggah ke R2…";
              try {
                const r2Path = await uploadFileToR2("nilai", `${activeTest}-c${report.class_id}`, f);
                await runAdminMutation("add_nilai_file", {
                  test_id: activeTest,
                  class_id: report.class_id,
                  file_name: f.name,
                  file_url: r2Path,
                  label: lbl,
                });
                notify("Dokumen nilai berhasil diunggah.");
                closeModal();
                await loadScores(true);
              } catch (err) {
                notify(err.message || "Unggah gagal.", true);
                btn.disabled = false;
                btn.textContent = "Unggah Dokumen";
              }
            },
          },
          ic("fa-solid fa-cloud-arrow-up"),
          "Unggah Dokumen"
        )
      ),
      actions: [{ label: "Tutup", variant: "btn-outline" }],
    });
  }

  await loadScores(false);
}
