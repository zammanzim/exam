// ==========================================================================
// TELEMETRY — Presence Heartbeat 30 Detik & Log Aktivitas Siswa
// ==========================================================================

import { supa } from "./api.js?cb=77";
import { parseCurrentRoute } from "./router.js?cb=77";
import { QuizVault, StudentSession } from "./storage.js?cb=77";

let cachedDeviceId = null;
let hbInterval = null;
let activePageLabel = "home";

export function getDeviceKey() {
  if (cachedDeviceId) return cachedDeviceId;
  try {
    let key = localStorage.getItem("exam_did");
    if (!key || key.length < 4) {
      key = `d_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 9)}`;
      localStorage.setItem("exam_did", key);
    }
    cachedDeviceId = key;
  } catch {
    cachedDeviceId = `d_mem_${Math.random().toString(36).slice(2, 9)}`;
  }
  return cachedDeviceId;
}

function currentActor(fallbackSlug = "") {
  const prof = StudentSession.get();
  const name = prof && prof.name ? String(prof.name).trim() : "";
  const userId = prof && prof.user_id ? String(prof.user_id).trim() : "";
  const routeId = parseCurrentRoute().query.get("id") || "";
  const slug = fallbackSlug || (prof && prof.slug) || routeId;
  return {
    name: (name || "someone").slice(0, 80),
    userId,
    slug,
  };
}

// Kunci unik per (perangkat + identitas siswa) agar tiap mapel dicatat terpisah & tidak saling menimpa
export function getActorProgressKey() {
  const base = getDeviceKey();
  const actor = currentActor();
  if (actor.userId) return `${base}_u${actor.userId}`.slice(0, 110);
  if (actor.name && actor.name !== "someone") {
    const clean = actor.name.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 28);
    if (clean) return `${base}_n${clean}`.slice(0, 110);
  }
  return base;
}

function upsertQuizProgress(subject, classSlug, patch = {}) {
  const cleanSubj = String(subject || "").trim().toLowerCase();
  if (!cleanSubj) return;
  const actor = currentActor(classSlug);
  const best = QuizVault.getBest(actor.slug || classSlug, cleanSubj);

  supa
    .from("exam_quiz_progress")
    .upsert(
      {
        device_key: getActorProgressKey(),
        subject: cleanSubj,
        name: actor.name,
        class_slug: actor.slug,
        best_score: best ? best.score : null,
        updated_at: new Date().toISOString(),
        ...patch,
      },
      { onConflict: "device_key,subject" }
    )
    .then(
      () => {},
      () => {}
    );
}

function upsertPresence(page, slug, extra = {}) {
  const actor = currentActor(slug);
  supa
    .from("exam_presence")
    .upsert(
      {
        device_key: getDeviceKey(),
        name: actor.name,
        class_slug: actor.slug,
        page: page || "",
        last_seen: new Date().toISOString(),
        ...extra,
      },
      { onConflict: "device_key" }
    )
    .then(
      () => {},
      () => {}
    );
}

function insertEvent(kind, detail, slug = "") {
  const actor = currentActor(slug);
  supa
    .from("exam_events")
    .insert({
      device_key: getDeviceKey(),
      name: actor.name,
      class_slug: actor.slug,
      kind,
      detail: String(detail || "").slice(0, 280),
    })
    .then(
      () => {},
      () => {}
    );
}

export function initPageTelemetry(pageName, classSlug = "") {
  activePageLabel = pageName || "home";
  upsertPresence(activePageLabel, classSlug, { quiz_subject: "", quiz_idx: 0, quiz_total: 0 });
  insertEvent("page", pageName, classSlug);

  if (hbInterval) clearInterval(hbInterval);
  hbInterval = setInterval(() => {
    if (document.visibilityState === "visible") {
      upsertPresence(activePageLabel, classSlug);
    }
  }, 30_000);
}

export function logStudyModeStart(modeLabel, subjectLabel, classSlug = "") {
  activePageLabel = `${modeLabel} • ${subjectLabel}`;
  upsertPresence(activePageLabel, classSlug, { quiz_subject: "", quiz_idx: 0, quiz_total: 0 });
  insertEvent("study_mode", activePageLabel, classSlug);
}

export function logStudyModeFinish(modeLabel, summaryText, classSlug = "") {
  insertEvent("study_done", `${modeLabel} • ${summaryText}`, classSlug);
}

export function logQuizStart(subject, total, classSlug = "") {
  activePageLabel = "quiz";
  upsertPresence("quiz", classSlug, { quiz_subject: subject, quiz_idx: 0, quiz_total: total });
  upsertQuizProgress(subject, classSlug, {
    quiz_idx: 0,
    quiz_total: total,
    score: null,
    benar: null,
  });
  insertEvent("quiz_start", `${subject} (${total} soal)`, classSlug);
}

export function logQuizStep(subject, currentIdx, total, classSlug = "") {
  upsertPresence("quiz", classSlug, { quiz_subject: subject, quiz_idx: currentIdx, quiz_total: total });
  upsertQuizProgress(subject, classSlug, {
    quiz_idx: currentIdx,
    quiz_total: total,
    score: null,
    benar: null,
  });
}

export function logQuizComplete(subject, score, benar, total, classSlug = "") {
  const actor = currentActor(classSlug);
  const best = QuizVault.getBest(actor.slug || classSlug, subject);
  const topScore = Math.max(score, best ? best.score : 0);

  upsertPresence("quiz", classSlug, {
    quiz_subject: subject,
    quiz_idx: total,
    quiz_total: total,
    last_score: score,
  });
  upsertQuizProgress(subject, classSlug, {
    quiz_idx: total,
    quiz_total: total,
    score,
    benar,
    best_score: topScore,
  });
  insertEvent("quiz_finish", `${subject} nilai ${score} (${benar}/${total})`, classSlug);
}
