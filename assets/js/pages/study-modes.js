// ==========================================================================
// STUDY MODES — Mode Hafalan Interaktif & Cloze Kisi-Kisi (e-learniz)
// 1. Sensor Kata Kunci (Cloze) di Kisi-Kisi & Catatan
// 2. Flashcard 3D + Antrean Masih Lupa / Sudah Hafal
// 3. Speed Match (Pasangkan Cepat + Rekor Waktu)
// 4. Recall Tanpa Opsi (Hint Huruf + Ketik + Intip Kunci)
// 5. Blitz Benar / Salah + Combo Streak
// ==========================================================================

import { notify } from "../components/dialog.js?cb=87";
import {
  cleanRichHTML,
  formatMs,
  h,
  hRich,
  ic,
  mount,
  preloadMath,
  sanitizeRich,
  shuffleArray,
  typesetMath,
} from "../core/dom.js?cb=87";
import { StudyVault } from "../core/storage.js?cb=87";
import { logStudyModeFinish, logStudyModeStart } from "../core/telemetry.js?cb=87";

// ---------- HELPER BINTANG PRIORITAS ----------
export function buildStarButton(classSlug, subjSlug, qId, onChange = null) {
  const syncVisual = (btn) => {
    const starred = StudyVault.isStarred(classSlug, subjSlug, qId);
    btn.className = `star-btn${starred ? " is-starred" : ""}`;
    btn.title = starred
      ? "Hapus tanda bintang ⭐"
      : "Tandai soal ⭐ agar masuk Drill Prioritas";
    mount(btn, ic(starred ? "fa-solid fa-star" : "fa-regular fa-star"));
  };

  const btn = h("button", {
    type: "button",
    onClick: (e) => {
      e.stopPropagation();
      const nowStarred = StudyVault.toggleStar(classSlug, subjSlug, qId);
      syncVisual(btn);
      if (onChange) onChange(nowStarred);
    },
  });
  btn.syncVisual = () => syncVisual(btn);
  syncVisual(btn);
  return btn;
}

// ==========================================================================
// 1. SENSOR KATA KUNCI (CLOZE NOTES)
// ==========================================================================
export function enhanceClozeContainer(
  contentEl,
  { initialMasked = false, onActivate = null } = {}
) {
  const chips = [];
  if (contentEl) {
    contentEl.querySelectorAll("b:not(.no-cloze), strong:not(.no-cloze)").forEach((node) => {
      const txt = (node.textContent || "").trim();
      if (!txt) return;
      const chip = h("button", {
        type: "button",
        class: "cloze-chip",
        title: "Ketuk untuk tutup / buka kata kunci",
        unsafeHTML: node.innerHTML,
      });
      chip._masked = false;
      node.replaceWith(chip);
      chips.push(chip);
    });
    typesetMath(contentEl);
  }

  let sensorOn = Boolean(initialMasked);
  let activatedOnce = Boolean(initialMasked);
  const statusBadge = h("span", { class: "badge badge-navy" });
  const toggleBtn = h("button", { type: "button", class: "btn btn-sm btn-outline" });
  const closeAllBtn = h(
    "button",
    {
      type: "button",
      class: "btn btn-sm btn-outline",
      title: "Sensor semua kata kunci",
    },
    "Tutup Semua"
  );
  const openAllBtn = h(
    "button",
    {
      type: "button",
      class: "btn btn-sm btn-subtle",
      title: "Tampilkan semua kata kunci",
    },
    "Buka Semua"
  );

  const syncBarUI = () => {
    if (!chips.length) {
      statusBadge.textContent = "Mode Baca";
      return;
    }
    if (!sensorOn) {
      statusBadge.className = "badge badge-navy";
      statusBadge.textContent = `Mode Baca (${chips.length} poin kunci)`;
      toggleBtn.className = "btn btn-sm btn-primary";
      mount(toggleBtn, ic("fa-solid fa-eye-slash"), "Latih Hafalan (Sensor Kata Kunci)");
      closeAllBtn.hidden = true;
      openAllBtn.hidden = true;
    } else {
      const revealed = chips.filter((c) => !c._masked).length;
      statusBadge.className = "badge badge-gold";
      statusBadge.textContent = `Terbuka ${revealed}/${chips.length} Kata Kunci`;
      toggleBtn.className = "btn btn-sm btn-gold";
      mount(toggleBtn, ic("fa-solid fa-eye-slash"), "Sensor: ON");
      closeAllBtn.hidden = false;
      openAllBtn.hidden = false;
    }
  };

  const applyMaskAll = (masked) => {
    sensorOn = masked;
    if (sensorOn && !activatedOnce) {
      activatedOnce = true;
      if (typeof onActivate === "function") onActivate();
    }
    chips.forEach((chip) => {
      chip._masked = masked;
      chip.classList.toggle("is-masked", masked);
      chip.classList.toggle("is-revealed", false);
    });
    syncBarUI();
  };

  chips.forEach((chip) => {
    chip.addEventListener("click", () => {
      if (!sensorOn) return;
      chip._masked = !chip._masked;
      chip.classList.toggle("is-masked", chip._masked);
      chip.classList.toggle("is-revealed", !chip._masked);
      syncBarUI();
    });
  });

  toggleBtn.addEventListener("click", () => {
    applyMaskAll(!sensorOn);
  });

  closeAllBtn.addEventListener("click", () => {
    applyMaskAll(true);
  });

  openAllBtn.addEventListener("click", () => {
    if (!sensorOn) return;
    chips.forEach((chip) => {
      chip._masked = false;
      chip.classList.remove("is-masked");
      chip.classList.add("is-revealed");
    });
    syncBarUI();
  });

  if (initialMasked && chips.length) {
    applyMaskAll(true);
  } else {
    syncBarUI();
  }

  const barNode = h(
    "div",
    { class: "cloze-bar" },
    statusBadge,
    h("div", { class: "cloze-bar-actions" }, toggleBtn, closeAllBtn, openAllBtn)
  );

  return { barNode, chipCount: chips.length };
}

export function mountExamCloze({ host, cls, subj, kisiItem, questions, onExit }) {
  preloadMath();
  logStudyModeStart("Catatan Cloze", subj.name, cls.slug);
  const ac = new AbortController();
  const cleanup = () => ac.abort();

  let rawHtml = kisiItem && kisiItem.content && kisiItem.content.trim() ? kisiItem.content : "";
  let isAutoSummary = false;

  if (!rawHtml && Array.isArray(questions) && questions.length) {
    isAutoSummary = true;
    const rows = questions
      .slice(0, 30)
      .map((q, idx) => {
        const ans = (q.options || [])[q.answer] ?? "-";
        const fmtQ = sanitizeRich(q.question).replace(/<(\/?)(b|strong)\b([^>]*)>/gi, '<$1$2 class="no-cloze"$3>');
        const fmtA = sanitizeRich(ans).replace(/<\/?(b|strong)\b[^>]*>/gi, "");
        return `<li>${idx + 1}. ${fmtQ} → <b>${fmtA}</b></li>`;
      })
      .join("");
    rawHtml = `<p><b>Rangkuman Otomatis Bank Soal</b> — Ketuk kotak emas untuk menebak kata kunci jawaban:</p><ol>${rows}</ol>`;
  }

  if (!rawHtml) {
    mount(
      host,
      h(
        "div",
        { class: "fade-up study-hub-wrap" },
        h(
          "button",
          { type: "button", class: "btn btn-sm btn-outline", style: { marginBottom: "12px" }, onClick: onExit },
          ic("fa-solid fa-arrow-left"),
          `Menu Belajar ${subj.name}`
        ),
        h("div", { class: "empty-box" }, "Belum ada kisi-kisi atau soal untuk mode Cloze.")
      )
    );
    return cleanup;
  }

  const contentEl = h("div", { class: "sheet-content", unsafeHTML: cleanRichHTML(rawHtml) });
  const cloze = enhanceClozeContainer(contentEl, { initialMasked: true });

  mount(
    host,
    h(
      "div",
      { class: "fade-up kisi-reader-wrap" },
      h(
        "div",
        { class: "kisi-reader-bar" },
        h(
          "button",
          {
            type: "button",
            class: "btn btn-sm btn-outline",
            onClick: () => {
              cleanup();
              onExit();
            },
          },
          ic("fa-solid fa-arrow-left"),
          `Menu Belajar ${subj.name}`
        ),
        h("span", { class: "badge badge-gold" }, ic("fa-solid fa-highlighter"), "Catatan Sensor (Cloze)")
      ),
      h(
        "article",
        { class: "study-sheet reader-mode" },
        isAutoSummary
          ? h("span", { class: "badge badge-navy", style: { marginBottom: "8px" } }, "Rangkuman Otomatis Soal")
          : null,
        h("h1", { class: "reader-title" }, `${subj.name} — ${cls.name}`),
        cloze.chipCount > 0 ? cloze.barNode : null,
        contentEl
      )
    )
  );

  document.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        cleanup();
        onExit();
      }
    },
    { signal: ac.signal }
  );

  window.scrollTo({ top: 0, behavior: "smooth" });
  return cleanup;
}

// ==========================================================================
// 2. FLASHCARD 3D + ANTREAN MASIH LUPA / SUDAH HAFAL
// ==========================================================================
export function mountExamFlashcard({ host, cls, subj, questions, filterWeakOnly = false, onExit }) {
  logStudyModeStart(filterWeakOnly ? "Flashcard Prioritas" : "Flashcard 3D", subj.name, cls.slug);

  const study = StudyVault.get(cls.slug, subj.slug);
  const prioSet = new Set([...study.weak_ids, ...study.star_ids]);
  let masteredSet = new Set(study.flash_ids);

  const sourcePool = filterWeakOnly
    ? questions.filter((q) => prioSet.has(Number(q.id)))
    : questions;

  if (!sourcePool.length) {
    mount(
      host,
      h(
        "div",
        { class: "fade-up fc-wrap" },
        h(
          "div",
          { class: "empty-box" },
          "Belum ada kartu soal prioritas (salah / ⭐) untuk mata pelajaran ini.",
          h("br"),
          h(
            "button",
            { type: "button", class: "btn btn-gold", style: { marginTop: "14px" }, onClick: onExit },
            ic("fa-solid fa-arrow-left"),
            `Menu Belajar ${subj.name}`
          )
        )
      )
    );
    return () => {};
  }

  let queue = sourcePool.filter((q) => !masteredSet.has(Number(q.id)));
  if (!queue.length) queue = [...sourcePool];

  let flipped = false;
  let totalLupa = 0;
  const ac = new AbortController();
  const cleanup = () => ac.abort();

  const renderDeck = () => {
    if (!queue.length) {
      logStudyModeFinish("Flashcard 3D", `${subj.name} selesai (${sourcePool.length} kartu)`, cls.slug);
      mount(
        host,
        h(
          "div",
          { class: "fade-up fc-wrap" },
          h(
            "div",
            { class: "result-banner" },
            h("span", { class: "eyebrow" }, `${subj.name} • ${cls.name}`),
            h("div", { class: "result-score-big" }, "100%"),
            h("h2", { style: { fontSize: "1.15rem", fontWeight: "800" } }, "Semua Kartu Flashcard Sudah Dikuasai!"),
            h(
              "p",
              { style: { fontSize: "0.88rem", color: "var(--ink-500)", marginTop: "8px" } },
              `Kamu menuntaskan ${sourcePool.length} kartu${totalLupa ? ` (mengulang ${totalLupa}x kartu yang sempat lupa)` : " tanpa lupa"}.`
            ),
            h(
              "div",
              { style: { display: "flex", gap: "10px", justifyContent: "center", flexWrap: "wrap", marginTop: "20px" } },
              h(
                "button",
                {
                  type: "button",
                  class: "btn btn-gold",
                  onClick: () => {
                    masteredSet = new Set();
                    StudyVault.patch(cls.slug, subj.slug, { flash_ids: [] });
                    queue = shuffleArray(sourcePool);
                    flipped = false;
                    totalLupa = 0;
                    renderDeck();
                  },
                },
                ic("fa-solid fa-rotate-right"),
                "Reset & Ulangi Semua"
              ),
              h(
                "button",
                {
                  type: "button",
                  class: "btn btn-outline",
                  onClick: () => {
                    cleanup();
                    onExit();
                  },
                },
                ic("fa-solid fa-arrow-left"),
                `Menu Belajar ${subj.name}`
              )
            )
          )
        )
      );
      return;
    }

    const card = queue[0];
    const correctAns = (card.options || [])[card.answer] ?? "-";
    const masteredInPool = sourcePool.filter((q) => masteredSet.has(Number(q.id))).length;
    const pct = Math.round(((sourcePool.length - queue.length) / sourcePool.length) * 100);

    const frontStar = buildStarButton(cls.slug, subj.slug, card.id, () => backStar.syncVisual?.());
    const backStar = buildStarButton(cls.slug, subj.slug, card.id, () => frontStar.syncVisual?.());

    const cardEl = h(
      "div",
      {
        class: `fc-card${flipped ? " is-flipped" : ""}`,
        onClick: () => {
          flipped = !flipped;
          cardEl.classList.toggle("is-flipped", flipped);
        },
      },
      h(
        "div",
        { class: "fc-face fc-front" },
        h(
          "div",
          { class: "fc-head" },
          h("span", { class: "badge badge-navy" }, `PERTANYAAN • SISA ${queue.length}`),
          frontStar
        ),
        hRich("div", { class: "fc-stem" }, card.question),
        h(
          "div",
          { style: { fontSize: "0.78rem", color: "var(--ink-500)", fontWeight: "700" } },
          ic("fa-solid fa-hand-pointer"),
          " Ketuk kartu atau tekan [Spasi] untuk membalik"
        )
      ),
      h(
        "div",
        { class: "fc-face fc-back" },
        h(
          "div",
          { class: "fc-head" },
          h("span", { class: "badge badge-ok" }, "JAWABAN BENAR"),
          backStar
        ),
        hRich("div", { class: "fc-ans-pill" }, correctAns),
        card.explanation
          ? h("div", { class: "explain-callout", style: { marginTop: "0" } }, h("strong", null, "Pembahasan:"), h("br"), hRich("span", null, card.explanation))
          : null,
        h(
          "div",
          { style: { fontSize: "0.78rem", color: "var(--ink-500)", fontWeight: "700" } },
          ic("fa-solid fa-rotate"),
          " Pilih Sudah Hafal atau Masih Lupa di bawah"
        )
      )
    );

    const handleLupa = () => {
      totalLupa++;
      const cur = queue.shift();
      queue.splice(Math.min(4, queue.length), 0, cur);
      if (masteredSet.has(Number(cur.id))) {
        masteredSet.delete(Number(cur.id));
        StudyVault.patch(cls.slug, subj.slug, { flash_ids: [...masteredSet] });
      }
      StudyVault.recordOutcome(cls.slug, subj.slug, cur.id, false);
      flipped = false;
      renderDeck();
    };

    const handleHafal = () => {
      const cur = queue.shift();
      masteredSet.add(Number(cur.id));
      StudyVault.patch(cls.slug, subj.slug, { flash_ids: [...masteredSet] });
      flipped = false;
      renderDeck();
    };

    host._fcFlip = () => {
      flipped = !flipped;
      cardEl.classList.toggle("is-flipped", flipped);
    };
    host._fcLupa = handleLupa;
    host._fcHafal = handleHafal;

    mount(
      host,
      h(
        "div",
        { class: "fade-up fc-wrap" },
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
                onClick: () => {
                  cleanup();
                  onExit();
                },
              },
              ic("fa-solid fa-arrow-left"),
              subj.name
            ),
            h("span", { class: "mono" }, `Hafal ${masteredInPool}/${sourcePool.length}`),
            h(
              "div",
              { style: { display: "flex", gap: "6px" } },
              h(
                "button",
                {
                  type: "button",
                  class: "btn btn-sm btn-outline",
                  onClick: () => {
                    queue = shuffleArray(queue);
                    flipped = false;
                    notify("Urutan kartu diacak!");
                    renderDeck();
                  },
                },
                ic("fa-solid fa-shuffle"),
                "Acak"
              ),
              h(
                "button",
                {
                  type: "button",
                  class: "btn btn-sm btn-subtle",
                  title: "Reset hafalan kartu mapel ini",
                  onClick: () => {
                    masteredSet = new Set();
                    StudyVault.patch(cls.slug, subj.slug, { flash_ids: [] });
                    queue = [...sourcePool];
                    flipped = false;
                    notify("Status hafalan direset.");
                    renderDeck();
                  },
                },
                ic("fa-solid fa-rotate-left")
              )
            )
          ),
          h("div", { class: "progress-track" }, h("div", { class: "progress-fill", style: { width: `${pct}%` } }))
        ),
        h("div", { class: "fc-scene" }, cardEl),
        h(
          "div",
          { class: "fc-judge-bar" },
          h(
            "button",
            { type: "button", class: "btn btn-lg btn-danger", onClick: handleLupa },
            ic("fa-solid fa-rotate-left"),
            "Masih Lupa (Ulang Nanti)"
          ),
          h(
            "button",
            { type: "button", class: "btn btn-lg btn-gold", onClick: handleHafal },
            ic("fa-solid fa-check"),
            "Sudah Hafal!"
          )
        ),
        h(
          "div",
          { style: { textAlign: "center", fontSize: "0.74rem", color: "var(--ink-400)", marginTop: "10px" } },
          "Shortcut: [Spasi] balik kartu • [← / 1] masih lupa • [→ / 2] sudah hafal • [Esc] kembali"
        )
      )
    );

    typesetMath(host);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  document.addEventListener(
    "keydown",
    (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target && e.target.tagName) || "";
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag)) return;
      if (e.key === " " || e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault();
        host._fcFlip && host._fcFlip();
      } else if (e.key === "ArrowLeft" || e.key === "1") {
        e.preventDefault();
        host._fcLupa && host._fcLupa();
      } else if (e.key === "ArrowRight" || e.key === "2") {
        e.preventDefault();
        host._fcHafal && host._fcHafal();
      } else if (e.key === "Escape") {
        e.preventDefault();
        cleanup();
        onExit();
      }
    },
    { signal: ac.signal }
  );

  renderDeck();
  return cleanup;
}

// ==========================================================================
// 3. SPEED MATCH (PASANGKAN CEPAT + STOPWATCH)
// ==========================================================================
export function mountExamSpeedMatch({ host, cls, subj, questions, onExit }) {
  logStudyModeStart("Speed Match", subj.name, cls.slug);

  const pickPairs = () => {
    const seen = new Set();
    const res = [];
    for (const q of shuffleArray(questions)) {
      const ans = String((q.options || [])[q.answer] ?? "").trim();
      const norm = ans.toLowerCase();
      if (!ans || seen.has(norm)) continue;
      seen.add(norm);
      res.push(q);
      if (res.length >= 6) break;
    }
    return res;
  };

  let timerInt = null;
  const ac = new AbortController();
  const cleanup = () => {
    if (timerInt) clearInterval(timerInt);
    timerInt = null;
    ac.abort();
  };

  const startRound = () => {
    if (timerInt) clearInterval(timerInt);
    timerInt = null;

    const pairs = pickPairs();
    if (pairs.length < 2) {
      mount(
        host,
        h(
          "div",
          { class: "fade-up empty-box" },
          "Minimal butuh 2 butir soal dengan kunci jawaban unik untuk Speed Match.",
          h("br"),
          h("button", { type: "button", class: "btn btn-outline", style: { marginTop: "12px" }, onClick: onExit }, "Kembali")
        )
      );
      return;
    }

    const tiles = shuffleArray([
      ...pairs.map((q) => ({ uid: `q_${q.id}`, pairId: Number(q.id), kind: "q", text: q.question })),
      ...pairs.map((q) => ({ uid: `a_${q.id}`, pairId: Number(q.id), kind: "a", text: String((q.options || [])[q.answer] ?? "-") })),
    ]);

    let firstPick = null;
    let matchedCount = 0;
    let mistakes = 0;
    let penaltyMs = 0;
    let startAt = null;
    let lockedPair = false;

    const timerBadge = h("span", { class: "badge badge-navy mono" }, "0.0d");
    const bestMs = StudyVault.get(cls.slug, subj.slug).match_ms;
    const recBadge = h("span", { class: "badge badge-gold mono" }, `Rekor: ${formatMs(bestMs)}`);

    const ensureTimer = () => {
      if (startAt) return;
      startAt = performance.now();
      timerInt = setInterval(() => {
        timerBadge.textContent = formatMs(performance.now() - startAt + penaltyMs);
      }, 100);
    };

    const gridEl = h("div", { class: "sm-grid" });

    tiles.forEach((tile) => {
      const btn = h(
        "button",
        {
          type: "button",
          class: `sm-tile kind-${tile.kind}`,
          onClick: () => {
            if (lockedPair || tile.matched) return;
            ensureTimer();

            if (firstPick && firstPick.tile.uid === tile.uid) {
              btn.classList.remove("is-selected");
              firstPick = null;
              return;
            }

            if (!firstPick) {
              firstPick = { tile, btn };
              btn.classList.add("is-selected");
              return;
            }

            const prev = firstPick;
            firstPick = null;

            if (prev.tile.pairId === tile.pairId && prev.tile.kind !== tile.kind) {
              prev.tile.matched = true;
              tile.matched = true;
              prev.btn.classList.remove("is-selected");
              prev.btn.classList.add("is-matched");
              btn.classList.add("is-matched");
              prev.btn.disabled = true;
              btn.disabled = true;
              matchedCount++;

              if (matchedCount === pairs.length) {
                if (timerInt) clearInterval(timerInt);
                const finalMs = Math.round(performance.now() - startAt + penaltyMs);
                const isNewBest = bestMs === null || finalMs < bestMs;
                StudyVault.patch(cls.slug, subj.slug, { match_ms: finalMs });
                logStudyModeFinish("Speed Match", `${subj.name} selesai ${formatMs(finalMs)}`, cls.slug);

                setTimeout(() => {
                  mount(
                    host,
                    h(
                      "div",
                      { class: "fade-up", style: { maxWidth: "560px", margin: "0 auto" } },
                      h(
                        "div",
                        { class: "result-banner" },
                        h("span", { class: "eyebrow" }, isNewBest ? "Rekor Waktu Baru!" : "Speed Match Tuntas"),
                        h("div", { class: "result-score-big" }, formatMs(finalMs)),
                        h(
                          "p",
                          { style: { fontSize: "0.88rem", color: "var(--ink-500)", marginTop: "6px" } },
                          `${pairs.length} pasangan tuntas • ${mistakes}x meleset (+${(penaltyMs / 1000).toFixed(1)}d penalti)`
                        ),
                        h(
                          "div",
                          { style: { display: "flex", gap: "10px", justifyContent: "center", flexWrap: "wrap", marginTop: "20px" } },
                          h(
                            "button",
                            { type: "button", class: "btn btn-gold", onClick: startRound },
                            ic("fa-solid fa-play"),
                            "Main Lagi (Soal Acak)"
                          ),
                          h(
                            "button",
                            {
                              type: "button",
                              class: "btn btn-outline",
                              onClick: () => {
                                cleanup();
                                onExit();
                              },
                            },
                            ic("fa-solid fa-arrow-left"),
                            `Menu Belajar ${subj.name}`
                          )
                        )
                      )
                    )
                  );
                }, 360);
              }
            } else {
              mistakes++;
              penaltyMs += 1500;
              lockedPair = true;
              prev.btn.classList.remove("is-selected");
              prev.btn.classList.add("is-wrong");
              btn.classList.add("is-wrong");
              StudyVault.recordOutcome(cls.slug, subj.slug, tile.pairId, false);
              notify("Belum cocok! Penalti +1.5 detik", true);
              setTimeout(() => {
                prev.btn.classList.remove("is-wrong");
                btn.classList.remove("is-wrong");
                lockedPair = false;
              }, 380);
            }
          },
        },
        h("span", { class: `badge ${tile.kind === "q" ? "badge-navy" : "badge-gold"}` }, tile.kind === "q" ? "SOAL" : "JAWABAN"),
        hRich("div", null, tile.text)
      );
      gridEl.appendChild(btn);
    });

    mount(
      host,
      h(
        "div",
        { class: "fade-up" },
        h(
          "div",
          { class: "exam-runner-bar" },
          h(
            "div",
            { class: "runner-meta", style: { marginBottom: "0" } },
            h(
              "button",
              {
                type: "button",
                class: "btn btn-sm btn-subtle",
                onClick: () => {
                  cleanup();
                  onExit();
                },
              },
              ic("fa-solid fa-arrow-left"),
              subj.name
            ),
            h("div", { style: { display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" } }, timerBadge, recBadge),
            h(
              "button",
              { type: "button", class: "btn btn-sm btn-outline", onClick: startRound },
              ic("fa-solid fa-shuffle"),
              "Acak Baru"
            )
          )
        ),
        gridEl
      )
    );

    typesetMath(host);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  document.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        cleanup();
        onExit();
      }
    },
    { signal: ac.signal }
  );

  startRound();
  return cleanup;
}

// ==========================================================================
// 4. RECALL TANPA OPSI (KETIK / HINT HURUF / INTIP KUNCI)
// ==========================================================================
function normalizeAnswerStr(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/\\\(|\\\)|\\\[|\\\]|\$\$|\$/g, "")
    .replace(/\\text\s*\{([^}]*)\}/g, "$1")
    .replace(/\s+/g, "")
    .replace(/[,.;:!?]+$/g, "")
    .trim();
}

function buildHintSkeleton(ansText, level) {
  const clean = String(ansText || "").replace(/\\\(|\\\)|\\\[|\\\]|\$/g, "").trim();
  return clean
    .split(/\s+/)
    .map((w) => {
      if (w.length <= 1) return w;
      const keep = level >= 2 ? Math.max(2, Math.ceil(w.length * 0.55)) : 1;
      return w
        .split("")
        .map((ch, idx) => (idx < keep || /[+\-*/=()^0-9]/.test(ch) ? ch : "_"))
        .join("");
    })
    .join("   ");
}

export function mountExamRecall({ host, cls, subj, questions, filterWeakOnly = false, onExit }) {
  logStudyModeStart("Recall Tanpa Opsi", subj.name, cls.slug);

  const study = StudyVault.get(cls.slug, subj.slug);
  const prioSet = new Set([...study.weak_ids, ...study.star_ids]);
  const deck = shuffleArray(
    filterWeakOnly ? questions.filter((q) => prioSet.has(Number(q.id))) : questions
  );

  if (!deck.length) {
    mount(
      host,
      h(
        "div",
        { class: "fade-up empty-box" },
        "Tidak ada soal untuk Recall Tanpa Opsi.",
        h("br"),
        h("button", { type: "button", class: "btn btn-outline", style: { marginTop: "12px" }, onClick: onExit }, "Kembali")
      )
    );
    return () => {};
  }

  let idx = 0;
  let rightCount = 0;
  const ac = new AbortController();
  const cleanup = () => ac.abort();

  const paintCard = () => {
    if (idx >= deck.length) {
      const pct = Math.round((rightCount / deck.length) * 100);
      StudyVault.patch(cls.slug, subj.slug, { recall_best: pct });
      logStudyModeFinish("Recall", `${subj.name} skor ${pct}% (${rightCount}/${deck.length})`, cls.slug);

      mount(
        host,
        h(
          "div",
          { class: "fade-up fc-wrap" },
          h(
            "div",
            { class: "result-banner" },
            h("span", { class: "eyebrow" }, `Recall Tanpa Opsi • ${subj.name}`),
            h("div", { class: "result-score-big" }, `${pct}%`),
            h("h2", { style: { fontSize: "1.12rem", fontWeight: "800" } }, `${rightCount} dari ${deck.length} Soal Tepat Diingat`),
            h(
              "div",
              { style: { display: "flex", gap: "10px", justifyContent: "center", flexWrap: "wrap", marginTop: "20px" } },
              h(
                "button",
                {
                  type: "button",
                  class: "btn btn-gold",
                  onClick: () => {
                    idx = 0;
                    rightCount = 0;
                    paintCard();
                  },
                },
                ic("fa-solid fa-rotate-right"),
                "Ulangi Recall"
              ),
              h(
                "button",
                {
                  type: "button",
                  class: "btn btn-outline",
                  onClick: () => {
                    cleanup();
                    onExit();
                  },
                },
                ic("fa-solid fa-arrow-left"),
                `Menu Belajar ${subj.name}`
              )
            )
          )
        )
      );
      return;
    }

    const q = deck[idx];
    const correctAns = String((q.options || [])[q.answer] ?? "-");
    let hintLevel = 0;
    let resolved = false;

    const hintBox = h("div", { class: "recall-hint-box", hidden: true });
    const ansInput = h("input", {
      type: "text",
      class: "input",
      placeholder: "Ketik jawaban ingatanmu di sini…",
      autocomplete: "off",
    });
    const feedbackHost = h("div", { style: { marginTop: "14px" } });
    const optionsHost = h("div", { class: "choices-stack", style: { marginTop: "14px" }, hidden: true });

    const finishOne = (isOk, extraNote = "") => {
      if (resolved) return;
      resolved = true;
      if (isOk) rightCount++;
      StudyVault.recordOutcome(cls.slug, subj.slug, q.id, isOk, filterWeakOnly);

      mount(
        feedbackHost,
        h(
          "div",
          {
            class: "explain-callout",
            style: {
              background: isOk ? "var(--ok-100)" : "var(--err-100)",
              borderLeftColor: isOk ? "var(--ok-500)" : "var(--err-500)",
            },
          },
          h("strong", null, isOk ? "✅ Tepat Diingat!" : "❌ Perlu Diperkuat"),
          extraNote ? h("div", null, extraNote) : null,
          h("div", { style: { marginTop: "4px" } }, "Kunci Benar: ", hRich("strong", null, correctAns)),
          q.explanation ? hRich("div", { style: { marginTop: "6px" } }, q.explanation) : null
        ),
        h(
          "div",
          { style: { display: "flex", justifyContent: "flex-end", marginTop: "12px" } },
          h(
            "button",
            {
              type: "button",
              class: "btn btn-primary",
              onClick: () => {
                idx++;
                paintCard();
              },
            },
            idx + 1 >= deck.length ? "Lihat Skor Recall " : "Soal Berikutnya ",
            ic("fa-solid fa-arrow-right")
          )
        )
      );
      typesetMath(feedbackHost);
    };

    const checkTyped = () => {
      if (resolved) return;
      const typed = normalizeAnswerStr(ansInput.value);
      const target = normalizeAnswerStr(correctAns);
      if (!typed) {
        notify("Ketik jawabanmu dulu atau tekan Intip Kunci.", true);
        ansInput.focus();
        return;
      }
      const ok = typed === target || (target.length >= 6 && target.includes(typed) && typed.length >= 4);
      if (ok) finishOne(true);
      else {
        notify("Belum persis sama — pakai Hint atau Intip Kunci jika ragu.", true);
        ansInput.focus();
      }
    };

    ansInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        checkTyped();
      }
    });

    const pct = Math.round(((idx + 1) / deck.length) * 100);

    mount(
      host,
      h(
        "div",
        { class: "fade-up fc-wrap" },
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
                onClick: () => {
                  cleanup();
                  onExit();
                },
              },
              ic("fa-solid fa-arrow-left"),
              subj.name
            ),
            h("span", { class: "mono" }, `Recall ${idx + 1}/${deck.length}`),
            h("div", { style: { display: "flex", gap: "6px", alignItems: "center" } }, buildStarButton(cls.slug, subj.slug, q.id), h("span", { class: "badge badge-ok" }, `Ingat: ${rightCount}`))
          ),
          h("div", { class: "progress-track" }, h("div", { class: "progress-fill", style: { width: `${pct}%` } }))
        ),
        h(
          "div",
          { class: "question-box" },
          h("span", { class: "badge badge-navy", style: { marginBottom: "10px" } }, "Jawab Dulu Tanpa Pilihan A–E"),
          hRich("p", { class: "question-stem" }, q.question),
          hintBox,
          h(
            "div",
            { class: "recall-row" },
            ansInput,
            h("button", { type: "button", class: "btn btn-primary", onClick: checkTyped }, "Cek Jawaban")
          ),
          h(
            "div",
            { style: { display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "10px" } },
            h(
              "button",
              {
                type: "button",
                class: "btn btn-sm btn-outline",
                onClick: () => {
                  hintLevel = Math.min(2, hintLevel + 1);
                  hintBox.hidden = false;
                  hintBox.textContent = `HINT: ${buildHintSkeleton(correctAns, hintLevel)}`;
                },
              },
              ic("fa-solid fa-lightbulb"),
              "Hint Huruf"
            ),
            h(
              "button",
              {
                type: "button",
                class: "btn btn-sm btn-outline",
                onClick: () => {
                  if (resolved) return;
                  mount(
                    feedbackHost,
                    h(
                      "div",
                      { class: "explain-callout" },
                      h("strong", null, "Kunci Jawaban:"),
                      hRich("div", { style: { fontWeight: "700", marginTop: "4px" } }, correctAns),
                      q.explanation ? hRich("div", { style: { marginTop: "6px" } }, q.explanation) : null
                    ),
                    h(
                      "div",
                      { class: "fc-judge-bar", style: { marginTop: "10px" } },
                      h(
                        "button",
                        { type: "button", class: "btn btn-danger", onClick: () => finishOne(false, "Ditandai masih lupa.") },
                        ic("fa-solid fa-xmark"),
                        "Tadi Masih Lupa"
                      ),
                      h(
                        "button",
                        { type: "button", class: "btn btn-gold", onClick: () => finishOne(true, "Ditandai sudah ingat!") },
                        ic("fa-solid fa-check"),
                        "Tadi Jawabanku Benar"
                      )
                    )
                  );
                  typesetMath(feedbackHost);
                },
              },
              ic("fa-solid fa-eye"),
              "Intip Kunci & Nilai Sendiri"
            ),
            h(
              "button",
              {
                type: "button",
                class: "btn btn-sm btn-subtle",
                onClick: () => {
                  if (resolved) return;
                  const keys = ["A", "B", "C", "D", "E"];
                  optionsHost.hidden = false;
                  mount(
                    optionsHost,
                    (q.options || []).map((opt, oi) =>
                      h(
                        "button",
                        {
                          type: "button",
                          class: "choice-btn",
                          onClick: () => {
                            optionsHost.hidden = true;
                            finishOne(oi === q.answer, `Memilih ${keys[oi]}: ${opt}`);
                          },
                        },
                        h("span", { class: "choice-key" }, keys[oi] || String(oi + 1)),
                        hRich("span", { style: { flex: "1" } }, opt)
                      )
                    )
                  );
                  typesetMath(optionsHost);
                },
              },
              ic("fa-solid fa-list-ul"),
              "Buka Pilihan A–E"
            )
          ),
          optionsHost,
          feedbackHost
        )
      )
    );

    typesetMath(host);
    ansInput.focus();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  document.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        cleanup();
        onExit();
      }
    },
    { signal: ac.signal }
  );

  paintCard();
  return cleanup;
}

// ==========================================================================
// 5. BLITZ BENAR / SALAH + COMBO STREAK
// ==========================================================================
export function mountExamBlitz({ host, cls, subj, questions, onExit }) {
  logStudyModeStart("Blitz B/S", subj.name, cls.slug);

  const usable = shuffleArray(questions)
    .filter((q) => Array.isArray(q.options) && q.options.length >= 2)
    .slice(0, 20);

  if (!usable.length) {
    mount(
      host,
      h(
        "div",
        { class: "fade-up empty-box" },
        "Paket soal belum cukup untuk mode Blitz.",
        h("br"),
        h("button", { type: "button", class: "btn btn-outline", style: { marginTop: "12px" }, onClick: onExit }, "Kembali")
      )
    );
    return () => {};
  }

  const rounds = usable.map((q) => {
    const isTrue = Math.random() < 0.5;
    if (isTrue) return { q, claimedText: q.options[q.answer], isTrueClaim: true };
    const others = q.options.filter((_, i) => i !== q.answer);
    return { q, claimedText: others[Math.floor(Math.random() * others.length)], isTrueClaim: false };
  });

  let idx = 0;
  let score = 0;
  let streak = 0;
  let maxStreak = 0;
  let timed = true;
  let barInt = null;
  let advTimeout = null;
  const ac = new AbortController();

  const clearTimers = () => {
    if (barInt) clearInterval(barInt);
    if (advTimeout) clearTimeout(advTimeout);
    barInt = null;
    advTimeout = null;
  };
  const cleanup = () => {
    clearTimers();
    ac.abort();
  };

  const paintRound = () => {
    clearTimers();
    if (idx >= rounds.length) {
      StudyVault.patch(cls.slug, subj.slug, { blitz_streak: maxStreak });
      logStudyModeFinish("Blitz B/S", `${subj.name} ${score}/${rounds.length} (Streak ${maxStreak}x)`, cls.slug);

      mount(
        host,
        h(
          "div",
          { class: "fade-up fc-wrap" },
          h(
            "div",
            { class: "result-banner" },
            h("span", { class: "eyebrow" }, `Blitz Benar / Salah • ${subj.name}`),
            h("div", { class: "result-score-big" }, `${score}/${rounds.length}`),
            h("h2", { style: { fontSize: "1.12rem", fontWeight: "800" } }, `Combo Streak Tertinggi Sesi Ini: 🔥 ${maxStreak}x`),
            h(
              "div",
              { style: { display: "flex", gap: "10px", justifyContent: "center", flexWrap: "wrap", marginTop: "20px" } },
              h(
                "button",
                {
                  type: "button",
                  class: "btn btn-gold",
                  onClick: () => {
                    idx = 0;
                    score = 0;
                    streak = 0;
                    maxStreak = 0;
                    paintRound();
                  },
                },
                ic("fa-solid fa-bolt"),
                "Main Blitz Lagi"
              ),
              h(
                "button",
                {
                  type: "button",
                  class: "btn btn-outline",
                  onClick: () => {
                    cleanup();
                    onExit();
                  },
                },
                ic("fa-solid fa-arrow-left"),
                `Menu Belajar ${subj.name}`
              )
            )
          )
        )
      );
      return;
    }

    const r = rounds[idx];
    const correctAns = r.q.options[r.q.answer];
    let locked = false;

    const timerFill = h("div", { style: { width: "100%" } });
    const fbHost = h("div", { style: { marginTop: "14px" } });
    const trueBtn = h("button", { type: "button", class: "btn btn-lg btn-gold" }, ic("fa-solid fa-check"), "BENAR");
    const falseBtn = h("button", { type: "button", class: "btn btn-lg btn-danger" }, ic("fa-solid fa-xmark"), "SALAH");

    const judge = (userSaysTrue) => {
      if (locked) return;
      locked = true;
      clearTimers();
      trueBtn.disabled = true;
      falseBtn.disabled = true;

      const timedOut = userSaysTrue === null;
      const ok = !timedOut && userSaysTrue === r.isTrueClaim;
      if (ok) {
        score++;
        streak++;
        if (streak > maxStreak) maxStreak = streak;
      } else {
        streak = 0;
        StudyVault.recordOutcome(cls.slug, subj.slug, r.q.id, false);
      }

      const goNext = () => {
        clearTimers();
        idx++;
        paintRound();
      };

      mount(
        fbHost,
        h(
          "div",
          {
            class: "explain-callout",
            style: {
              background: ok ? "var(--ok-100)" : "var(--err-100)",
              borderLeftColor: ok ? "var(--ok-500)" : "var(--err-500)",
              cursor: "pointer",
            },
            onClick: goNext,
          },
          h("strong", null, ok ? "🔥 Tepat!" : timedOut ? "⏰ Waktu Habis!" : "💥 Keliru!"),
          h("br"),
          "Jawaban Sebenarnya: ",
          hRich("strong", null, correctAns)
        )
      );
      typesetMath(fbHost);
      advTimeout = setTimeout(goNext, ok ? 900 : 1800);
    };

    trueBtn.addEventListener("click", () => judge(true));
    falseBtn.addEventListener("click", () => judge(false));
    host._blitzTrue = () => judge(true);
    host._blitzFalse = () => judge(false);

    const LIMIT_MS = 12000;
    const t0 = performance.now();
    if (timed) {
      barInt = setInterval(() => {
        const rem = Math.max(0, LIMIT_MS - (performance.now() - t0));
        timerFill.style.width = `${(rem / LIMIT_MS) * 100}%`;
        if (rem <= 0) judge(null);
      }, 80);
    }

    mount(
      host,
      h(
        "div",
        { class: "fade-up fc-wrap" },
        h(
          "div",
          { class: "exam-runner-bar" },
          h(
            "div",
            { class: "runner-meta", style: { marginBottom: timed ? "8px" : "0" } },
            h(
              "button",
              {
                type: "button",
                class: "btn btn-sm btn-subtle",
                onClick: () => {
                  cleanup();
                  onExit();
                },
              },
              ic("fa-solid fa-arrow-left"),
              subj.name
            ),
            h(
              "div",
              { style: { display: "flex", gap: "8px", alignItems: "center" } },
              h("span", { class: "badge badge-navy mono" }, `Ronde ${idx + 1}/${rounds.length}`),
              h("span", { class: "badge badge-gold" }, `🔥 Streak ${streak}x`)
            ),
            h(
              "button",
              {
                type: "button",
                class: "btn btn-sm btn-outline",
                onClick: () => {
                  timed = !timed;
                  paintRound();
                },
              },
              ic(timed ? "fa-solid fa-stopwatch" : "fa-solid fa-infinity"),
              timed ? "12d/Kartu" : "Santai"
            )
          ),
          timed ? h("div", { class: "blitz-timer" }, timerFill) : null
        ),
        h(
          "div",
          { class: "question-box" },
          h("span", { class: "badge badge-gold" }, "Apakah Klaim Jawaban Ini Benar?"),
          hRich("p", { class: "question-stem", style: { marginTop: "10px" } }, r.q.question),
          h("div", { class: "blitz-claim" }, h("small", null, "Klaim Jawaban"), hRich("strong", null, r.claimedText)),
          h("div", { class: "blitz-pads" }, trueBtn, falseBtn),
          fbHost
        ),
        h(
          "div",
          { style: { textAlign: "center", fontSize: "0.74rem", color: "var(--ink-400)", marginTop: "10px" } },
          "Shortcut: [B / ←] Benar • [S / →] Salah • [Esc] keluar"
        )
      )
    );

    typesetMath(host);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  document.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "ArrowLeft" || e.key.toLowerCase() === "b") {
        e.preventDefault();
        host._blitzTrue && host._blitzTrue();
      } else if (e.key === "ArrowRight" || e.key.toLowerCase() === "s") {
        e.preventDefault();
        host._blitzFalse && host._blitzFalse();
      } else if (e.key === "Escape") {
        e.preventDefault();
        cleanup();
        onExit();
      }
    },
    { signal: ac.signal }
  );

  paintRound();
  return cleanup;
}
