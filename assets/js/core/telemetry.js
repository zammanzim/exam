// ==========================================================================
// TELEMETRY — Presence Heartbeat 30 Detik & Log Aktivitas Siswa
// ==========================================================================

import { supa } from "./api.js?cb=70";
import { parseCurrentRoute } from "./router.js?cb=70";
import { StudentSession } from "./storage.js?cb=70";

let cachedDeviceId = null;
let hbInterval = null;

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
  const routeId = parseCurrentRoute().query.get("id") || "";
  const slug = fallbackSlug || (prof && prof.slug) || routeId;
  return {
    name: (name || "someone").slice(0, 80),
    slug,
  };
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
  upsertPresence(pageName, classSlug, { quiz_subject: "", quiz_idx: 0, quiz_total: 0 });
  insertEvent("page", pageName, classSlug);

  if (hbInterval) clearInterval(hbInterval);
  hbInterval = setInterval(() => {
    if (document.visibilityState === "visible") {
      upsertPresence(pageName, classSlug);
    }
  }, 30_000);
}

export function logQuizStart(subject, total, classSlug = "") {
  upsertPresence("quiz", classSlug, { quiz_subject: subject, quiz_idx: 0, quiz_total: total });
  insertEvent("quiz_start", `${subject} (${total} soal)`, classSlug);
}

export function logQuizStep(subject, currentIdx, total, classSlug = "") {
  upsertPresence("quiz", classSlug, { quiz_subject: subject, quiz_idx: currentIdx, quiz_total: total });
}

export function logQuizComplete(subject, score, benar, total, classSlug = "") {
  upsertPresence("quiz", classSlug, {
    quiz_subject: subject,
    quiz_idx: total,
    quiz_total: total,
    last_score: score,
  });
  insertEvent("quiz_finish", `${subject} nilai ${score} (${benar}/${total})`, classSlug);
}
