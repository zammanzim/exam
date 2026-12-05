// ==========================================================================
// ADMIN PANELS — 6 Modul Kerja Studio Admin (Jadwal, Kisi, Soal, Guru, Request Nilai, Live)
// ==========================================================================

import { notify } from "../components/dialog.js?cb=82";
import {
  buildRichEditor,
  buildUploadZone,
  removeFileFromR2,
  uploadFileToR2,
} from "../components/editor.js?cb=82";
import { readableFileName } from "../components/lightbox.js?cb=82";
import {
  adminNilaiRequests,
  getClassBundle,
  getLiveActivity,
  listAdminQuestions,
  runAdminMutation,
  watchLiveActivity,
} from "../core/api.js?cb=82";
import { h, ic, isNoiseSlot, mount, renderSkeletons, sortKisiBySchedule } from "../core/dom.js?cb=82";
import { pageUrl } from "../core/env.js?cb=82";

const DAYS_ALL = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

// ==================== PANEL 1: JADWAL UJIAN ====================
export async function mountJadwalPanel(host, { classId }) {
  mount(host, renderSkeletons(2));
  let bundle;
  try {
    bundle = await getClassBundle(String(classId), { force: true });
  } catch (err) {
    mount(host, h("div", { class: "empty-box" }, String(err.message || err)));
    return;
  }

  const sched = bundle.shared ? {} : bundle.schedule || {};
  const examDays = bundle.exam_days || ["Senin", "Selasa", "Rabu", "Kamis", "Jumat"];

  const daysOrderInput = h("input", {
    type: "text",
    class: "input",
    value: examDays.join(", "),
    placeholder: "Senin, Selasa, Rabu, Kamis, Jumat",
  });

  const dayPicker = h(
    "select",
    { class: "select" },
    DAYS_ALL.map((d) => h("option", { value: d }, d))
  );
  const slotsBox = h("div");

  const appendSlotRow = (jam = "", mapel = "") => {
    const jamIn = h("input", { type: "text", class: "input slot-time mono", placeholder: "07.30 - 09.00", value: jam });
    const mapelIn = h("input", { type: "text", class: "input", placeholder: "Nama mata pelajaran", value: mapel });
    const row = h(
      "div",
      { class: "slot-row" },
      jamIn,
      mapelIn,
      h(
        "button",
        { type: "button", class: "btn btn-sm btn-danger", title: "Hapus baris", onClick: () => row.remove() },
        ic("fa-solid fa-xmark")
      )
    );
    row._read = () => ({ jam: jamIn.value.trim(), mapel: mapelIn.value.trim() });
    slotsBox.appendChild(row);
  };

  const loadDayIntoForm = (day) => {
    mount(slotsBox);
    const existing = sched[day] || [];
    if (existing.length) existing.forEach((s) => appendSlotRow(s.jam || "", s.mapel || ""));
    else appendSlotRow("", "");
  };

  dayPicker.addEventListener("change", () => loadDayIntoForm(dayPicker.value));
  loadDayIntoForm(dayPicker.value);

  const populatedDays = DAYS_ALL.filter((d) => Array.isArray(sched[d]) && sched[d].length > 0);

  mount(
    host,
    h(
      "div",
      { class: "surface-card", style: { marginBottom: "16px" } },
      h("div", { class: "field" }, h("label", { class: "field-label" }, "Urutan Hari Ujian Aktif"), daysOrderInput),
      h(
        "button",
        {
          type: "button",
          class: "btn btn-sm btn-primary",
          onClick: async () => {
            const list = daysOrderInput.value
              .split(",")
              .map((x) => x.trim())
              .filter(Boolean);
            if (!list.length) return notify("Masukkan minimal 1 nama hari.", true);
            try {
              await runAdminMutation("save_exam_days", { class_id: classId, exam_days: list });
              notify("Urutan hari ujian disimpan.");
            } catch (err) {
              notify(err.message || "Gagal menyimpan urutan hari.", true);
            }
          },
        },
        ic("fa-solid fa-floppy-disk"),
        "Simpan Urutan Hari"
      )
    ),
    h(
      "div",
      { class: "surface-card", style: { marginBottom: "16px" } },
      h(
        "div",
        { style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", marginBottom: "12px", flexWrap: "wrap" } },
        h("div", { style: { minWidth: "180px" } }, dayPicker),
        h(
          "button",
          { type: "button", class: "btn btn-sm btn-outline", onClick: () => appendSlotRow("", "") },
          ic("fa-solid fa-plus"),
          "Tambah Jam Mapel"
        )
      ),
      slotsBox,
      h(
        "button",
        {
          type: "button",
          class: "btn btn-gold",
          style: { marginTop: "8px" },
          onClick: async () => {
            const items = [...slotsBox.children]
              .map((r) => (r._read ? r._read() : null))
              .filter((x) => x && x.mapel);
            if (!items.length) return notify("Isi minimal 1 mata pelajaran.", true);
            try {
              await runAdminMutation("save_schedule", {
                class_id: classId,
                day_name: dayPicker.value,
                items,
              });
              notify(`Jadwal hari ${dayPicker.value} tersimpan.`);
              mountJadwalPanel(host, { classId });
            } catch (err) {
              notify(err.message || "Gagal menyimpan jadwal.", true);
            }
          },
        },
        ic("fa-solid fa-check"),
        "Simpan Jadwal Hari Ini"
      )
    ),
    h(
      "div",
      { class: "surface-card" },
      h("div", { class: "field-label", style: { marginBottom: "10px" } }, "Jadwal Tersimpan di Kelas Ini"),
      populatedDays.length
        ? populatedDays.map((day) =>
            h(
              "div",
              { class: "record-item" },
              h(
                "strong",
                null,
                `${day}: ${(sched[day] || []).map((e) => (e.jam ? `${e.jam} ` : "") + e.mapel).join(" • ")}`
              ),
              h(
                "button",
                {
                  type: "button",
                  class: "btn btn-sm btn-outline",
                  onClick: () => {
                    dayPicker.value = day;
                    loadDayIntoForm(day);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  },
                },
                "Muat"
              ),
              h(
                "button",
                {
                  type: "button",
                  class: "btn btn-sm btn-danger",
                  onClick: async () => {
                    if (!confirm(`Kosongkan jadwal hari ${day}?`)) return;
                    try {
                      await runAdminMutation("delete_schedule", { class_id: classId, day_name: day });
                      notify(`Jadwal ${day} dihapus.`);
                      mountJadwalPanel(host, { classId });
                    } catch (err) {
                      notify(err.message || "Gagal menghapus.", true);
                    }
                  },
                },
                ic("fa-solid fa-trash")
              )
            )
          )
        : h("p", { style: { color: "var(--ink-500)", fontSize: "0.85rem" } }, "Belum ada jadwal khusus pada kelas ini.")
    )
  );
}

// ==================== PANEL 2: KISI-KISI & MEDIA R2 ====================
export async function mountKisiPanel(host, { classId, classes }) {
  mount(host, renderSkeletons(2));
  let bundle;
  try {
    bundle = await getClassBundle(String(classId), { force: true });
  } catch (err) {
    mount(host, h("div", { class: "empty-box" }, String(err.message || err)));
    return;
  }

  let editingItem = null;
  const sched = bundle.schedule || {};
  const kisiList = bundle.kisi || [];
  const firstSchedDay = DAYS_ALL.find((d) => (sched[d] || []).length > 0) || DAYS_ALL[0];

  const formHeading = h("h3", { style: { fontSize: "1.05rem", fontWeight: "800", marginBottom: "14px" } }, "Tambah Kisi-Kisi Baru");
  const daySel = h(
    "select",
    { class: "select" },
    DAYS_ALL.map((d) => h("option", { value: d, selected: d === firstSchedDay }, d))
  );
  const subjSel = h("select", { class: "select" });

  const syncSubjOptions = (picked = "") => {
    const slots = (sched[daySel.value] || []).map((x) => x.mapel).filter((m) => m && !isNoiseSlot(m));
    mount(subjSel);
    if (!slots.length) {
      subjSel.appendChild(h("option", { value: "" }, `— Isi jadwal hari ${daySel.value} terlebih dahulu —`));
    } else {
      slots.forEach((m) => subjSel.appendChild(h("option", { value: m, selected: m === picked }, m)));
    }
    if (picked && !slots.includes(picked)) {
      subjSel.appendChild(h("option", { value: picked, selected: true }, `${picked} (di luar jadwal)`));
    }
  };
  daySel.addEventListener("change", () => syncSubjOptions());
  syncSubjOptions();

  const targetChecks = classes.map((c) => {
    const cb = h("input", { type: "checkbox", value: String(c.id), checked: Number(c.id) === Number(classId) });
    return { id: Number(c.id), cb, node: h("label", { class: "check-pill" }, cb, c.name) };
  });
  const targetClassesField = h(
    "div",
    { class: "field" },
    h("label", { class: "field-label" }, "Terapkan ke Kelas (Bisa Multi-Kelas)"),
    h("div", { class: "check-pills" }, targetChecks.map((t) => t.node))
  );

  const uploader = buildUploadZone({ multiple: true });
  const richEditor = buildRichEditor();
  const existingMediaCard = h("div", { class: "surface-card", style: { marginBottom: "16px" }, hidden: true });
  const cancelEditBtn = h(
    "button",
    {
      type: "button",
      class: "btn btn-outline",
      hidden: true,
      onClick: () => mountKisiPanel(host, { classId, classes }),
    },
    "Batal Edit"
  );

  const renderMediaManager = (kisiObj) => {
    const media = kisiObj.media || [];
    mount(
      existingMediaCard,
      h("div", { class: "field-label", style: { marginBottom: "8px" } }, `Lampiran Tersimpan — ${kisiObj.subject}`),
      media.length
        ? media.map((m) =>
            h(
              "div",
              { class: "record-item" },
              h("strong", null, m.label || readableFileName(m.path)),
              h("span", { class: "mono", style: { fontSize: "0.72rem", color: "var(--ink-400)" } }, String(m.path || "").slice(0, 38)),
              h(
                "button",
                {
                  type: "button",
                  class: "btn btn-sm btn-danger",
                  onClick: async () => {
                    if (!confirm("Hapus lampiran ini?")) return;
                    try {
                      const res = await runAdminMutation("delete_kisi_media", { id: m.id });
                      if (res && res.deleted_path) {
                        try {
                          await removeFileFromR2(res.deleted_path);
                        } catch {
                          /* ignore shared/legacy */
                        }
                      }
                      notify("Lampiran dihapus.");
                      mountKisiPanel(host, { classId, classes });
                    } catch (err) {
                      notify(err.message || "Gagal menghapus lampiran.", true);
                    }
                  },
                },
                ic("fa-solid fa-trash")
              )
            )
          )
        : h("p", { style: { fontSize: "0.85rem", color: "var(--ink-500)" } }, "Tidak ada lampiran pada kisi ini.")
    );
    existingMediaCard.hidden = false;
  };

  const sortedKisi = sortKisiBySchedule(kisiList, sched, DAYS_ALL);

  mount(
    host,
    h(
      "div",
      { class: "surface-card", style: { marginBottom: "16px" } },
      formHeading,
      h(
        "div",
        { class: "form-grid-2" },
        h("div", { class: "field" }, h("label", { class: "field-label" }, "Hari Ujian"), daySel),
        h("div", { class: "field" }, h("label", { class: "field-label" }, "Mata Pelajaran"), subjSel)
      ),
      targetClassesField,
      h("div", { class: "field" }, h("label", { class: "field-label" }, "Unggah Lampiran Baru (Cloudflare R2)"), uploader.root),
      h("div", { class: "field" }, h("label", { class: "field-label" }, "Rangkuman Materi Kisi-Kisi"), richEditor.root),
      h(
        "div",
        { style: { display: "flex", gap: "8px", flexWrap: "wrap" } },
        h(
          "button",
          {
            type: "button",
            class: "btn btn-gold",
            onClick: async (e) => {
              const subject = subjSel.value.trim();
              if (!subject) return notify("Pilih mata pelajaran terlebih dahulu.", true);
              const cids = editingItem
                ? [classId]
                : targetChecks.filter((t) => t.cb.checked).map((t) => t.id);
              if (!cids.length) return notify("Pilih minimal 1 kelas tujuan.", true);

              const btn = e.currentTarget;
              btn.disabled = true;
              const files = uploader.getFiles();
              const uploadedKeys = [];

              try {
                if (files.length) {
                  notify(`Mengunggah ${files.length} berkas ke R2…`);
                  const pfx = editingItem ? editingItem.id : `c${classId}`;
                  for (const file of files) {
                    const key = await uploadFileToR2("kisi", pfx, file);
                    uploadedKeys.push(key);
                  }
                }
                await runAdminMutation("save_kisi", {
                  id: editingItem ? editingItem.id : null,
                  class_ids: cids,
                  day_name: daySel.value,
                  subject,
                  content: richEditor.getHTML(),
                  media_paths: uploadedKeys,
                });
                notify("Kisi-kisi berhasil disimpan.");
                mountKisiPanel(host, { classId, classes });
              } catch (err) {
                notify(err.message || "Gagal menyimpan kisi-kisi.", true);
                btn.disabled = false;
              }
            },
          },
          ic("fa-solid fa-floppy-disk"),
          "Simpan Kisi-Kisi"
        ),
        cancelEditBtn
      )
    ),
    existingMediaCard,
    h(
      "div",
      { class: "surface-card" },
      h("div", { class: "field-label", style: { marginBottom: "10px" } }, `Daftar Kisi-Kisi (${sortedKisi.length})`),
      sortedKisi.length
        ? sortedKisi.map((k) =>
            h(
              "div",
              { class: "record-item" },
              h("strong", null, `${k.day_name || "Umum"} • ${k.subject}`),
              h("span", { class: "badge badge-navy" }, `${(k.media || []).length} berkas`),
              h(
                "button",
                {
                  type: "button",
                  class: "btn btn-sm btn-outline",
                  onClick: () => {
                    editingItem = k;
                    formHeading.textContent = `Edit Kisi-Kisi: ${k.subject}`;
                    targetClassesField.hidden = true;
                    if (k.day_name) daySel.value = k.day_name;
                    syncSubjOptions(k.subject);
                    richEditor.setHTML(k.content || "");
                    cancelEditBtn.hidden = false;
                    renderMediaManager(k);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  },
                },
                "Edit"
              ),
              h(
                "button",
                {
                  type: "button",
                  class: "btn btn-sm btn-danger",
                  onClick: async () => {
                    if (!confirm(`Hapus kisi-kisi "${k.subject}"?`)) return;
                    try {
                      await runAdminMutation("delete_kisi", { id: k.id });
                      notify("Kisi-kisi dihapus.");
                      mountKisiPanel(host, { classId, classes });
                    } catch (err) {
                      notify(err.message || "Gagal menghapus.", true);
                    }
                  },
                },
                ic("fa-solid fa-trash")
              )
            )
          )
        : h("p", { style: { fontSize: "0.85rem", color: "var(--ink-500)" } }, "Belum ada kisi-kisi di kelas ini.")
    )
  );
}

// ==================== PANEL 3: BANK SOAL ====================
export async function mountSoalPanel(host, { classId, classes }) {
  mount(host, renderSkeletons(2));
  let bundle;
  try {
    bundle = await getClassBundle(String(classId));
  } catch (err) {
    mount(host, h("div", { class: "empty-box" }, String(err.message || err)));
    return;
  }

  const subjects = bundle.subjects || [];
  let editId = null;

  const heading = h("h3", { style: { fontSize: "1.05rem", fontWeight: "800", marginBottom: "14px" } }, "Tambah Butir Soal");
  const slugIn = h("input", { type: "text", class: "input", list: "bankSubjList", placeholder: "cth: mtk" });
  const datalist = h(
    "datalist",
    { id: "bankSubjList" },
    subjects.map((s) => h("option", { value: s.slug }, s.name))
  );
  const nameIn = h("input", { type: "text", class: "input", placeholder: "cth: Matematika (bila slug baru)" });
  const iconIn = h("input", { type: "text", class: "input", value: "fa-book", placeholder: "cth: fa-calculator" });

  const clsChecks = classes.map((c) => {
    const cb = h("input", { type: "checkbox", value: String(c.id), checked: true });
    return { id: Number(c.id), cb, node: h("label", { class: "check-pill" }, cb, c.name) };
  });
  const clsWrap = h(
    "div",
    { class: "field" },
    h("label", { class: "field-label" }, "Target Kelas (Semua Tercentang = Soal Global)"),
    h("div", { class: "check-pills" }, clsChecks.map((x) => x.node))
  );

  const stemArea = h("textarea", { class: "textarea", placeholder: "Tulis naskah pertanyaan…" });
  const expArea = h("textarea", { class: "textarea", style: { minHeight: "68px" }, placeholder: "Penjelasan/pembahasan jawaban benar…" });
  const choicesWrap = h("div");

  const renderChoiceInputs = (opts = ["", "", "", ""], ans = 0) => {
    mount(choicesWrap);
    opts.forEach((txt, idx) => {
      choicesWrap.appendChild(
        h(
          "div",
          { class: "choice-edit-row" },
          h("input", { type: "radio", name: "bankAnsRadio", value: String(idx), checked: idx === ans }),
          h("input", { type: "text", class: "input", value: txt, placeholder: `Opsi ${"ABCDE"[idx] || idx + 1}` })
        )
      );
    });
  };
  renderChoiceInputs();

  const cancelBtn = h(
    "button",
    {
      type: "button",
      class: "btn btn-outline",
      hidden: true,
      onClick: () => mountSoalPanel(host, { classId, classes }),
    },
    "Batal Edit"
  );

  const filterSubjSel = h(
    "select",
    { class: "select" },
    h("option", { value: "" }, "Semua Mata Pelajaran"),
    subjects.map((s) => h("option", { value: s.slug }, `${s.name} (${s.slug})`))
  );
  const filterKeywordIn = h("input", { type: "search", class: "input", placeholder: "Cari teks pertanyaan…" });
  const recordsHost = h("div", { style: { marginTop: "12px" } });
  let questionRows = [];

  const paintQuestionRows = () => {
    const kw = filterKeywordIn.value.trim().toLowerCase();
    const list = questionRows.filter(
      (q) => !kw || String(q.question || "").toLowerCase().includes(kw) || String(q.subject || "").includes(kw)
    );
    if (!list.length) {
      mount(recordsHost, h("p", { style: { color: "var(--ink-500)", fontSize: "0.85rem" } }, "Tidak ada butir soal yang cocok."));
      return;
    }
    mount(
      recordsHost,
      list.map((r) => {
        const scopeName =
          r.class_id == null
            ? "Global"
            : (classes.find((c) => Number(c.id) === Number(r.class_id)) || {}).name || `Kelas ${r.class_id}`;
        return h(
          "div",
          { class: "record-item" },
          h("strong", null, `[${r.subject}] ${String(r.question || "").slice(0, 72)}`),
          h("span", { class: "badge badge-navy" }, scopeName),
          h(
            "button",
            {
              type: "button",
              class: "btn btn-sm btn-outline",
              onClick: () => {
                editId = r.id;
                heading.textContent = `Edit Soal #${r.id}`;
                clsWrap.hidden = true;
                slugIn.value = r.subject || "";
                stemArea.value = r.question || "";
                expArea.value = r.explanation || "";
                renderChoiceInputs(
                  Array.isArray(r.options) && r.options.length ? r.options : ["", ""],
                  Number(r.answer || 0)
                );
                cancelBtn.hidden = false;
                window.scrollTo({ top: 0, behavior: "smooth" });
              },
            },
            "Edit"
          ),
          h(
            "button",
            {
              type: "button",
              class: "btn btn-sm btn-danger",
              onClick: async () => {
                if (!confirm("Hapus butir soal ini?")) return;
                try {
                  await runAdminMutation("delete_question", { id: r.id });
                  notify("Soal dihapus.");
                  fetchList();
                } catch (err) {
                  notify(err.message || "Gagal menghapus soal.", true);
                }
              },
            },
            ic("fa-solid fa-trash")
          )
        );
      })
    );
  };

  const fetchList = async () => {
    mount(recordsHost, renderSkeletons(2));
    try {
      questionRows = await listAdminQuestions(filterSubjSel.value);
      paintQuestionRows();
    } catch (err) {
      mount(recordsHost, h("p", { style: { color: "var(--err-700)" } }, String(err.message || err)));
    }
  };

  filterSubjSel.addEventListener("change", fetchList);
  filterKeywordIn.addEventListener("input", paintQuestionRows);

  mount(
    host,
    h(
      "div",
      { class: "surface-card", style: { marginBottom: "16px" } },
      heading,
      h(
        "div",
        { class: "form-grid-2" },
        h("div", { class: "field" }, h("label", { class: "field-label" }, "Slug Mapel"), slugIn, datalist),
        h("div", { class: "field" }, h("label", { class: "field-label" }, "Nama Tampil (Jika Slug Baru)"), nameIn)
      ),
      h("div", { class: "field" }, h("label", { class: "field-label" }, "Ikon FontAwesome"), iconIn),
      clsWrap,
      h("div", { class: "field" }, h("label", { class: "field-label" }, "Pertanyaan"), stemArea),
      h(
        "div",
        { class: "field" },
        h("label", { class: "field-label" }, "Pilihan Jawaban (Pilih Radio untuk Kunci Benar)"),
        choicesWrap,
        h(
          "button",
          {
            type: "button",
            class: "btn btn-sm btn-subtle",
            onClick: () => {
              const cnt = choicesWrap.querySelectorAll(".choice-edit-row").length;
              if (cnt >= 5) return;
              choicesWrap.appendChild(
                h(
                  "div",
                  { class: "choice-edit-row" },
                  h("input", { type: "radio", name: "bankAnsRadio", value: String(cnt) }),
                  h("input", { type: "text", class: "input", placeholder: `Opsi ${"ABCDE"[cnt]}` })
                )
              );
            },
          },
          "+ Tambah Opsi E"
        )
      ),
      h("div", { class: "field" }, h("label", { class: "field-label" }, "Pembahasan"), expArea),
      h(
        "div",
        { style: { display: "flex", gap: "8px" } },
        h(
          "button",
          {
            type: "button",
            class: "btn btn-gold",
            onClick: async () => {
              const subject = slugIn.value.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
              const question = stemArea.value.trim();
              const options = [...choicesWrap.querySelectorAll('input[type="text"]')]
                .map((i) => i.value.trim())
                .filter(Boolean);
              const ansNode = choicesWrap.querySelector('input[name="bankAnsRadio"]:checked');
              const answer = ansNode ? parseInt(ansNode.value, 10) : 0;

              if (!subject || !question || options.length < 2) {
                return notify("Lengkapi slug mapel, pertanyaan, dan minimal 2 opsi jawaban.", true);
              }
              const pickedClasses = clsChecks.filter((x) => x.cb.checked).map((x) => x.id);
              if (!editId && !pickedClasses.length) {
                return notify("Pilih minimal 1 kelas tujuan.", true);
              }

              try {
                await runAdminMutation("save_question", {
                  id: editId,
                  subject,
                  subject_name: nameIn.value.trim(),
                  subject_icon: iconIn.value.trim(),
                  question,
                  options,
                  answer: Math.min(answer, options.length - 1),
                  explanation: expArea.value.trim(),
                  is_global: pickedClasses.length === classes.length,
                  class_ids: pickedClasses,
                });
                notify("Butir soal berhasil disimpan.");
                mountSoalPanel(host, { classId, classes });
              } catch (err) {
                notify(err.message || "Gagal menyimpan soal.", true);
              }
            },
          },
          ic("fa-solid fa-floppy-disk"),
          "Simpan Soal"
        ),
        cancelBtn
      )
    ),
    h(
      "div",
      { class: "surface-card" },
      h("div", { class: "field-label", style: { marginBottom: "10px" } }, "Daftar Bank Soal Aktif"),
      h("div", { class: "form-grid-2" }, filterSubjSel, filterKeywordIn),
      recordsHost
    )
  );

  fetchList();
}

// ==================== PANEL 4: GURU MAPEL ====================
export async function mountGuruPanel(host, { classId }) {
  mount(host, renderSkeletons(2));
  let bundle;
  try {
    bundle = await getClassBundle(String(classId), { force: true });
  } catch (err) {
    mount(host, h("div", { class: "empty-box" }, String(err.message || err)));
    return;
  }

  const teachers = bundle.teachers || [];
  const slugIn = h("input", { type: "text", class: "input", placeholder: "cth: mtk" });
  const subjIn = h("input", { type: "text", class: "input", placeholder: "cth: Matematika" });
  const guruIn = h("input", { type: "text", class: "input", placeholder: "cth: Ibu Sari, S.Pd" });

  mount(
    host,
    h(
      "div",
      { class: "surface-card", style: { marginBottom: "16px" } },
      h("h3", { style: { fontSize: "1.02rem", fontWeight: "800", marginBottom: "12px" } }, "Tambah Guru Pengampu Kelas Ini"),
      h(
        "div",
        { class: "form-grid-2" },
        h("div", { class: "field" }, h("label", { class: "field-label" }, "Slug Mapel"), slugIn),
        h("div", { class: "field" }, h("label", { class: "field-label" }, "Nama Mapel"), subjIn)
      ),
      h("div", { class: "field" }, h("label", { class: "field-label" }, "Nama Guru"), guruIn),
      h(
        "button",
        {
          type: "button",
          class: "btn btn-gold",
          onClick: async () => {
            const slug = slugIn.value.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
            const name = subjIn.value.trim();
            if (!slug || !name) return notify("Slug dan nama mapel wajib diisi.", true);
            try {
              await runAdminMutation("save_teacher", {
                class_id: classId,
                slug,
                name,
                teacher: guruIn.value.trim(),
              });
              notify("Data guru ditambahkan.");
              mountGuruPanel(host, { classId });
            } catch (err) {
              notify(err.message || "Gagal menambah guru.", true);
            }
          },
        },
        ic("fa-solid fa-plus"),
        "Tambahkan Guru"
      )
    ),
    h(
      "div",
      { class: "surface-card" },
      h("div", { class: "field-label", style: { marginBottom: "10px" } }, "Daftar Guru Terdaftar"),
      teachers.length
        ? teachers.map((t) => {
            const inputNode = h("input", {
              type: "text",
              class: "input",
              style: { flex: "2" },
              value: t.teacher || "",
              placeholder: "Kosongkan untuk menyembunyikan",
            });
            return h(
              "div",
              { class: "record-item" },
              h("strong", null, t.name),
              inputNode,
              h(
                "button",
                {
                  type: "button",
                  class: "btn btn-sm btn-primary",
                  onClick: async () => {
                    try {
                      await runAdminMutation("save_teacher", {
                        class_id: classId,
                        slug: t.slug,
                        teacher: inputNode.value.trim(),
                      });
                      notify(`Guru ${t.name} diperbarui.`);
                    } catch (err) {
                      notify(err.message || "Gagal menyimpan.", true);
                    }
                  },
                },
                "Simpan"
              )
            );
          })
        : h("p", { style: { fontSize: "0.85rem", color: "var(--ink-500)" } }, "Belum ada daftar guru di kelas ini.")
    )
  );
}

// ==================== PANEL 5: LIVE MONITOR AKTIVITAS ====================
function relativeAgo(iso) {
  const sec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (sec < 10) return "baru saja";
  if (sec < 60) return `${sec}d lalu`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m lalu`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}j lalu`;
  return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

export function mountMonitorPanel(host, { classes, subjects }) {
  let presence = [];
  let quizProgress = [];
  let events = [];
  let clsFilter = "all";
  let subjFilter = "all";
  let studentQuery = "";

  const classLabelBySlug = {};
  (classes || []).forEach((c) => {
    classLabelBySlug[c.slug] = c.name;
  });
  const subjNameBySlug = {};
  (subjects || []).forEach((s) => {
    subjNameBySlug[s.slug] = s.name;
  });

  const kpiRow = h("div", { class: "kpi-row" });
  const onlineBody = h("tbody");
  const quizBody = h("tbody");
  const eventsHost = h("div");

  const searchStudentIn = h("input", {
    type: "search",
    class: "input",
    placeholder: "Cari nama siswa (lihat semua mapel yang dikerjakannya)…",
    autocomplete: "off",
    onInput: () => {
      studentQuery = searchStudentIn.value.trim().toLowerCase();
      paintTables();
    },
  });

  const clsSel = h(
    "select",
    {
      class: "select",
      onChange: () => {
        clsFilter = clsSel.value;
        paintTables();
      },
    },
    h("option", { value: "all" }, "Semua Kelas"),
    classes.map((c) => h("option", { value: c.slug }, c.name))
  );

  const subjSel = h(
    "select",
    {
      class: "select",
      onChange: () => {
        subjFilter = subjSel.value;
        paintTables();
      },
    },
    h("option", { value: "all" }, "Semua Mapel"),
    subjects.map((s) => h("option", { value: s.slug }, s.name))
  );

  mount(
    host,
    kpiRow,
    h(
      "div",
      { class: "surface-card", style: { marginBottom: "16px" } },
      h(
        "div",
        { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" } },
        h("strong", null, "Pengunjung & Status Halaman"),
        h(
          "button",
          { type: "button", class: "btn btn-sm btn-outline", onClick: () => refreshData() },
          ic("fa-solid fa-rotate"),
          "Segarkan"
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
            h("tr", null, h("th", null, "Nama"), h("th", null, "Kelas"), h("th", null, "Halaman"), h("th", null, "Terakhir"), h("th", null, "Status"))
          ),
          onlineBody
        )
      )
    ),
    h(
      "div",
      { class: "surface-card", style: { marginBottom: "16px" } },
      h("strong", { style: { display: "block", marginBottom: "4px" } }, "Pantauan Pengerjaan Latihan Soal (Semua Mapel per Siswa)"),
      h(
        "p",
        { style: { fontSize: "0.8rem", color: "var(--ink-500)", marginBottom: "12px" } },
        "Setiap mata pelajaran yang dikerjakan siswa tercatat terpisah tanpa saling menimpa."
      ),
      h("div", { style: { marginBottom: "10px" } }, searchStudentIn),
      h("div", { class: "form-grid-2", style: { marginBottom: "12px" } }, clsSel, subjSel),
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
              h("th", null, "Siswa"),
              h("th", null, "Kelas"),
              h("th", null, "Mapel"),
              h("th", null, "Progres & Skor"),
              h("th", null, "Waktu"),
              h("th", null, "Status")
            )
          ),
          quizBody
        )
      )
    ),
    h(
      "div",
      { class: "surface-card" },
      h("strong", { style: { display: "block", marginBottom: "10px" } }, "Riwayat Aktivitas Terbaru"),
      eventsHost
    )
  );

  const paintTables = () => {
    const now = Date.now();
    const isOnline = (r) => now - new Date(r.last_seen).getTime() < 120_000;
    const isDoneQuiz = (r) => r.score !== null && r.score !== undefined;
    const isActiveQuiz = (r) => !isDoneQuiz(r) && now - new Date(r.updated_at).getTime() < 300_000;

    const onlineCount = presence.filter(isOnline).length;
    let qList = quizProgress.filter((p) => (p.quiz_total || 0) > 0);
    if (clsFilter !== "all") qList = qList.filter((p) => p.class_slug === clsFilter);
    if (subjFilter !== "all") qList = qList.filter((p) => p.subject === subjFilter);
    if (studentQuery) {
      qList = qList.filter((p) => String(p.name || "").toLowerCase().includes(studentQuery));
    }

    const finishedCount = qList.filter(isDoneQuiz).length;
    const workingCount = qList.filter(isActiveQuiz).length;

    mount(
      kpiRow,
      h("div", { class: "kpi-box" }, h("div", { class: "kpi-val" }, String(onlineCount)), h("div", { class: "kpi-lbl" }, "Sedang Online")),
      h("div", { class: "kpi-box" }, h("div", { class: "kpi-val" }, String(workingCount)), h("div", { class: "kpi-lbl" }, "Sedang Mengerjakan")),
      h("div", { class: "kpi-box" }, h("div", { class: "kpi-val" }, String(finishedCount)), h("div", { class: "kpi-lbl" }, "Mapel Selesai"))
    );

    mount(
      onlineBody,
      presence.length
        ? presence.slice(0, 40).map((p) => {
            const on = isOnline(p);
            const pgText = String(p.page || "-");
            const isStudyMode =
              pgText.includes("•") ||
              /^(Cloze|Flashcard|Speed Match|Recall|Blitz|Drill)/i.test(pgText);
            return h(
              "tr",
              null,
              h("td", { style: { fontWeight: "700" } }, p.name || "someone"),
              h("td", null, classLabelBySlug[p.class_slug] || p.class_slug || "-"),
              h(
                "td",
                null,
                isStudyMode ? h("span", { class: "badge badge-gold" }, pgText) : pgText
              ),
              h("td", { class: "mono", style: { fontSize: "0.78rem" } }, relativeAgo(p.last_seen)),
              h("td", null, h("span", { class: `badge ${on ? "badge-ok" : "badge-navy"}` }, on ? "Online" : "Offline"))
            );
          })
        : h("tr", null, h("td", { colspan: "5", style: { textAlign: "center", padding: "20px" } }, "Belum ada data pengunjung."))
    );

    mount(
      quizBody,
      qList.length
        ? qList.map((p) => {
            const done = isDoneQuiz(p);
            const active = isActiveQuiz(p);
            const subjTitle = subjNameBySlug[p.subject] || p.subject || "-";
            const clsTitle = classLabelBySlug[p.class_slug] || p.class_slug || "-";
            const progText = done
              ? `${p.quiz_total}/${p.quiz_total} • ${p.score} pts${p.benar != null ? ` (${p.benar} benar)` : ""}`
              : `${Math.min(p.quiz_idx || 0, p.quiz_total)}/${p.quiz_total}${p.best_score != null ? ` (Rekor: ${p.best_score} pts)` : ""}`;

            return h(
              "tr",
              null,
              h("td", { style: { fontWeight: "700" } }, p.name || "someone"),
              h("td", null, clsTitle),
              h("td", null, h("span", { class: "badge badge-navy" }, subjTitle)),
              h("td", { class: "mono", style: { fontSize: "0.82rem" } }, progText),
              h("td", { class: "mono", style: { fontSize: "0.76rem", color: "var(--ink-500)" } }, relativeAgo(p.updated_at)),
              h(
                "td",
                null,
                h(
                  "span",
                  { class: `badge ${done ? "badge-ok" : active ? "badge-warn" : "badge-err"}` },
                  done ? "Selesai" : active ? "Berlangsung" : "Terhenti"
                )
              )
            );
          })
        : h("tr", null, h("td", { colspan: "6", style: { textAlign: "center", padding: "20px" } }, "Belum ada aktivitas pengerjaan soal."))
    );

    mount(
      eventsHost,
      events.length
        ? events.slice(0, 25).map((ev) => {
            const kindLabel =
              ev.kind === "study_mode"
                ? "🎯 Mulai Mode"
                : ev.kind === "study_done"
                  ? "✅ Selesai Mode"
                  : ev.kind === "nilai_request"
                    ? "🙋 Request Nilai"
                    : ev.kind;
            return h(
              "div",
              { class: "record-item" },
              h("strong", null, `[${kindLabel}] ${ev.detail || ""}`),
              h("span", { style: { fontSize: "0.75rem", color: "var(--ink-500)" } }, `${ev.name || ""} • ${relativeAgo(ev.created_at)}`)
            );
          })
        : h("p", { style: { fontSize: "0.85rem", color: "var(--ink-500)" } }, "Log aktivitas kosong.")
    );
  };

  const refreshData = async () => {
    try {
      const snap = await getLiveActivity();
      presence = snap.presence;
      quizProgress = snap.quizProgress || [];
      events = snap.events;
      paintTables();
    } catch (err) {
      notify(err.message || "Gagal mengambil data monitor.", true);
    }
  };

  refreshData();
  const unsubscribe = watchLiveActivity(() => refreshData());
  const interval = setInterval(paintTables, 30_000);

  return () => {
    unsubscribe();
    clearInterval(interval);
  };
}

// ==================== PANEL 6: REQUEST NILAI PRIBADI ("MAUU!") ====================
export async function mountNilaiRequestsPanel(host, { classes = [] } = {}) {
  mount(host, renderSkeletons(2));

  let data = { total: 0, pending_count: 0, done_count: 0, items: [] };
  let searchQuery = "";
  let filterClass = "ALL";
  let filterStatus = "ALL";

  const classLabelBySlug = {};
  (classes || []).forEach((c) => {
    classLabelBySlug[c.slug] = c.name;
  });

  const kpiRow = h("div", { class: "kpi-row" });
  const tbody = h("tbody");

  const searchInput = h("input", {
    type: "search",
    class: "input",
    placeholder: "Cari nama siswa...",
    style: { flex: "1", minWidth: "180px" },
  });

  const classFilterEl = h(
    "select",
    { class: "select", style: { width: "auto", minWidth: "150px" } },
    h("option", { value: "ALL" }, "Semua Kelas"),
    (classes || []).map((c) => h("option", { value: c.slug }, c.name))
  );

  const statusFilterEl = h(
    "select",
    { class: "select", style: { width: "auto", minWidth: "145px" } },
    h("option", { value: "ALL" }, "Semua Status"),
    h("option", { value: "pending" }, "Menunggu Dibuat"),
    h("option", { value: "done" }, "Sudah Selesai")
  );

  const fmtTime = (iso) => {
    if (!iso) return "-";
    try {
      return new Date(iso).toLocaleString("id-ID", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return String(iso);
    }
  };

  const getFiltered = () => {
    const q = searchQuery.trim().toLowerCase();
    return (data.items || []).filter((item) => {
      if (filterClass !== "ALL" && item.class_slug !== filterClass) return false;
      if (filterStatus !== "ALL" && item.status !== filterStatus) return false;
      if (q) {
        const hay = `${item.name || ""} ${item.class_name || ""} ${item.class_slug || ""} ${item.user_id || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  };

  const paintView = () => {
    mount(
      kpiRow,
      h("div", { class: "kpi-box" }, h("div", { class: "kpi-val" }, String(data.total || 0)), h("div", { class: "kpi-lbl" }, "Total Pencet Mauu")),
      h("div", { class: "kpi-box" }, h("div", { class: "kpi-val" }, String(data.pending_count || 0)), h("div", { class: "kpi-lbl" }, "Menunggu Dibuat")),
      h("div", { class: "kpi-box" }, h("div", { class: "kpi-val" }, String(data.done_count || 0)), h("div", { class: "kpi-lbl" }, "Sudah Selesai"))
    );

    const rows = getFiltered();
    mount(
      tbody,
      rows.length
        ? rows.map((r, idx) => {
            const isDone = r.status === "done";
            const clsName = r.class_name || classLabelBySlug[r.class_slug] || r.class_slug || "-";
            return h(
              "tr",
              null,
              h("td", { class: "mono", style: { color: "var(--ink-500)", width: "36px" } }, String(idx + 1)),
              h(
                "td",
                null,
                h("strong", null, r.name || "-"),
                r.user_id
                  ? h("div", { class: "mono", style: { fontSize: "0.72rem", color: "var(--ink-500)" } }, `UID: ${r.user_id}`)
                  : h("div", { style: { fontSize: "0.72rem", color: "var(--ink-400)" } }, "Input manual (tamu)")
              ),
              h("td", null, h("span", { class: "badge badge-navy" }, clsName)),
              h("td", { class: "mono", style: { fontSize: "0.78rem", whiteSpace: "nowrap" } }, fmtTime(r.created_at)),
              h(
                "td",
                null,
                h(
                  "span",
                  { class: `badge ${isDone ? "badge-ok" : "badge-gold"}` },
                  isDone ? "Selesai" : "Menunggu"
                )
              ),
              h(
                "td",
                { style: { whiteSpace: "nowrap" } },
                h(
                  "div",
                  { style: { display: "inline-flex", gap: "6px" } },
                  h(
                    "button",
                    {
                      type: "button",
                      class: `btn btn-sm ${isDone ? "btn-outline" : "btn-gold"}`,
                      onClick: async () => {
                        const nextStatus = isDone ? "pending" : "done";
                        try {
                          await adminNilaiRequests("set_status", { id: r.id, status: nextStatus });
                          notify(
                            nextStatus === "done"
                              ? `${r.name} ditandai selesai — halaman nilai pribadinya kini otomatis terbuka!`
                              : `${r.name} dikembalikan ke status menunggu.`
                          );
                          await loadRequests();
                        } catch (err) {
                          notify(err.message || "Gagal memperbarui status.", true);
                        }
                      },
                    },
                    ic(isDone ? "fa-solid fa-rotate-left" : "fa-solid fa-check"),
                    isDone ? "Pending" : "Selesai"
                  ),
                  r.user_id
                    ? h(
                        "a",
                        {
                          class: "btn btn-sm btn-outline",
                          title: "Preview halaman nilai pribadi siswa ini",
                          href: pageUrl("nilai", { preview_uid: r.user_id }),
                        },
                        ic("fa-solid fa-eye")
                      )
                    : null,
                  h(
                    "button",
                    {
                      type: "button",
                      class: "btn btn-sm btn-danger",
                      title: "Hapus data request ini",
                      onClick: async () => {
                        try {
                          await adminNilaiRequests("delete", { id: r.id });
                          notify(`Request ${r.name} dihapus.`);
                          await loadRequests();
                        } catch (err) {
                          notify(err.message || "Gagal menghapus data.", true);
                        }
                      },
                    },
                    ic("fa-solid fa-trash-can")
                  )
                )
              )
            );
          })
        : h(
            "tr",
            null,
            h(
              "td",
              { colspan: "6", style: { textAlign: "center", padding: "24px", color: "var(--ink-500)" } },
              data.total === 0
                ? "Belum ada siswa yang pencet tombol Mauu di halaman Nilai."
                : "Tidak ada data yang cocok dengan filter."
            )
          )
    );
  };

  const loadRequests = async () => {
    try {
      data = await adminNilaiRequests("list");
      paintView();
    } catch (err) {
      mount(host, h("div", { class: "empty-box" }, err.message || "Gagal memuat daftar request nilai."));
    }
  };

  searchInput.addEventListener("input", () => {
    searchQuery = searchInput.value;
    paintView();
  });
  classFilterEl.addEventListener("change", () => {
    filterClass = classFilterEl.value;
    paintView();
  });
  statusFilterEl.addEventListener("change", () => {
    filterStatus = statusFilterEl.value;
    paintView();
  });

  mount(
    host,
    h(
      "div",
      { class: "fade-up" },
      kpiRow,
      h(
        "div",
        { class: "surface-card", style: { padding: "18px" } },
        h(
          "div",
          {
            style: {
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "10px",
              marginBottom: "14px",
            },
          },
          h(
            "div",
            null,
            h("h2", { style: { fontSize: "1.06rem", fontWeight: "800" } }, ic("fa-solid fa-hand-sparkles"), " Daftar Siswa yang Pencet \"Mauu!\""),
            h("p", { style: { fontSize: "0.8rem", color: "var(--ink-500)", marginTop: "2px" } }, "Klik \"Selesai\" agar halaman nilai pribadi siswa tersebut langsung terbuka otomatis saat mereka membuka #/nilai.")
          ),
          h(
            "div",
            { style: { display: "flex", gap: "8px", flexWrap: "wrap" } },
            h(
              "button",
              {
                type: "button",
                class: "btn btn-sm btn-outline",
                onClick: async () => {
                  const list = getFiltered();
                  if (!list.length) {
                    notify("Tidak ada daftar untuk disalin.", true);
                    return;
                  }
                  const text = list
                    .map((r, i) => `${i + 1}. ${r.name} (${r.class_name || r.class_slug || "-"}) [${r.status === "done" ? "Selesai" : "Menunggu"}]`)
                    .join("\n");
                  try {
                    await navigator.clipboard.writeText(text);
                    notify(`${list.length} nama berhasil disalin ke clipboard.`);
                  } catch {
                    notify("Gagal menyalin otomatis.", true);
                  }
                },
              },
              ic("fa-regular fa-copy"),
              "Salin Daftar"
            ),
            h(
              "button",
              {
                type: "button",
                class: "btn btn-sm btn-gold",
                onClick: () => loadRequests(),
              },
              ic("fa-solid fa-rotate"),
              "Refresh"
            )
          )
        ),
        h(
          "div",
          { style: { display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "14px" } },
          searchInput,
          classFilterEl,
          statusFilterEl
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
                h("th", null, "#"),
                h("th", null, "Nama Siswa"),
                h("th", null, "Kelas"),
                h("th", null, "Waktu"),
                h("th", null, "Status"),
                h("th", null, "Aksi")
              )
            ),
            tbody
          )
        )
      )
    )
  );

  await loadRequests();
}
