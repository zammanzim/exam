// ==========================================================================
// VIEW: QUIZ ARENA — Hub Mapel, Runner Ujian & Evaluasi Soal (SPA)
// ==========================================================================

import { promptIdentityOnce, renderAppShell, requireLoginForQuiz } from "../components/navbar.js?cb=72";
import { getClassBundle, getSubjectQuestions, recordQuizAttempt } from "../core/api.js?cb=72";
import {
  h,
  ic,
  isNoiseSlot,
  mount,
  renderSkeletons,
  rotateExamDays,
  slugNorm,
  typesetMath,
} from "../core/dom.js?cb=72";
import { ENV, pageUrl } from "../core/env.js?cb=72";
import { syncRouteParams } from "../core/router.js?cb=72";
import { QuizVault, StudentSession } from "../core/storage.js?cb=72";
import {
  getDeviceKey,
  initPageTelemetry,
  logQuizComplete,
  logQuizStart,
  logQuizStep,
} from "../core/telemetry.js?cb=72";

export async function mountQuizView({ root, query, signal }) {
  const savedProf = StudentSession.get();
  const classParam = query.get("id") || (savedProf && savedProf.slug) || ENV.DEFAULT_CLASS;
  const initialMapelSlug = (query.get("mapel") || "").toLowerCase();
  renderAppShell({ activePage: "quiz", classSlug: classParam });

  let bundle = null;
  let subjects = [];
  let currentSubj = null;
  let questions = [];
  let curIdx = 0;
  let answers = [];
  let autoAdvance = QuizVault.isAutoAdvance();
  let lastAnsweredIdx = -1;
  let countdownInterval = null;
  let countdownSec = 0;
  let screenState = "hub"; // hub | briefing | runner | report

  const stopTimer = () => {
    if (countdownInterval) {
      clearInterval(countdownInterval);
      countdownInterval = null;
    }
  };

  const syncUrlMapel = (slug) => {
    syncRouteParams({
      id: bundle.cls.slug,
      mapel: slug || null,
    });
  };

  // ---------- 1. HUB PILIH MAPEL ----------
  const showHubScreen = () => {
    stopTimer();
    lastAnsweredIdx = -1;
    screenState = "hub";
    syncUrlMapel(null);

    const orderedDays = rotateExamDays(bundle.exam_days);
    const sched = bundle.schedule || {};

    // Strip Jadwal Ringkas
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

    // Kelompokkan mapel per hari jadwal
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
              `${subjects.length} Mapel Siap • ${triedCount}/${subjects.length} Pernah Dicoba`
            ),
            h("h1", { class: "page-title" }, "Arena Latihan Soal ", h("mark", null, bundle.cls.name)),
            h(
              "p",
              { class: "page-desc" },
              "Pilih mata pelajaran sesuai jadwal ujianmu. Progres jawaban tersimpan otomatis di perangkat ini. (Catatan: soal disusun berbantuan AI dari kisi-kisi)."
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

                    const statusBadge = hasDraft
                      ? h("span", { class: "badge badge-warn" }, `Lanjutkan ${Math.min(draft.idx + 1, draft.total)}/${draft.total}`)
                      : best
                        ? h("span", { class: "badge badge-ok" }, `Rekor: ${best.score}%`)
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
                          best ? `Terbaik ${best.benar}/${best.total} benar` : `${s.count} butir pilihan ganda`
                        )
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

  // ---------- 2. BRIEFING SEBELUM MULAI ----------
  const showBriefingScreen = (slug) => {
    const subj = subjects.find((x) => x.slug.toLowerCase() === String(slug || "").toLowerCase());
    if (!subj) return showHubScreen();

    stopTimer();
    currentSubj = subj;
    screenState = "briefing";
    syncUrlMapel(subj.slug);

    const best = QuizVault.getBest(bundle.cls.slug, subj.slug);
    const draft = QuizVault.getDraft(bundle.cls.slug, subj.slug);
    const resumable =
      draft &&
      draft.total === subj.count &&
      draft.answers.some((a) => a !== null && a !== undefined);
    if (!resumable && draft) QuizVault.clearDraft(bundle.cls.slug, subj.slug);

    mount(
      root,
      h(
        "div",
        { class: "fade-up", style: { maxWidth: "560px", margin: "12px auto" } },
        h(
          "button",
          {
            type: "button",
            class: "btn btn-sm btn-outline",
            style: { marginBottom: "14px" },
            onClick: () => showHubScreen(),
          },
          ic("fa-solid fa-arrow-left"),
          "Daftar Mata Pelajaran"
        ),
        h(
          "div",
          { class: "surface-card", style: { textAlign: "center", padding: "32px 24px" } },
          h(
            "div",
            {
              class: "subj-icon",
              style: { width: "68px", height: "68px", fontSize: "1.7rem", borderRadius: "18px", margin: "0 auto 14px" },
            },
            ic(`fa-solid ${subj.icon || "fa-book"}`)
          ),
          h("span", { class: "badge badge-gold" }, bundle.cls.name),
          h("h1", { style: { fontSize: "1.6rem", fontWeight: "800", marginTop: "8px" } }, subj.name),
          h(
            "div",
            { class: "mono", style: { fontSize: "2.5rem", fontWeight: "800", color: "var(--gold-600)", margin: "10px 0 2px" } },
            String(subj.count)
          ),
          h("div", { style: { fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--ink-500)" } }, "Butir Soal Pilihan Ganda"),
          h(
            "p",
            { style: { fontSize: "0.88rem", color: "var(--ink-700)", marginTop: "14px" } },
            best
              ? `Skor terbaikmu saat ini: ${best.score}% (${best.benar}/${best.total} benar).`
              : "Kamu belum pernah mengerjakan paket soal ini di perangkat ini."
          ),
          h(
            "div",
            { style: { display: "flex", flexDirection: "column", gap: "10px", marginTop: "22px" } },
            h(
              "button",
              {
                type: "button",
                class: "btn btn-lg btn-gold",
                onClick: () => launchRunner(false),
              },
              ic("fa-solid fa-play"),
              resumable
                ? `Lanjutkan Soal ${Math.min(draft.idx + 1, draft.total)} dari ${draft.total}`
                : "Mulai Kerjakan Sekarang"
            ),
            resumable
              ? h(
                  "button",
                  {
                    type: "button",
                    class: "btn btn-outline",
                    onClick: () => launchRunner(true),
                  },
                  ic("fa-solid fa-rotate-left"),
                  "Ulangi dari Soal Nomor 1"
                )
              : null
          )
        )
      )
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // ---------- 3. RUNNER SOAL ----------
  const launchRunner = async (startFresh) => {
    if (!currentSubj) return;
    if (!requireLoginForQuiz(pageUrl("quiz", { id: bundle.cls.slug, mapel: currentSubj.slug }))) return;
    stopTimer();
    screenState = "runner";
    mount(root, renderSkeletons(2));

    try {
      questions = await getSubjectQuestions(currentSubj.slug, bundle.cls.id);
      if (signal.aborted) return;
    } catch (err) {
      if (signal.aborted) return;
      mount(root, h("div", { class: "empty-box" }, "Gagal mengambil soal.", h("br"), String(err.message || err)));
      return;
    }

    if (!questions.length) {
      mount(root, h("div", { class: "empty-box" }, "Paket soal masih kosong."));
      return;
    }

    if (!startFresh) {
      const draft = QuizVault.getDraft(bundle.cls.slug, currentSubj.slug);
      if (
        draft &&
        draft.total === questions.length &&
        draft.answers.some((a) => a !== null && a !== undefined)
      ) {
        curIdx = Math.max(0, Math.min(draft.idx, questions.length - 1));
        answers = questions.map((_, i) => (draft.answers[i] === undefined ? null : draft.answers[i]));
        logQuizStart(currentSubj.slug, questions.length, bundle.cls.slug);
        paintRunnerQuestion();
        return;
      }
    }

    QuizVault.clearDraft(bundle.cls.slug, currentSubj.slug);
    curIdx = 0;
    answers = new Array(questions.length).fill(null);
    logQuizStart(currentSubj.slug, questions.length, bundle.cls.slug);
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
          QuizVault.saveDraft(bundle.cls.slug, currentSubj.slug, {
            idx: curIdx,
            answers,
            total: questions.length,
          });
          paintRunnerQuestion();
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
    const q = questions[curIdx];
    const total = questions.length;
    const isLast = curIdx >= total - 1;
    const answered = isCurrentAnswered();
    const letters = ["A", "B", "C", "D", "E"];

    const explainEl = h("div", { class: "explain-callout", hidden: !(answered && q.explanation) });
    if (answered && q.explanation) {
      mount(explainEl, h("strong", null, "Pembahasan:"), h("br"), q.explanation);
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
        h("span", { style: { flex: "1" } }, optText)
      );
    });

    const paletteButtons = questions.map((qq, i) => {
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
            QuizVault.saveDraft(bundle.cls.slug, currentSubj.slug, { idx: curIdx, answers, total });
            paintRunnerQuestion();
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
            QuizVault.saveDraft(bundle.cls.slug, currentSubj.slug, { idx: curIdx, answers, total });
            paintRunnerQuestion();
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

    const selectOption = (pickedIdx) => {
      if (isCurrentAnswered()) return;
      answers[curIdx] = pickedIdx;
      lastAnsweredIdx = curIdx;
      QuizVault.saveDraft(bundle.cls.slug, currentSubj.slug, { idx: curIdx, answers, total });
      const answeredCount = answers.filter((a) => a !== null && a !== undefined).length;
      logQuizStep(currentSubj.slug, answeredCount, total, bundle.cls.slug);

      choiceNodes.forEach((btnNode, bi) => {
        btnNode.disabled = true;
        if (bi === q.answer) btnNode.classList.add("is-correct");
        else if (bi === pickedIdx) btnNode.classList.add("is-wrong");
        else btnNode.classList.add("is-dim");
      });

      if (q.explanation) {
        mount(explainEl, h("strong", null, "Pembahasan:"), h("br"), q.explanation);
        explainEl.hidden = false;
        typesetMath(explainEl);
      }

      if (paletteButtons[curIdx]) {
        paletteButtons[curIdx].className = `pal-num ${pickedIdx === q.answer ? "ok" : "bad"}`;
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
            { class: "runner-meta" },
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
            h("span", { class: "mono" }, `Soal ${String(curIdx + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`),
            autoToggleBtn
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
              h("p", { class: "question-stem" }, q.question),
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

  // ---------- 4. LAPORAN HASIL & FILTER EVALUASI ----------
  const showReportScreen = () => {
    stopTimer();
    lastAnsweredIdx = -1;
    screenState = "report";

    const total = questions.length;
    let benar = 0;
    let kosong = 0;
    questions.forEach((q, i) => {
      if (answers[i] === null || answers[i] === undefined) kosong++;
      else if (answers[i] === q.answer) benar++;
    });
    const salah = total - benar - kosong;
    const score = Math.round((benar / total) * 100);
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

    const headline =
      score === 100
        ? "Sempurna! Penguasaan Materi Sangat Matang 🏆"
        : score >= 80
          ? "Hasil Sangat Baik! Sedikit Lagi Sempurna 🔥"
          : score >= 65
            ? "Cukup Baik, Mari Perkuat Bagian yang Keliru 💪"
            : "Jangan Menyerah — Pelajari Pembahasan Lalu Coba Lagi 📚";

    let reviewFilter = "ALL"; // ALL | WRONG | RIGHT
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

      const items = questions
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
              h("span", null, h("strong", { class: "mono" }, `#${i + 1} `), q.question),
              h("span", { class: `badge ${ok ? "badge-ok" : "badge-err"}` }, ok ? "Benar" : "Keliru")
            ),
            h(
              "div",
              { class: "review-body" },
              h("div", null, "Jawabanmu: ", h("strong", null, opts[answers[i]] ?? "(Tidak dijawab)")),
              h("div", { style: { marginTop: "3px" } }, "Kunci Benar: ", h("strong", { style: { color: "var(--ok-700)" } }, opts[q.answer] ?? "-")),
              q.explanation
                ? h("p", { style: { marginTop: "8px", color: "var(--ink-500)" } }, q.explanation)
                : null
            )
          );
        })
      );
      typesetMath(reviewListEl);
    };

    paintReview();

    mount(
      root,
      h(
        "div",
        { class: "fade-up" },
        h(
          "div",
          { class: "result-banner" },
          h("span", { class: "eyebrow" }, `${currentSubj.name} • ${bundle.cls.name}`),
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
              { type: "button", class: "btn btn-gold", onClick: () => launchRunner(true) },
              ic("fa-solid fa-rotate-right"),
              "Coba Lagi"
            ),
            h(
              "button",
              { type: "button", class: "btn btn-primary", onClick: () => showHubScreen() },
              ic("fa-solid fa-layer-group"),
              "Pilih Mapel Lain"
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

  // ---------- KEYBOARD LISTENER ----------
  document.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = (e.target && e.target.tagName) || "";
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag)) return;
    const onBtn = document.activeElement && document.activeElement.tagName === "BUTTON";

    if (screenState === "runner") {
      const k = (e.key || "").toLowerCase();
      const mapA = ["a", "b", "c", "d", "e"];
      const mapN = ["1", "2", "3", "4", "5"];
      let idxPick = mapA.indexOf(k);
      if (idxPick === -1) idxPick = mapN.indexOf(k);
      if (idxPick !== -1) {
        const q = questions[curIdx];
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
    }
  }, { signal });

  // ---------- INITIAL LOAD ----------
  const applyQuizBundle = (nextBundle, isInitial = false) => {
    bundle = nextBundle;
    document.title = `Latihan Soal ${bundle.cls.name} • e-learniz`;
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
          requireLoginForQuiz(pageUrl("quiz", { id: bundle.cls.slug, mapel: initialMapelSlug }));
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

  try {
    const initialBundle = await getClassBundle(classParam, {
      onFresh: (fresh) => {
        if (!signal.aborted) applyQuizBundle(fresh, false);
      },
    });
    if (signal.aborted) return () => stopTimer();
    applyQuizBundle(initialBundle, true);
  } catch (err) {
    if (signal.aborted) return () => stopTimer();
    mount(root, h("div", { class: "empty-box" }, "Gagal memuat arena latihan soal.", h("br"), String(err.message || err)));
  }

  return () => stopTimer();
}
