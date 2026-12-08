// ==========================================================================
// VIEW: KISI-KISI & JADWAL — Card Hub Mata Pelajaran & Halaman Baca Detail
// ==========================================================================

import { renderMediaAttachments } from "../components/lightbox.js?cb=88";
import { promptIdentityOnce, renderAppShell, requireLoginForQuiz } from "../components/navbar.js?cb=88";
import { getClassBundle } from "../core/api.js?cb=88";
import {
  cleanRichHTML,
  h,
  ic,
  mount,
  renderSkeletons,
  rotateExamDays,
  slugNorm,
  sortKisiBySchedule,
  typesetMath,
} from "../core/dom.js?cb=88";
import { ENV, pageUrl } from "../core/env.js?cb=88";
import { StudentSession } from "../core/storage.js?cb=88";
import { initPageTelemetry, logStudyModeStart } from "../core/telemetry.js?cb=88";
import { enhanceClozeContainer } from "./study-modes.js?cb=88";

function isSubjectMatch(a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  return a.length >= 4 && b.length >= 4 && (a.includes(b) || b.includes(a));
}

function pickSubjectIcon(subjectTitle, subjectsList = []) {
  const n = slugNorm(subjectTitle);
  const exactDb = (subjectsList || []).find(
    (s) => slugNorm(s.slug) === n || slugNorm(s.name) === n
  );
  const fromDb =
    exactDb ||
    (subjectsList || []).find(
      (s) => isSubjectMatch(slugNorm(s.slug), n) || isSubjectMatch(slugNorm(s.name), n)
    );
  if (fromDb && fromDb.icon) return `fa-solid ${fromDb.icon}`;

  if (n.includes("mtk") || n.includes("matematika")) return "fa-solid fa-square-root-variable";
  if (n.includes("pabp") || n.includes("agama") || n.includes("pai")) return "fa-solid fa-mosque";
  if (n.includes("pancasila") || n === "pp" || n.includes("ppkn")) return "fa-solid fa-scale-balanced";
  if (n.includes("inggris") || n.includes("bing")) return "fa-solid fa-earth-americas";
  if (n.includes("jepang")) return "fa-solid fa-torii-gate";
  if (n.includes("sunda")) return "fa-solid fa-scroll";
  if (n.includes("indonesia") || n.includes("bindo")) return "fa-solid fa-feather-pointed";
  if (n.includes("sejarah") || n.includes("sindo")) return "fa-solid fa-landmark";
  if (n.includes("pjok") || n.includes("olahraga")) return "fa-solid fa-person-running";
  if (n.includes("kik") || n.includes("wirausaha") || n.includes("pkwu")) return "fa-solid fa-store";
  if (n.includes("rpl") || n.includes("informatika") || n.includes("dasprog") || n.startsWith("kk")) {
    return "fa-solid fa-laptop-code";
  }
  if (n.includes("akuntansi") || n.includes("xiak")) return "fa-solid fa-calculator";
  if (n.includes("tsm") || n.includes("tkr") || n.includes("otomotif")) return "fa-solid fa-gears";
  if (n.includes("bisnis") || n.includes("ritel")) return "fa-solid fa-bag-shopping";
  return "fa-solid fa-book-open-reader";
}

export async function mountKisiView({ root, query, signal }) {
  const savedProfile = StudentSession.get();
  const initialClassParam = query.get("id") || (savedProfile && savedProfile.slug) || ENV.DEFAULT_CLASS;
  const materiParam = (query.get("materi") || "").trim();

  renderAppShell({ activePage: "kisi", classSlug: initialClassParam });

  let bundle = null;
  let selectedDayFilter = "ALL";
  let searchKeyword = "";
  let debounceTimer = null;

  const searchInput = h("input", {
    type: "search",
    class: "input",
    placeholder: "Cari mata pelajaran atau nama guru…",
    autocomplete: "off",
  });

  // Buat kunci URL yang rapi & unik untuk tiap item kisi-kisi
  const buildMateriKey = (item, allItems) => {
    const baseSlug = slugNorm(item.subject);
    if (!baseSlug) return String(item.id);
    const sameCount = (allItems || []).filter((x) => slugNorm(x.subject) === baseSlug).length;
    return sameCount > 1 ? `${item.id}-${baseSlug}` : baseSlug;
  };

  const findTargetMateri = (allItems, rawKey) => {
    if (!rawKey) return null;
    const normKey = slugNorm(rawKey);
    return (
      (allItems || []).find((k) => String(k.id) === rawKey) ||
      (allItems || []).find((k) => `${k.id}-${slugNorm(k.subject)}` === rawKey.toLowerCase()) ||
      (allItems || []).find((k) => slugNorm(k.subject) === normKey) ||
      null
    );
  };

  const matchQuizSlug = (subjectTitle) => {
    const qCounts = (bundle && bundle.question_counts) || {};
    const subjMap = {};
    ((bundle && bundle.subjects) || []).forEach((s) => {
      subjMap[s.slug] = s.name;
    });
    const n = slugNorm(subjectTitle);
    if (!n) return null;
    const slugs = Object.keys(qCounts);
    const exact = slugs.find(
      (s) => slugNorm(s) === n || slugNorm(subjMap[s]) === n
    );
    if (exact) return exact;
    return (
      slugs.find(
        (s) => isSubjectMatch(slugNorm(s), n) || isSubjectMatch(slugNorm(subjMap[s]), n)
      ) || null
    );
  };

  const matchTeacher = (subjectTitle) => {
    const teachers = (bundle && bundle.teachers) || [];
    const n = slugNorm(subjectTitle);
    if (!n) return "";
    const exact = teachers.find(
      (t) => slugNorm(t.slug) === n || slugNorm(t.name) === n
    );
    if (exact) return exact.teacher || "";
    const fuzzy = teachers.find(
      (t) => isSubjectMatch(slugNorm(t.slug), n) || isSubjectMatch(slugNorm(t.name), n)
    );
    return fuzzy ? fuzzy.teacher || "" : "";
  };

  const matchScheduleTime = (subjectTitle, dayName) => {
    const sched = (bundle && bundle.schedule) || {};
    const n = slugNorm(subjectTitle);
    if (!n) return "";
    const slots = (dayName && sched[dayName]) || [];
    const hit =
      slots.find((s) => slugNorm(s.mapel) === n) ||
      slots.find((s) => isSubjectMatch(slugNorm(s.mapel), n));
    return hit && hit.jam ? hit.jam : "";
  };

  // ==================== MODE 2: TAMPILAN BACA DETAIL KISI-KISI ====================
  const renderReaderMode = (targetItem, sortedAll) => {
    const cls = bundle.cls;
    document.title = `${targetItem.subject} • Kisi-Kisi ${cls.name}`;

    const teacher = matchTeacher(targetItem.subject);
    const jamUjian = matchScheduleTime(targetItem.subject, targetItem.day_name);
    const quizSlug = matchQuizSlug(targetItem.subject);
    const qCounts = bundle.question_counts || {};

    const curIdx = sortedAll.findIndex((x) => x.id === targetItem.id);
    const prevItem = curIdx > 0 ? sortedAll[curIdx - 1] : null;
    const nextItem = curIdx !== -1 && curIdx < sortedAll.length - 1 ? sortedAll[curIdx + 1] : null;

    const contentEl = targetItem.content
      ? h("div", { class: "sheet-content", unsafeHTML: cleanRichHTML(targetItem.content) })
      : !(targetItem.media && targetItem.media.length)
        ? h("p", { style: { color: "var(--ink-500)", marginTop: "12px" } }, "Detail teks kisi-kisi belum ditambahkan.")
        : null;

    const cloze = contentEl
      ? enhanceClozeContainer(contentEl, {
          initialMasked: query.get("cloze") === "1",
          onActivate: () => logStudyModeStart("Cloze Kisi", targetItem.subject, cls.slug),
        })
      : { barNode: null, chipCount: 0 };

    const readerNode = h(
      "div",
      { class: "kisi-reader-wrap fade-up" },
      h(
        "div",
        { class: "kisi-reader-bar" },
        h(
          "a",
          {
            class: "btn btn-sm btn-outline",
            href: pageUrl("kisi", { id: cls.slug }),
          },
          ic("fa-solid fa-arrow-left"),
          "Daftar Kisi-Kisi"
        ),
        h("span", { class: "badge badge-gold" }, ic("fa-solid fa-graduation-cap"), cls.name)
      ),
      h(
        "article",
        { class: "study-sheet reader-mode" },
        h(
          "div",
          { class: "sheet-meta" },
          h(
            "div",
            { style: { display: "flex", flexWrap: "wrap", gap: "6px" } },
            h("span", { class: "badge badge-navy" }, ic("fa-regular fa-calendar"), targetItem.day_name || "Umum"),
            jamUjian
              ? h("span", { class: "badge badge-navy mono" }, ic("fa-regular fa-clock"), jamUjian)
              : null
          ),
          teacher
            ? h("span", { class: "badge badge-gold" }, ic("fa-solid fa-chalkboard-user"), teacher)
            : null
        ),
        h("h1", { class: "reader-title" }, targetItem.subject),
        renderMediaAttachments(targetItem.media),
        cloze.chipCount > 0 ? cloze.barNode : null,
        contentEl,
        quizSlug
          ? h(
              "div",
              { class: "sheet-footer" },
              h(
                "span",
                { style: { fontSize: "0.82rem", color: "var(--ink-500)", fontWeight: "600" } },
                ic("fa-solid fa-circle-nodes"),
                ` Siap latihan? Tersedia ${qCounts[quizSlug]} butir soal`
              ),
              h(
                "div",
                { style: { display: "flex", gap: "8px", flexWrap: "wrap" } },
                h(
                  "a",
                  {
                    class: "btn btn-outline",
                    href: pageUrl("quiz", { id: cls.slug, mapel: quizSlug, mode: "flash" }),
                    onClick: (e) => {
                      const targetUrl = pageUrl("quiz", { id: cls.slug, mapel: quizSlug, mode: "flash" });
                      if (!requireLoginForQuiz(targetUrl)) {
                        e.preventDefault();
                        e.stopPropagation();
                      }
                    },
                  },
                  ic("fa-solid fa-layer-group"),
                  "Flashcard"
                ),
                h(
                  "a",
                  {
                    class: "btn btn-gold",
                    href: pageUrl("quiz", { id: cls.slug, mapel: quizSlug }),
                    onClick: (e) => {
                      const targetQuizUrl = pageUrl("quiz", { id: cls.slug, mapel: quizSlug });
                      if (!requireLoginForQuiz(targetQuizUrl)) {
                        e.preventDefault();
                        e.stopPropagation();
                      }
                    },
                  },
                  ic("fa-solid fa-play"),
                  "Pilih Mode Belajar / Soal →"
                )
              )
            )
          : null
      ),
      prevItem || nextItem
        ? h(
            "nav",
            { class: "kisi-pager", "aria-label": "Navigasi Materi Kisi-Kisi" },
            prevItem
              ? h(
                  "a",
                  {
                    class: "pager-card",
                    href: pageUrl("kisi", {
                      id: cls.slug,
                      materi: buildMateriKey(prevItem, sortedAll),
                    }),
                  },
                  h("small", null, "← Materi Sebelumnya"),
                  h("strong", null, prevItem.subject)
                )
              : h("div"),
            nextItem
              ? h(
                  "a",
                  {
                    class: "pager-card",
                    style: { textAlign: "right" },
                    href: pageUrl("kisi", {
                      id: cls.slug,
                      materi: buildMateriKey(nextItem, sortedAll),
                    }),
                  },
                  h("small", null, "Materi Berikutnya →"),
                  h("strong", null, nextItem.subject)
                )
              : null
          )
        : null
    );

    mount(root, readerNode);
    typesetMath(readerNode);
  };

  // ==================== MODE 1: HUB KARTU MATA PELAJARAN ====================
  const introHost = h("div");
  const railHost = h("aside", { class: "schedule-rail" }, renderSkeletons(2));
  const filterHost = h("div", { class: "pill-bar" });
  const cardsHost = h("div", null, renderSkeletons(3));

  const renderHubLayout = () => {
    mount(
      root,
      h(
        "div",
        { class: "fade-up" },
        introHost,
        h(
          "div",
          { class: "kisi-workspace" },
          railHost,
          h(
            "section",
            null,
            h(
              "div",
              { class: "kisi-toolbar" },
              h("div", { class: "search-box" }, ic("fa-solid fa-magnifying-glass"), searchInput),
              filterHost
            ),
            cardsHost
          )
        )
      )
    );
  };

  if (!materiParam) {
    renderHubLayout();
  }

  searchInput.addEventListener("input", () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      searchKeyword = searchInput.value.trim();
      if (bundle) paintSubjectCards();
    }, 140);
  });

  const paintScheduleRail = (orderedDays, sortedAll) => {
    const sched = bundle.schedule || {};
    const cls = bundle.cls;
    const daysWithSlots = orderedDays.filter((d) => Array.isArray(sched[d]) && sched[d].length > 0);

    const findMatchingKisi = (mapelName, dayName) => {
      const nm = slugNorm(mapelName);
      if (!nm) return null;
      return (
        sortedAll.find((k) => k.day_name === dayName && slugNorm(k.subject) === nm) ||
        sortedAll.find((k) => slugNorm(k.subject) === nm) ||
        null
      );
    };

    const nodes = [
      h(
        "div",
        { class: "sec-head", style: { marginTop: "0" } },
        h("span", { class: "sec-title" }, ic("fa-solid fa-clock"), "Jadwal Ujian")
      ),
    ];

    if (bundle.shared) {
      nodes.push(
        h(
          "div",
          { class: "notice-banner" },
          ic("fa-solid fa-circle-info"),
          h("span", null, "Menampilkan ", h("strong", null, "Jadwal Pusat (XI - RPL 2)"), " karena jadwal khusus kelas ini belum diisi.")
        )
      );
    }

    if (!daysWithSlots.length) {
      nodes.push(h("div", { class: "empty-box" }, "Jadwal ujian belum dipublikasikan oleh admin."));
      mount(railHost, nodes);
      return;
    }

    const renderDayScheduleCard = (day, isFocus) =>
      h(
        "div",
        { class: `sched-card${isFocus ? " is-focus" : ""}` },
        h(
          "div",
          { class: "sched-head" },
          h("span", null, day),
          isFocus ? h("span", { class: "badge badge-gold" }, "HARI UTAMA") : null
        ),
        h(
          "ul",
          { class: "sched-items" },
          (sched[day] || []).map((slot) => {
            const matchedKisi = findMatchingKisi(slot.mapel, day);
            return h(
              "li",
              { class: "sched-row" },
              slot.jam ? h("span", { class: "sched-time" }, slot.jam) : null,
              matchedKisi
                ? h(
                    "a",
                    {
                      class: "sched-subj",
                      href: pageUrl("kisi", {
                        id: cls.slug,
                        materi: buildMateriKey(matchedKisi, sortedAll),
                      }),
                    },
                    slot.mapel
                  )
                : h("span", { class: "sched-subj muted" }, slot.mapel),
              matchedKisi
                ? h("span", { style: { color: "var(--ok-500)" }, title: "Klik untuk baca kisi-kisi" }, ic("fa-solid fa-circle-check"))
                : null
            );
          })
        )
      );

    nodes.push(renderDayScheduleCard(daysWithSlots[0], true));

    if (daysWithSlots.length > 1) {
      const moreWrap = h(
        "div",
        { hidden: true },
        daysWithSlots.slice(1).map((d) => renderDayScheduleCard(d, false))
      );
      const toggleBtn = h(
        "button",
        {
          type: "button",
          class: "btn btn-outline",
          style: { width: "100%" },
          onClick: () => {
            const willShow = moreWrap.hidden;
            moreWrap.hidden = !willShow;
            mount(
              toggleBtn,
              ic(willShow ? "fa-solid fa-chevron-up" : "fa-solid fa-calendar-week"),
              willShow ? "Sembunyikan Hari Lain" : `Lihat Hari Lainnya (${daysWithSlots.length - 1} Hari)`
            );
          },
        },
        ic("fa-solid fa-calendar-week"),
        `Lihat Hari Lainnya (${daysWithSlots.length - 1} Hari)`
      );
      nodes.push(moreWrap, toggleBtn);
    }

    mount(railHost, nodes);
  };

  const paintDayFilterPills = (orderedDays) => {
    const allItems = bundle.kisi || [];
    const dayCounts = {};
    allItems.forEach((k) => {
      const d = k.day_name || "Lainnya";
      dayCounts[d] = (dayCounts[d] || 0) + 1;
    });

    const pills = [
      h(
        "button",
        {
          type: "button",
          class: `pill-tab${selectedDayFilter === "ALL" ? " active" : ""}`,
          onClick: () => {
            selectedDayFilter = "ALL";
            paintDayFilterPills(orderedDays);
            paintSubjectCards();
          },
        },
        `Semua Hari (${allItems.length})`
      ),
    ];

    orderedDays.forEach((day, idx) => {
      const cnt = dayCounts[day] || 0;
      pills.push(
        h(
          "button",
          {
            type: "button",
            class: `pill-tab${selectedDayFilter === day ? " active" : ""}${idx === 0 ? " today-pill" : ""}`,
            onClick: () => {
              selectedDayFilter = day;
              paintDayFilterPills(orderedDays);
              paintSubjectCards();
            },
          },
          idx === 0 ? `★ ${day} (${cnt})` : `${day} (${cnt})`
        )
      );
    });

    mount(filterHost, pills);
  };

  const paintSubjectCards = () => {
    const allItems = sortKisiBySchedule(bundle.kisi || [], bundle.schedule || {}, bundle.exam_days || []);
    if (!allItems.length) {
      mount(
        cardsHost,
        h(
          "div",
          { class: "empty-box" },
          ic("fa-solid fa-folder-open"),
          h("div", null, "Belum ada kisi-kisi materi untuk kelas ini. Silakan cek berkala!")
        )
      );
      return;
    }

    const qCounts = bundle.question_counts || {};
    const kw = slugNorm(searchKeyword);

    const list = allItems.filter((item) => {
      if (selectedDayFilter !== "ALL" && (item.day_name || "Lainnya") !== selectedDayFilter) {
        return false;
      }
      if (!kw) return true;
      const teacherName = matchTeacher(item.subject);
      const plain = `${item.subject || ""} ${teacherName} ${item.day_name || ""}`;
      return slugNorm(plain).includes(kw);
    });

    if (!list.length) {
      mount(
        cardsHost,
        h("div", { class: "empty-box" }, "Tidak ada kartu mata pelajaran yang cocok dengan pencarian/filter saat ini.")
      );
      return;
    }

    const orderedDays = rotateExamDays(bundle.exam_days);
    const validDays = new Set(bundle.exam_days || []);
    const byDay = {};
    const ungrouped = [];

    list.forEach((k) => {
      if (k.day_name && validDays.has(k.day_name)) {
        (byDay[k.day_name] = byDay[k.day_name] || []).push(k);
      } else {
        ungrouped.push(k);
      }
    });

    const buildHubCard = (k) => {
      const teacher = matchTeacher(k.subject);
      const jam = matchScheduleTime(k.subject, k.day_name);
      const quizSlug = matchQuizSlug(k.subject);
      const mediaCount = Array.isArray(k.media) ? k.media.filter((m) => m && m.path).length : 0;
      const iconCls = pickSubjectIcon(k.subject, bundle.subjects);

      const subtitle = teacher
        ? [ic("fa-solid fa-chalkboard-user"), teacher]
        : jam
          ? [ic("fa-regular fa-clock"), jam]
          : [ic("fa-regular fa-calendar"), k.day_name || "Materi Ujian"];

      return h(
        "a",
        {
          class: "kisi-hub-card",
          href: pageUrl("kisi", {
            id: bundle.cls.slug,
            materi: buildMateriKey(k, allItems),
          }),
        },
        h(
          "div",
          null,
          h(
            "div",
            { class: "kisi-card-top" },
            h("span", { class: "kisi-card-icon" }, ic(iconCls)),
            h(
              "div",
              { class: "kisi-card-badges" },
              mediaCount > 0
                ? h("span", { class: "badge badge-gold" }, ic("fa-solid fa-paperclip"), `${mediaCount}`)
                : null,
              quizSlug
                ? h("span", { class: "badge badge-ok" }, `${qCounts[quizSlug]} Soal`)
                : h("span", { class: "badge badge-navy" }, k.day_name || "Materi")
            )
          ),
          h(
            "div",
            { class: "kisi-card-body", style: { marginTop: "12px" } },
            h("h3", null, k.subject),
            h("div", { class: "kisi-card-sub" }, subtitle)
          )
        ),
        h(
          "div",
          { class: "kisi-card-cta" },
          h("span", null, "Buka Kisi-Kisi"),
          ic("fa-solid fa-arrow-right")
        )
      );
    };

    const sections = [];
    orderedDays.forEach((day, idx) => {
      const cards = byDay[day] || [];
      if (!cards.length) return;
      sections.push(
        h(
          "div",
          { class: "day-section" },
          h(
            "div",
            { class: "day-divider" },
            h("h2", null, day),
            idx === 0 ? h("span", { class: "badge badge-gold" }, "Fokus Hari Ini") : null
          ),
          h("div", { class: "kisi-cards-grid" }, cards.map(buildHubCard))
        )
      );
    });

    if (ungrouped.length) {
      sections.push(
        h(
          "div",
          { class: "day-section" },
          h("div", { class: "day-divider" }, h("h2", null, "Materi Tambahan")),
          h("div", { class: "kisi-cards-grid" }, ungrouped.map(buildHubCard))
        )
      );
    }

    mount(cardsHost, sections);
  };

  const paintAll = (data) => {
    bundle = data;
    const cls = bundle.cls;
    renderAppShell({ activePage: "kisi", classSlug: cls.slug, className: cls.name });

    const sortedAll = sortKisiBySchedule(bundle.kisi || [], bundle.schedule || {}, bundle.exam_days || []);
    const matchedMateri = findTargetMateri(sortedAll, materiParam);

    // Jika URL memiliki ?materi=..., tampilkan halaman baca detail kisi-kisi tersebut!
    if (matchedMateri) {
      renderReaderMode(matchedMateri, sortedAll);
      return;
    }

    // Jika ?materi=... tidak ditemukan atau kosong, pastikan layout Hub tampil
    if (!introHost.parentNode) {
      renderHubLayout();
    }

    document.title = `Kisi-Kisi ${cls.name} • e-learniz`;
    const orderedDays = rotateExamDays(bundle.exam_days);
    const focusDay = orderedDays[0] || "Senin";
    const totalKisi = sortedAll.length;

    mount(
      introHost,
      h(
        "section",
        { class: "page-intro" },
        h(
          "div",
          null,
          h(
            "span",
            { class: "eyebrow" },
            ic("fa-solid fa-calendar-check"),
            `Fokus Hari: ${focusDay} • ${totalKisi} Mapel`
          ),
          h("h1", { class: "page-title" }, "Jadwal & Kisi-Kisi ", h("mark", null, cls.name)),
          h(
            "p",
            { class: "page-desc" },
            "Pilih kartu mata pelajaran di bawah (atau klik mapel bertanda centang hijau pada jadwal) untuk membaca kisi-kisi lengkapnya."
          )
        ),
        h(
          "div",
          { class: "intro-actions" },
          h(
            "a",
            { class: "btn btn-gold", href: pageUrl("quiz", { id: cls.slug }) },
            ic("fa-solid fa-pen-ruler"),
            "Latihan Soal →"
          )
        )
      )
    );

    paintScheduleRail(orderedDays, sortedAll);
    paintDayFilterPills(orderedDays);
    paintSubjectCards();
  };

  try {
    const initialData = await getClassBundle(initialClassParam, {
      onFresh: (fresh) => {
        if (!signal.aborted) paintAll(fresh);
      },
    });
    if (signal.aborted) return () => clearTimeout(debounceTimer);
    paintAll(initialData);
    initPageTelemetry("kisi", initialData.cls.slug);
    promptIdentityOnce();
  } catch (err) {
    if (signal.aborted) return () => clearTimeout(debounceTimer);
    mount(
      root,
      h("div", { class: "empty-box" }, "Gagal memuat data kisi-kisi.", h("br"), String(err.message || err))
    );
  }

  return () => clearTimeout(debounceTimer);
}
