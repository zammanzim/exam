// ==========================================================================
// VIEW: QUIZ ARENA — Hub Mapel, 6 Mode Belajar & Simulasi Ujian (SPA)
// ==========================================================================

import { notify } from "../components/dialog.js?cb=82";
import { promptIdentityOnce, renderAppShell, requireLoginForQuiz } from "../components/navbar.js?cb=82";
import { getClassBundle, getSubjectQuestions, recordQuizAttempt } from "../core/api.js?cb=82";
import {
  formatMs,
  h,
  hRich,
  ic,
  isNoiseSlot,
  mount,
  preloadMath,
  renderSkeletons,
  rotateExamDays,
  slugNorm,
  typesetMath,
} from "../core/dom.js?cb=82";
import { ENV, pageUrl } from "../core/env.js?cb=82";
import { syncRouteParams } from "../core/router.js?cb=82";
import { QuizVault, StudentSession, StudyVault } from "../core/storage.js?cb=82";
import {
  getDeviceKey,
  initPageTelemetry,
  logQuizComplete,
  logQuizStart,
  logQuizStep,
  logStudyModeStart,
} from "../core/telemetry.js?cb=82";
import {
  buildStarButton,
  mountExamBlitz,
  mountExamCloze,
  mountExamFlashcard,
  mountExamRecall,
  mountExamSpeedMatch,
} from "./study-modes.js?cb=82";

const VALID_MODES = new Set([
  "quiz",
  "quiz_fresh",
  "weak",
  "flash",
  "flash_weak",
  "cloze",
  "match",
  "recall",
  "blitz",
]);

export async function mountQuizView({ root, query, signal }) {
  const savedProf = StudentSession.get();
  const classParam = query.get("id") || (savedProf && savedProf.slug) || ENV.DEFAULT_CLASS;
  const initialMapelSlug = (query.get("mapel") || "").toLowerCase();
  const initialMode = (query.get("mode") || "").toLowerCase();
  renderAppShell({ activePage: "quiz", classSlug: classParam });

  let bundle = null;
  let subjects = [];
  let currentSubj = null;
  let questions = [];
  let activeDeck = [];
  let curIdx = 0;
  let answers = [];
  let currentFilterWeak = false;
  let autoAdvance = QuizVault.isAutoAdvance();
  let lastAnsweredIdx = -1;
  let countdownInterval = null;
  let countdownSec = 0;
  let screenState = "hub"; // hub | briefing | submode | runner | report
  let activeModeCleanup = null;
  const questionsCache = new Map();

  const stopTimer = () => {
    if (countdownInterval) {
      clearInterval(countdownInterval);
      countdownInterval = null;
    }
  };

  const cleanupSubMode = () => {
    stopTimer();
    if (typeof activeModeCleanup === "function") {
      try {
        activeModeCleanup();
      } catch {
        /* ignore */
      }
      activeModeCleanup = null;
    }
  };

  const syncUrlMapel = (slug, mode = null) => {
    syncRouteParams({
      id: bundle.cls.slug,
      mapel: slug || null,
      mode: mode || null,
    });
  };

  const matchTeacherForSubj = (subj) => {
    const teachers = (bundle && bundle.teachers) || [];
    const ns = slugNorm(subj.slug);
    const nn = slugNorm(subj.name);
    const hit =
      teachers.find((t) => slugNorm(t.slug) === ns || slugNorm(t.name) === nn) ||
      teachers.find((t) => {
        const ts = slugNorm(t.slug);
        const tn = slugNorm(t.name);
        return (ns.length >= 4 && ts.length >= 4 && (ts.includes(ns) || ns.includes(ts))) ||
          (nn.length >= 4 && tn.length >= 4 && (tn.includes(nn) || nn.includes(tn)));
      });
    return (hit && hit.teacher) || "";
  };

  const findKisiForSubj = (subj) => {
    const kisiList = (bundle && bundle.kisi) || [];
    const ns = slugNorm(subj.slug);
    const nn = slugNorm(subj.name);
    return (
      kisiList.find((k) => {
        const ks = slugNorm(k.subject);
        return (
          ks === ns ||
          ks === nn ||
          (ks.length >= 4 && nn.length >= 4 && (ks.includes(nn) || nn.includes(ks))) ||
          (ks.length >= 4 && ns.length >= 4 && (ks.includes(ns) || ns.includes(ks)))
        );
      }) || null
    );
  };

  const getPriorityIds = (subjSlug) => {
    const st = StudyVault.get(bundle.cls.slug, subjSlug);
    return new Set([...st.weak_ids, ...st.star_ids]);
  };

  const ensureSubjectQuestions = async (subj) => {
    const key = subj.slug.toLowerCase();
    if (questionsCache.has(key)) return questionsCache.get(key);
    const data = await getSubjectQuestions(subj.slug, bundle.cls.id);
    questionsCache.set(key, data);
    return data;
  };

  // ---------- 1. HUB PILIH MAPEL ----------
  const showHubScreen = () => {
    cleanupSubMode();
    lastAnsweredIdx = -1;
    screenState = "hub";
    syncUrlMapel(null, null);

    const orderedDays = rotateExamDays(bundle.exam_days);
    const sched = bundle.schedule || {};

    const stripCards = orderedDays
      .map((day, idx) => {
        const cleanSlots = (sched[day] || []).filter((s) => !isNoiseSlot(s.mapel));
        if (!cleanSlots.length) return null;
        return h(
          "div",
          { class: `mini-day-card${idx === 0 ? " today" : ""}` },
          h("strong", null, idx === 0 ? `★ ${day}` : day),
          h(
            "ul",
            null,
            cleanSlots.map((s) => h("li", null, s.mapel))
          )
        );
      })
      .filter(Boolean);

    const usedSlugs = new Set();
    const groups = [];
    orderedDays.forEach((day, dIdx) => {
      const daySlots = sched[day] || [];
      const matched = subjects.filter((s) => {
        const ns = slugNorm(s.slug);
        const nn = slugNorm(s.name);
        const ok = daySlots.some((r) => {
          const nm = slugNorm(r.mapel);
          return (ns && (ns.includes(nm) || nm.includes(ns))) || (nn && (nn.includes(nm) || nm.includes(nn)));
        });
        if (ok) usedSlugs.add(s.slug);
        return ok;
      });
      if (matched.length) groups.push({ title: day, isToday: dIdx === 0, items: matched });
    });

    const ungrouped = subjects.filter((s) => !usedSlugs.has(s.slug));
    if (ungrouped.length) groups.push({ title: "Mapel Lainnya", isToday: false, items: ungrouped });

    const triedCount = subjects.filter((s) => QuizVault.getBest(bundle.cls.slug, s.slug)).length;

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
            h(
              "span",
              { class: "eyebrow" },
              ic("fa-solid fa-bolt"),
              `${subjects.length} Mapel Siap • ${triedCount}/${subjects.length} Pernah Dicoba • 6 Mode Belajar`
            ),
            h("h1", { class: "page-title" }, "Arena Latihan & Hafalan ", h("mark", null, bundle.cls.name)),
            h(
              "p",
              { class: "page-desc" },
              "Pilih mata pelajaran untuk berlatih Pilihan Ganda, Flashcard 3D, Speed Match, Recall Tanpa Opsi, Blitz B/S, atau Sensor Catatan Cloze."
            )
          ),
          h(
            "div",
            { class: "intro-actions" },
            h(
              "a",
              { class: "btn btn-outline", href: pageUrl("kisi", { id: bundle.cls.slug }) },
              ic("fa-solid fa-book-open-reader"),
              "Baca Kisi-Kisi"
            )
          )
        ),
        stripCards.length ? h("div", { class: "strip-scroller" }, stripCards) : null,
        !subjects.length
          ? h("div", { class: "empty-box" }, "Belum ada paket soal aktif untuk kelas ini.")
          : groups.map((grp) =>
              h(
                "section",
                { class: "day-section" },
                h(
                  "div",
                  { class: "day-divider" },
                  h("h2", null, grp.title),
                  grp.isToday ? h("span", { class: "badge badge-gold" }, "Jadwal Utama") : null
                ),
                h(
                  "div",
                  { class: "subj-grid" },
                  grp.items.map((s) => {
                    const best = QuizVault.getBest(bundle.cls.slug, s.slug);
                    const draft = QuizVault.getDraft(bundle.cls.slug, s.slug);
                    const hasDraft =
                      draft &&
                      draft.total === s.count &&
                      draft.answers.some((a) => a !== null && a !== undefined);
                    const study = StudyVault.get(bundle.cls.slug, s.slug);
                    const prioCount = new Set([...study.weak_ids, ...study.star_ids]).size;

                    const statusBadge = hasDraft
                      ? h("span", { class: "badge badge-warn" }, `Lanjutkan ${Math.min(draft.idx + 1, draft.total)}/${draft.total}`)
                      : best
                        ? h("span", { class: "badge badge-ok" }, `Rekor PG: ${best.score}%`)
                        : h("span", { class: "badge badge-navy" }, `${s.count} Soal`);

                    return h(
                      "button",
                      {
                        type: "button",
                        class: "subj-tile",
                        onClick: () => {
                          const targetQuizUrl = pageUrl("quiz", { id: bundle.cls.slug, mapel: s.slug });
                          if (!requireLoginForQuiz(targetQuizUrl)) return;
                          showBriefingScreen(s.slug);
                        },
                      },
                      h(
                        "div",
                        { class: "subj-tile-top" },
                        h("span", { class: "subj-icon" }, ic(`fa-solid ${s.icon || "fa-book"}`)),
                        statusBadge
                      ),
                      h(
                        "div",
                        null,
                        h("h3", null, s.name),
                        h(
                          "small",
                          { style: { color: "var(--ink-500)", fontSize: "0.78rem" } },
                          best
                            ? `PG ${best.benar}/${best.total} • Hafal ${study.flash_ids.length}/${s.count}`
                            : study.flash_ids.length
                              ? `Hafal ${study.flash_ids.length}/${s.count} kartu`
                              : `${s.count} soal • 6 mode interaktif`
                        ),
                        prioCount
                          ? h(
                              "div",
                              { style: { color: "var(--err-700)", fontSize: "0.73rem", fontWeight: "700", marginTop: "2px" } },
                              `🎯 ${prioCount} soal prioritas`
                            )
                          : null
                      )
                    );
                  })
                )
              )
            )
      )
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // ---------- 2. SUBJECT STUDY HUB (6 MODE BELAJAR + PRIORITAS) ----------
  const showBriefingScreen = (slug) => {
    const subj = subjects.find((x) => x.slug.toLowerCase() === String(slug || "").toLowerCase());
    if (!subj) return showHubScreen();

    cleanupSubMode();
    currentSubj = subj;
    screenState = "briefing";
    syncUrlMapel(subj.slug, null);

    const best = QuizVault.getBest(bundle.cls.slug, subj.slug);
    const draft = QuizVault.getDraft(bundle.cls.slug, subj.slug);
    const resumable =
      draft &&
      draft.total === subj.count &&
      draft.answers.some((a) => a !== null && a !== undefined);
    if (!resumable && draft) QuizVault.clearDraft(bundle.cls.slug, subj.slug);

    const study = StudyVault.get(bundle.cls.slug, subj.slug);
    const prioCount = getPriorityIds(subj.slug).size;
    const teacher = matchTeacherForSubj(subj);
    const kisiItem = findKisiForSubj(subj);

    const modeCards = [
      {
        key: "quiz",
        featured: true,
        icon: "fa-list-check",
        badge: resumable
          ? `Lanjut #${Math.min(draft.idx + 1, draft.total)}/${draft.total}`
          : best
            ? `Rekor: ${best.score}%`
            : `${subj.count} Soal`,
        title: "Simulasi Pilihan Ganda",
        desc: "Uji kemampuan lengkap A–E dengan pembahasan instan, Auto 5d, matriks nomor, dan pencatatan skor resmi.",
        cta: resumable ? "Lanjutkan Simulasi" : "Mulai Simulasi PG",
      },
      {
        key: "flash",
        featured: false,
        icon: "fa-layer-group",
        badge: `Hafal ${study.flash_ids.length}/${subj.count}`,
        title: "Flashcard 3D",
        desc: "Kartu bolak-balik pertanyaan ↔ jawaban. Kartu yang masih lupa otomatis berputar lagi sampai hafal.",
        cta: "Buka Flashcard",
      },
      {
        key: "cloze",
        featured: false,
        icon: "fa-highlighter",
        badge: kisiItem && kisiItem.content ? "Dari Kisi-Kisi" : "Auto Rangkuman",
        title: "Catatan Sensor (Cloze)",
        desc: "Kata kunci penting pada materi disensor jadi kotak kuning—ketuk untuk mengetes ingatan konsep.",
        cta: "Latih Cloze",
      },
      {
        key: "match",
        featured: false,
        icon: "fa-stopwatch",
        badge: study.match_ms !== null ? `Rekor: ${formatMs(study.match_ms)}` : "Time Attack",
        title: "Speed Match",
        desc: "Jodohkan cepat 6 pertanyaan dan 6 jawaban acak. Salah pasangan kena penalti +1.5 detik.",
        cta: "Main Speed Match",
      },
      {
        key: "recall",
        featured: false,
        icon: "fa-brain",
        badge: study.recall_best !== null ? `Terbaik: ${study.recall_best}%` : "Tanpa Opsi",
        title: "Recall Tanpa Opsi",
        desc: "Tebak jawaban tanpa melihat pilihan A–E! Dilengkapi Hint huruf awal, cek ketikan, & intip kunci.",
        cta: "Tes Ingatan",
      },
      {
        key: "blitz",
        featured: false,
        icon: "fa-fire",
        badge: `Streak: ${study.blitz_streak || 0}x`,
        title: "Blitz Benar / Salah",
        desc: "Pemanasan kilat tentukan klaim jawaban BENAR atau SALAH dengan batas waktu 12d/kartu.",
        cta: "Main Blitz",
      },
    ];

    mount(
      root,
      h(
        "div",
        { class: "fade-up study-hub-wrap" },
        h(
          "div",
          { style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", marginBottom: "14px", flexWrap: "wrap" } },
          h(
            "button",
            {
              type: "button",
              class: "btn btn-sm btn-outline",
              onClick: () => showHubScreen(),
            },
            ic("fa-solid fa-arrow-left"),
            "Daftar Mata Pelajaran"
          ),
          kisiItem
            ? h(
                "a",
                {
                  class: "btn btn-sm btn-subtle",
                  href: pageUrl("kisi", { id: bundle.cls.slug, materi: slugNorm(kisiItem.subject) }),
                },
                ic("fa-solid fa-book-open-reader"),
                "Baca Kisi-Kisi Lengkap"
              )
            : null
        ),
        h(
          "section",
          { class: "study-hub-banner" },
          h(
            "div",
            { class: "study-hub-left" },
            h("div", { class: "study-hub-icon" }, ic(`fa-solid ${subj.icon || "fa-book"}`)),
            h(
              "div",
              { style: { minWidth: "0" } },
              h("span", { class: "badge badge-gold" }, bundle.cls.name),
              h("h1", { style: { fontSize: "1.45rem", fontWeight: "800", marginTop: "6px" } }, subj.name),
              teacher
                ? h("div", { style: { fontSize: "0.82rem", color: "var(--ink-500)", marginTop: "2px" } }, `Pengampu: ${teacher}`)
                : null
            )
          ),
          h(
            "div",
            { class: "study-hub-stats" },
            h("span", { class: "badge badge-navy" }, `${subj.count} Soal`),
            best ? h("span", { class: "badge badge-ok" }, `PG ${best.score}%`) : null,
            study.flash_ids.length ? h("span", { class: "badge badge-gold" }, `Hafal ${study.flash_ids.length}/${subj.count}`) : null,
            study.match_ms !== null ? h("span", { class: "badge badge-navy mono" }, `Match ${formatMs(study.match_ms)}`) : null
          )
        ),
        prioCount > 0
          ? h(
              "section",
              { class: "priority-banner" },
              h(
                "div",
                null,
                h("span", { class: "badge badge-err", style: { marginBottom: "5px" } }, `🎯 ${prioCount} SOAL RAWAN SALAH & ⭐`),
                h(
                  "div",
                  { style: { fontSize: "0.86rem", fontWeight: "700", color: "var(--navy-950)" } },
                  "Ulangi khusus soal yang pernah salah atau kamu tandai bintang agar benar-benar hafal."
                )
              ),
              h(
                "div",
                { style: { display: "flex", gap: "8px", flexWrap: "wrap" } },
                h(
                  "button",
                  { type: "button", class: "btn btn-sm btn-danger", onClick: () => openSubjectMode(subj.slug, "weak") },
                  ic("fa-solid fa-crosshairs"),
                  `Drill PG (${prioCount})`
                ),
                h(
                  "button",
                  { type: "button", class: "btn btn-sm btn-gold", onClick: () => openSubjectMode(subj.slug, "flash_weak") },
                  ic("fa-solid fa-layer-group"),
                  "Flashcard Prioritas"
                ),
                h(
                  "button",
                  {
                    type: "button",
                    class: "btn btn-sm btn-outline",
                    title: "Kosongkan daftar prioritas",
                    onClick: () => {
                      StudyVault.clearPriority(bundle.cls.slug, subj.slug);
                      notify("Daftar soal prioritas dibersihkan.");
                      showBriefingScreen(subj.slug);
                    },
                  },
                  ic("fa-solid fa-broom")
                )
              )
            )
          : null,
        h(
          "div",
          { class: "study-modes-grid" },
          modeCards.map((m) =>
            h(
              "button",
              {
                type: "button",
                class: `study-mode-card${m.featured ? " is-featured" : ""}`,
                onClick: () => openSubjectMode(subj.slug, m.key),
              },
              h(
                "div",
                null,
                h(
                  "div",
                  { class: "study-mode-top" },
                  h("span", { class: "study-mode-ico" }, ic(`fa-solid ${m.icon}`)),
                  h("span", { class: "badge badge-navy" }, m.badge)
                ),
                h("h3", null, m.title),
                h("p", null, m.desc)
              ),
              h("div", { class: "study-mode-foot" }, h("span", null, m.cta), ic("fa-solid fa-arrow-right"))
            )
          )
        )
      )
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // ---------- DISPATCHER 6 MODE ----------
  const openSubjectMode = async (slug, modeKey) => {
    const subj = subjects.find((x) => x.slug.toLowerCase() === String(slug || "").toLowerCase());
    if (!subj) return showHubScreen();

    const targetUrl = pageUrl("quiz", { id: bundle.cls.slug, mapel: subj.slug, mode: modeKey });
    if (!requireLoginForQuiz(targetUrl)) return;

    cleanupSubMode();
    currentSubj = subj;
    screenState = "submode";
    syncUrlMapel(subj.slug, modeKey);
    mount(root, renderSkeletons(2));

    try {
      questions = await ensureSubjectQuestions(subj);
      if (signal.aborted) return;
    } catch (err) {
      if (signal.aborted) return;
      mount(root, h("div", { class: "empty-box" }, "Gagal mengambil soal.", h("br"), String(err.message || err)));
      return;
    }

    if (!questions.length && modeKey !== "cloze") {
      mount(root, h("div", { class: "empty-box" }, "Paket soal masih kosong."));
      return;
    }

    const backToMenu = () => showBriefingScreen(subj.slug);

    if (modeKey === "flash" || modeKey === "flash_weak") {
      activeModeCleanup = mountExamFlashcard({
        host: root,
        cls: bundle.cls,
        subj,
        questions,
        filterWeakOnly: modeKey === "flash_weak",
        onExit: backToMenu,
      });
    } else if (modeKey === "cloze") {
      activeModeCleanup = mountExamCloze({
        host: root,
        cls: bundle.cls,
        subj,
        kisiItem: findKisiForSubj(subj),
        questions,
        onExit: backToMenu,
      });
    } else if (modeKey === "match") {
      activeModeCleanup = mountExamSpeedMatch({
        host: root,
        cls: bundle.cls,
        subj,
        questions,
        onExit: backToMenu,
      });
    } else if (modeKey === "recall") {
      activeModeCleanup = mountExamRecall({
        host: root,
        cls: bundle.cls,
        subj,
        questions,
        onExit: backToMenu,
      });
    } else if (modeKey === "blitz") {
      activeModeCleanup = mountExamBlitz({
        host: root,
        cls: bundle.cls,
        subj,
        questions,
        onExit: backToMenu,
      });
    } else if (modeKey === "weak") {
      launchRunner(true, true);
    } else if (modeKey === "quiz_fresh") {
      launchRunner(true, false);
    } else {
      launchRunner(false, false);
    }
  };

  // ---------- 3. RUNNER SIMULASI PILIHAN GANDA & DRILL PRIORITAS ----------
  const launchRunner = async (startFresh, filterWeakOnly = false) => {
    if (!currentSubj) return;
    if (!requireLoginForQuiz(pageUrl("quiz", { id: bundle.cls.slug, mapel: currentSubj.slug }))) return;
    cleanupSubMode();
    currentFilterWeak = filterWeakOnly;
    screenState = "runner";

    if (!questions.length) {
      mount(root, renderSkeletons(2));
      try {
        questions = await ensureSubjectQuestions(currentSubj);
        if (signal.aborted) return;
      } catch (err) {
        if (signal.aborted) return;
        mount(root, h("div", { class: "empty-box" }, "Gagal mengambil soal.", h("br"), String(err.message || err)));
        return;
      }
    }

    const prioSet = getPriorityIds(currentSubj.slug);
    activeDeck = filterWeakOnly
      ? questions.filter((q) => prioSet.has(Number(q.id)))
      : questions;

    if (!activeDeck.length) {
      mount(
        root,
        h(
          "div",
          { class: "empty-box" },
          filterWeakOnly ? "Tidak ada soal salah / ⭐ untuk di-drill." : "Paket soal masih kosong.",
          h("br"),
          h(
            "button",
            {
              type: "button",
              class: "btn btn-outline",
              style: { marginTop: "12px" },
              onClick: () => showBriefingScreen(currentSubj.slug),
            },
            "Kembali ke Menu Belajar"
          )
        )
      );
      return;
    }

    if (!filterWeakOnly && !startFresh) {
      const draft = QuizVault.getDraft(bundle.cls.slug, currentSubj.slug);
      if (
        draft &&
        draft.total === activeDeck.length &&
        draft.answers.some((a) => a !== null && a !== undefined)
      ) {
        answers = activeDeck.map((_, i) => (draft.answers[i] === undefined ? null : draft.answers[i]));
        let resumeIdx = Math.max(0, Math.min(draft.idx, activeDeck.length - 1));
        if (answers[resumeIdx] !== null && answers[resumeIdx] !== undefined) {
          const firstUnanswered = answers.findIndex((a) => a === null || a === undefined);
          if (firstUnanswered !== -1) {
            resumeIdx = firstUnanswered;
          } else {
            resumeIdx = 0;
            answers = new Array(activeDeck.length).fill(null);
            QuizVault.clearDraft(bundle.cls.slug, currentSubj.slug);
          }
        }
        curIdx = resumeIdx;
        logQuizStart(currentSubj.slug, activeDeck.length, bundle.cls.slug);
        paintRunnerQuestion();
        return;
      }
    }

    if (!filterWeakOnly) {
      QuizVault.clearDraft(bundle.cls.slug, currentSubj.slug);
      logQuizStart(currentSubj.slug, activeDeck.length, bundle.cls.slug);
    } else {
      logStudyModeStart("Drill Prioritas", currentSubj.name, bundle.cls.slug);
    }

    curIdx = 0;
    answers = new Array(activeDeck.length).fill(null);
    paintRunnerQuestion();
  };

  const isCurrentAnswered = () => answers[curIdx] !== null && answers[curIdx] !== undefined;

  const beginCountdown = (nextBtn, isLastQuestion) => {
    stopTimer();
    countdownSec = 5;
    const step = () => {
      if (screenState !== "runner" || !document.body.contains(nextBtn)) {
        stopTimer();
        return;
      }
      if (countdownSec <= 0) {
        stopTimer();
        lastAnsweredIdx = -1;
        if (isLastQuestion) showReportScreen();
        else {
          curIdx++;
          paintRunnerQuestion();
          if (!currentFilterWeak) {
            QuizVault.saveDraft(bundle.cls.slug, currentSubj.slug, {
              idx: curIdx,
              answers,
              total: activeDeck.length,
            });
          }
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
        return;
      }
      mount(
        nextBtn,
        isLastQuestion ? `Selesai (${countdownSec}d) ` : `Berikutnya (${countdownSec}d) `,
        ic(isLastQuestion ? "fa-solid fa-flag-checkered" : "fa-solid fa-arrow-right")
      );
      countdownSec--;
    };
    step();
    countdownInterval = setInterval(step, 1000);
  };

  const paintRunnerQuestion = () => {
    stopTimer();
    const q = activeDeck[curIdx];
    const total = activeDeck.length;
    const isLast = curIdx >= total - 1;
    const answered = isCurrentAnswered();
    const letters = ["A", "B", "C", "D", "E"];

    const explainEl = h("div", { class: "explain-callout", hidden: !(answered && q.explanation) });
    if (answered && q.explanation) {
      mount(explainEl, h("strong", null, "Pembahasan:"), h("br"), hRich("span", null, q.explanation));
    }

    const choiceNodes = (q.options || []).map((optText, i) => {
      let cls = "choice-btn";
      if (answered) {
        if (i === q.answer) cls += " is-correct";
        else if (i === answers[curIdx]) cls += " is-wrong";
        else cls += " is-dim";
      }
      return h(
        "button",
        {
          type: "button",
          class: cls,
          disabled: answered,
          onClick: () => selectOption(i),
        },
        h("span", { class: "choice-key" }, letters[i] || String(i + 1)),
        hRich("span", { style: { flex: "1" } }, optText)
      );
    });

    const paletteButtons = activeDeck.map((qq, i) => {
      let cls = "pal-num";
      if (i === curIdx) cls += " current";
      else if (answers[i] !== null && answers[i] !== undefined) {
        cls += answers[i] === qq.answer ? " ok" : " bad";
      }
      return h(
        "button",
        {
          type: "button",
          class: cls,
          onClick: () => {
            lastAnsweredIdx = -1;
            curIdx = i;
            paintRunnerQuestion();
            if (!currentFilterWeak) {
              QuizVault.saveDraft(bundle.cls.slug, currentSubj.slug, { idx: curIdx, answers, total });
            }
            window.scrollTo({ top: 0, behavior: "smooth" });
          },
        },
        String(i + 1)
      );
    });

    const nextBtn = h(
      "button",
      {
        type: "button",
        class: isLast ? "btn btn-gold" : "btn btn-primary",
        onClick: () => {
          lastAnsweredIdx = -1;
          if (isLast) showReportScreen();
          else {
            curIdx++;
            paintRunnerQuestion();
            if (!currentFilterWeak) {
              QuizVault.saveDraft(bundle.cls.slug, currentSubj.slug, { idx: curIdx, answers, total });
            }
            window.scrollTo({ top: 0, behavior: "smooth" });
          }
        },
      },
      isLast ? "Lihat Hasil " : "Berikutnya ",
      ic(isLast ? "fa-solid fa-flag-checkered" : "fa-solid fa-arrow-right")
    );

    const autoToggleBtn = h(
      "button",
      {
        type: "button",
        class: `btn btn-sm ${autoAdvance ? "btn-gold" : "btn-outline"}`,
        title: "Pindah soal otomatis 5 detik setelah menjawab",
        onClick: () => {
          autoAdvance = !autoAdvance;
          QuizVault.setAutoAdvance(autoAdvance);
          stopTimer();
          autoToggleBtn.className = `btn btn-sm ${autoAdvance ? "btn-gold" : "btn-outline"}`;
          mount(autoToggleBtn, ic("fa-solid fa-bolt"), autoAdvance ? "Auto 5d: ON" : "Auto 5d: OFF");
          mount(
            nextBtn,
            isLast ? "Lihat Hasil " : "Berikutnya ",
            ic(isLast ? "fa-solid fa-flag-checkered" : "fa-solid fa-arrow-right")
          );
          if (autoAdvance && isCurrentAnswered() && curIdx === lastAnsweredIdx) {
            beginCountdown(nextBtn, isLast);
          }
        },
      },
      ic("fa-solid fa-bolt"),
      autoAdvance ? "Auto 5d: ON" : "Auto 5d: OFF"
    );

    const resetBtn = h(
      "button",
      {
        type: "button",
        class: "btn btn-sm btn-outline",
        title: "Ulangi dari soal nomor 1",
        onClick: () => {
          stopTimer();
          lastAnsweredIdx = -1;
          curIdx = 0;
          answers = new Array(total).fill(null);
          if (!currentFilterWeak) QuizVault.clearDraft(bundle.cls.slug, currentSubj.slug);
          paintRunnerQuestion();
          notify("Diulang dari soal nomor 1!");
        },
      },
      ic("fa-solid fa-rotate-left"),
      "Ulang #1"
    );

    const selectOption = (pickedIdx) => {
      if (isCurrentAnswered()) return;
      answers[curIdx] = pickedIdx;
      lastAnsweredIdx = curIdx;

      const isOk = pickedIdx === q.answer;
      choiceNodes.forEach((btnNode, bi) => {
        btnNode.disabled = true;
        if (bi === q.answer) btnNode.classList.add("is-correct");
        else if (bi === pickedIdx) btnNode.classList.add("is-wrong");
        else btnNode.classList.add("is-dim");
      });

      if (q.explanation) {
        mount(explainEl, h("strong", null, "Pembahasan:"), h("br"), hRich("span", null, q.explanation));
        explainEl.hidden = false;
        typesetMath(explainEl);
      }

      if (paletteButtons[curIdx]) {
        paletteButtons[curIdx].className = `pal-num ${isOk ? "ok" : "bad"}`;
      }

      StudyVault.recordOutcome(bundle.cls.slug, currentSubj.slug, q.id, isOk, currentFilterWeak);
      if (!currentFilterWeak) {
        QuizVault.saveDraft(bundle.cls.slug, currentSubj.slug, { idx: curIdx, answers, total });
        const answeredCount = answers.filter((a) => a !== null && a !== undefined).length;
        logQuizStep(currentSubj.slug, answeredCount, total, bundle.cls.slug);
      }

      if (autoAdvance) beginCountdown(nextBtn, isLast);
    };

    root._selectOption = selectOption;
    root._triggerNext = () => nextBtn.click();

    mount(
      root,
      h(
        "div",
        { class: "fade-up" },
        h(
          "div",
          { class: "exam-runner-bar" },
          h(
            "div",
            { class: "runner-meta", style: { flexWrap: "wrap" } },
            h(
              "button",
              {
                type: "button",
                class: "btn btn-sm btn-subtle",
                onClick: () => showBriefingScreen(currentSubj.slug),
              },
              ic("fa-solid fa-arrow-left"),
              currentSubj.name
            ),
            h(
              "span",
              { class: "mono" },
              currentFilterWeak
                ? `Drill ${curIdx + 1}/${total}`
                : `Soal ${String(curIdx + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`
            ),
            h(
              "div",
              { style: { display: "flex", gap: "6px", alignItems: "center", flexWrap: "wrap" } },
              buildStarButton(bundle.cls.slug, currentSubj.slug, q.id),
              resetBtn,
              autoToggleBtn
            )
          ),
          h("div", { class: "progress-track" }, h("div", { class: "progress-fill", style: { width: `${((curIdx + 1) / total) * 100}%` } }))
        ),
        h(
          "div",
          { class: "runner-grid" },
          h(
            "div",
            null,
            h(
              "div",
              { class: "question-box" },
              hRich("p", { class: "question-stem" }, q.question),
              h("div", { class: "choices-stack" }, choiceNodes),
              explainEl,
              h(
                "div",
                { class: "runner-controls" },
                h(
                  "button",
                  {
                    type: "button",
                    class: "btn btn-outline",
                    disabled: curIdx === 0,
                    onClick: () => {
                      if (curIdx > 0) {
                        lastAnsweredIdx = -1;
                        curIdx--;
                        paintRunnerQuestion();
                      }
                    },
                  },
                  ic("fa-solid fa-arrow-left"),
                  "Sebelumnya"
                ),
                nextBtn
              )
            )
          ),
          h(
            "aside",
            { class: "surface-card palette-card" },
            h("div", { class: "field-label", style: { marginBottom: "4px" } }, "Lembar Nomor Soal"),
            h("div", { class: "palette-grid" }, paletteButtons)
          )
        )
      )
    );

    typesetMath(root);
  };

  // ---------- 4. LAPORAN HASIL & DRILL PRIORITAS ----------
  const showReportScreen = () => {
    stopTimer();
    lastAnsweredIdx = -1;
    screenState = "report";

    const total = activeDeck.length;
    let benar = 0;
    let kosong = 0;
    activeDeck.forEach((q, i) => {
      if (answers[i] === null || answers[i] === undefined) kosong++;
      else if (answers[i] === q.answer) benar++;
    });
    const salah = total - benar - kosong;
    const score = Math.round((benar / total) * 100);

    if (!currentFilterWeak) {
      const prof = StudentSession.get();
      const who = (prof && prof.name) || "";
      QuizVault.clearDraft(bundle.cls.slug, currentSubj.slug);
      QuizVault.saveBest(bundle.cls.slug, currentSubj.slug, score, benar, total);
      logQuizComplete(currentSubj.slug, score, benar, total, bundle.cls.slug);
      recordQuizAttempt({
        deviceKey: getDeviceKey(),
        name: who,
        classSlug: bundle.cls.slug,
        subject: currentSubj.slug,
        score,
        benar,
        total,
      });
    }

    const headline =
      score === 100
        ? "Sempurna! Penguasaan Materi Sangat Matang 🏆"
        : score >= 80
          ? "Hasil Sangat Baik! Sedikit Lagi Sempurna 🔥"
          : score >= 65
            ? "Cukup Baik, Mari Perkuat Bagian yang Keliru 💪"
            : "Jangan Menyerah — Pelajari Pembahasan Lalu Coba Lagi 📚";

    let reviewFilter = "ALL";
    const filterTabsEl = h("div", { class: "pill-bar", style: { marginBottom: "14px" } });
    const reviewListEl = h("div");

    const paintReview = () => {
      mount(
        filterTabsEl,
        [
          { key: "ALL", label: `Semua Soal (${total})` },
          { key: "WRONG", label: `Perlu Evaluasi (${salah + kosong})` },
          { key: "RIGHT", label: `Sudah Benar (${benar})` },
        ].map((f) =>
          h(
            "button",
            {
              type: "button",
              class: `pill-tab${reviewFilter === f.key ? " active" : ""}`,
              onClick: () => {
                reviewFilter = f.key;
                paintReview();
              },
            },
            f.label
          )
        )
      );

      const items = activeDeck
        .map((q, i) => ({ q, i, ok: answers[i] === q.answer }))
        .filter((entry) => {
          if (reviewFilter === "WRONG") return !entry.ok;
          if (reviewFilter === "RIGHT") return entry.ok;
          return true;
        });

      if (!items.length) {
        mount(reviewListEl, h("div", { class: "empty-box" }, "Tidak ada butir soal pada kategori ini."));
        return;
      }

      mount(
        reviewListEl,
        items.map(({ q, i, ok }) => {
          const opts = q.options || [];
          return h(
            "details",
            { class: `review-item ${ok ? "ok" : "bad"}`, open: reviewFilter === "WRONG" },
            h(
              "summary",
              null,
              h("span", null, h("strong", { class: "mono" }, `#${i + 1} `), hRich("span", null, q.question)),
              h("span", { class: `badge ${ok ? "badge-ok" : "badge-err"}` }, ok ? "Benar" : "Keliru")
            ),
            h(
              "div",
              { class: "review-body" },
              h("div", null, "Jawabanmu: ", hRich("strong", null, opts[answers[i]] ?? "(Tidak dijawab)")),
              h("div", { style: { marginTop: "3px" } }, "Kunci Benar: ", hRich("strong", { style: { color: "var(--ok-700)" } }, opts[q.answer] ?? "-")),
              q.explanation ? hRich("p", { style: { marginTop: "8px", color: "var(--ink-500)" } }, q.explanation) : null
            )
          );
        })
      );
      typesetMath(reviewListEl);
    };

    paintReview();
    const prioCount = getPriorityIds(currentSubj.slug).size;

    mount(
      root,
      h(
        "div",
        { class: "fade-up" },
        h(
          "div",
          { class: "result-banner" },
          h("span", { class: "eyebrow" }, `${currentSubj.name} • ${bundle.cls.name}${currentFilterWeak ? " • Drill Prioritas" : ""}`),
          h("div", { class: "result-score-big" }, String(score)),
          h("h2", { style: { fontSize: "1.12rem", fontWeight: "800" } }, headline),
          h(
            "div",
            { style: { display: "flex", gap: "8px", justifyContent: "center", flexWrap: "wrap", marginTop: "12px" } },
            h("span", { class: "badge badge-ok" }, `${benar} Benar`),
            h("span", { class: "badge badge-err" }, `${salah} Salah`),
            kosong ? h("span", { class: "badge badge-warn" }, `${kosong} Kosong`) : null
          ),
          h(
            "div",
            { style: { display: "flex", gap: "10px", justifyContent: "center", flexWrap: "wrap", marginTop: "22px" } },
            h(
              "button",
              { type: "button", class: "btn btn-gold", onClick: () => launchRunner(true, currentFilterWeak) },
              ic("fa-solid fa-rotate-right"),
              "Coba Lagi"
            ),
            prioCount > 0
              ? h(
                  "button",
                  { type: "button", class: "btn btn-danger", onClick: () => openSubjectMode(currentSubj.slug, "weak") },
                  ic("fa-solid fa-crosshairs"),
                  `Drill Soal Prioritas (${prioCount})`
                )
              : null,
            h(
              "button",
              { type: "button", class: "btn btn-primary", onClick: () => showBriefingScreen(currentSubj.slug) },
              ic("fa-solid fa-table-cells-large"),
              `Mode Belajar ${currentSubj.name}`
            ),
            h(
              "a",
              { class: "btn btn-outline", href: pageUrl("kisi", { id: bundle.cls.slug }) },
              ic("fa-solid fa-book-open-reader"),
              "Kembali ke Kisi-Kisi"
            )
          )
        ),
        h("div", { class: "sec-head" }, h("span", { class: "sec-title" }, ic("fa-solid fa-list-check"), "Evaluasi & Pembahasan")),
        filterTabsEl,
        reviewListEl
      )
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // ---------- KEYBOARD LISTENER (HANYA UNTUK PG RUNNER) ----------
  document.addEventListener("keydown", (e) => {
    if (screenState !== "runner") return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = (e.target && e.target.tagName) || "";
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag)) return;
    const onBtn = document.activeElement && document.activeElement.tagName === "BUTTON";

    const k = (e.key || "").toLowerCase();
    const mapA = ["a", "b", "c", "d", "e"];
    const mapN = ["1", "2", "3", "4", "5"];
    let idxPick = mapA.indexOf(k);
    if (idxPick === -1) idxPick = mapN.indexOf(k);
    if (idxPick !== -1) {
      const q = activeDeck[curIdx];
      if (q && q.options && idxPick < q.options.length && !isCurrentAnswered() && root._selectOption) {
        e.preventDefault();
        root._selectOption(idxPick);
      }
      return;
    }
    if (e.key === "Enter" && !onBtn && root._triggerNext) {
      e.preventDefault();
      root._triggerNext();
    } else if (e.key === "Escape") {
      e.preventDefault();
      if (curIdx > 0) {
        lastAnsweredIdx = -1;
        curIdx--;
        paintRunnerQuestion();
      } else if (currentSubj) {
        showBriefingScreen(currentSubj.slug);
      }
    }
  }, { signal });

  // ---------- INITIAL LOAD ----------
  const applyQuizBundle = (nextBundle, isInitial = false) => {
    bundle = nextBundle;
    document.title = `Latihan & Hafalan ${bundle.cls.name} • e-learniz`;
    renderAppShell({ activePage: "quiz", classSlug: bundle.cls.slug, className: bundle.cls.name });

    const counts = bundle.question_counts || {};
    subjects = (bundle.subjects || [])
      .filter((s) => counts[s.slug])
      .map((s) => ({ ...s, count: counts[s.slug] }));

    if (isInitial) {
      initPageTelemetry("quiz", bundle.cls.slug);
      promptIdentityOnce();
      if (initialMapelSlug && subjects.some((s) => s.slug.toLowerCase() === initialMapelSlug)) {
        if (!StudentSession.isLoggedIn()) {
          showHubScreen();
          requireLoginForQuiz(
            pageUrl("quiz", {
              id: bundle.cls.slug,
              mapel: initialMapelSlug,
              mode: VALID_MODES.has(initialMode) ? initialMode : null,
            })
          );
        } else if (VALID_MODES.has(initialMode)) {
          openSubjectMode(initialMapelSlug, initialMode);
        } else {
          showBriefingScreen(initialMapelSlug);
        }
      } else {
        showHubScreen();
      }
    } else if (screenState === "hub") {
      showHubScreen();
    }
  };

  preloadMath();
  try {
    const initialBundle = await getClassBundle(classParam, {
      onFresh: (fresh) => {
        if (!signal.aborted) applyQuizBundle(fresh, false);
      },
    });
    if (signal.aborted) return () => cleanupSubMode();
    applyQuizBundle(initialBundle, true);
  } catch (err) {
    if (signal.aborted) return () => cleanupSubMode();
    mount(root, h("div", { class: "empty-box" }, "Gagal memuat arena latihan soal.", h("br"), String(err.message || err)));
  }

  return () => cleanupSubMode();
}
