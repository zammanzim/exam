// ==========================================================================
// STORAGE — Sesi Siswa/Super Admin, Token Persisten, Quiz & Cross-Page Cache
// ==========================================================================

import { ENV } from "./env.js?cb=88";

function readJSON(store, key) {
  try {
    const raw = store.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeJSON(store, key, val) {
  try {
    store.setItem(key, JSON.stringify(val));
  } catch {
    /* ignore quota/private */
  }
}

function removeKey(store, key) {
  try {
    store.removeItem(key);
  } catch {
    /* ignore */
  }
}

// ---------- 1. VAULT TOKEN SERVER (Persisten mengikuti sesi Super Admin) ----------
const ADMIN_KEY = "exam_admin_v2";

export const AdminVault = {
  getSession() {
    const s = readJSON(localStorage, ADMIN_KEY) || readJSON(sessionStorage, ADMIN_KEY);
    if (!s || typeof s.token !== "string" || s.token.length < 32) return null;
    if (s.expiresAt && new Date(s.expiresAt).getTime() <= Date.now()) {
      removeKey(localStorage, ADMIN_KEY);
      removeKey(sessionStorage, ADMIN_KEY);
      return null;
    }
    return s;
  },

  getToken() {
    const s = AdminVault.getSession();
    return s ? s.token : null;
  },

  isAuthenticated() {
    return Boolean(AdminVault.getToken());
  },

  save(token, expiresAt) {
    writeJSON(localStorage, ADMIN_KEY, { token, expiresAt: expiresAt || null });
    removeKey(sessionStorage, ADMIN_KEY);
  },

  clear() {
    removeKey(localStorage, ADMIN_KEY);
    removeKey(sessionStorage, ADMIN_KEY);
    removeKey(sessionStorage, "exam_admin");
  },
};

// ---------- 2. SESI IDENTITAS SISWA & SUPER ADMIN ----------
const PROFILE_KEY = "exam_profile";
const QUOTA_KEY = "exam_logout_quota";

function localDateKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export const StudentSession = {
  get() {
    const p = readJSON(localStorage, PROFILE_KEY);
    if (p && p.slug) {
      // Cegah klaim palsu akun Nizam / super_admin dari localStorage lama tanpa token server valid!
      const looksPrivileged =
        p.role === "super_admin" ||
        String(p.user_id || "") === "1" ||
        String(p.name || "").trim().toLowerCase().split(/\s+/)[0] === "nizam";
      if (looksPrivileged && !AdminVault.isAuthenticated()) {
        removeKey(localStorage, PROFILE_KEY);
        return null;
      }
      return p;
    }

    try {
      if (localStorage.getItem("exam_logged_out") === "1") return null;
    } catch {
      return null;
    }

    const legacy = readJSON(localStorage, "user");
    if (legacy && (legacy.nickname || legacy.full_name)) {
      // Jangan auto-login akun super_admin/Nizam tanpa verifikasi token server
      if (
        legacy.role === "super_admin" ||
        String(legacy.id || "") === "1" ||
        String(legacy.nickname || "").trim().toLowerCase() === "nizam"
      ) {
        return null;
      }
      const cid = parseInt(legacy.class_id, 10);
      return {
        slug: Number.isFinite(cid) && cid >= 1 && cid <= 4 ? `xrpl${cid}` : "",
        name: legacy.nickname || legacy.short_name || String(legacy.full_name || "").split(" ")[0] || "",
        user_id: legacy.id != null ? String(legacy.id) : null,
        role: legacy.role || "student",
        legacy: true,
      };
    }
    return null;
  },

  save({ slug, name = "", userId = null, role = "student" }) {
    const data = {
      slug: String(slug || ""),
      name: String(name || "").trim(),
      user_id: userId !== null && userId !== undefined && userId !== "" ? String(userId) : null,
      role: String(role || "student"),
      claimed: userId !== null && userId !== undefined && userId !== "",
    };
    writeJSON(localStorage, PROFILE_KEY, data);
    removeKey(localStorage, "exam_logged_out");
    return data;
  },

  clear() {
    removeKey(localStorage, PROFILE_KEY);
    AdminVault.clear();
    try {
      localStorage.setItem("exam_logged_out", "1");
    } catch {
      /* ignore */
    }
  },

  isSuperAdmin() {
    const p = StudentSession.get();
    return Boolean(p && p.role === "super_admin" && AdminVault.isAuthenticated());
  },

  isLoggedIn() {
    const p = StudentSession.get();
    return Boolean(p && p.slug && String(p.name || "").trim());
  },

  isOwnerProfile() {
    return StudentSession.isSuperAdmin();
  },

  switchRemaining() {
    if (StudentSession.isSuperAdmin()) return 99;
    const today = localDateKey();
    const q = readJSON(localStorage, QUOTA_KEY);
    const used = q && q.date === today && typeof q.n === "number" ? q.n : 0;
    return Math.max(0, ENV.DAILY_SWITCH_LIMIT - used);
  },

  consumeSwitch() {
    if (StudentSession.isSuperAdmin()) return;
    const today = localDateKey();
    const q = readJSON(localStorage, QUOTA_KEY);
    const used = q && q.date === today && typeof q.n === "number" ? q.n : 0;
    writeJSON(localStorage, QUOTA_KEY, { date: today, n: used + 1 });
  },

  isConfirmed() {
    try {
      return localStorage.getItem("exam_idok") === "1";
    } catch {
      return true;
    }
  },

  markConfirmed() {
    try {
      localStorage.setItem("exam_idok", "1");
    } catch {
      /* ignore */
    }
  },
};

// ---------- 3. PROGRES & REKOR LATIHAN SOAL ----------
export const QuizVault = {
  getBest(classSlug, subjSlug) {
    const v = readJSON(localStorage, `exam_best_${classSlug}_${subjSlug}`);
    return v && typeof v.score === "number" ? v : null;
  },

  saveBest(classSlug, subjSlug, score, benar, total) {
    const prev = QuizVault.getBest(classSlug, subjSlug);
    if (!prev || score > prev.score) {
      writeJSON(localStorage, `exam_best_${classSlug}_${subjSlug}`, {
        score,
        benar,
        total,
        at: Date.now(),
      });
    }
  },

  getDraft(classSlug, subjSlug) {
    const v = readJSON(localStorage, `exam_prog_${classSlug}_${subjSlug}`);
    if (v && Array.isArray(v.answers) && typeof v.idx === "number") return v;
    return null;
  },

  saveDraft(classSlug, subjSlug, { idx, answers, total }) {
    writeJSON(localStorage, `exam_prog_${classSlug}_${subjSlug}`, {
      idx,
      answers,
      total,
      at: Date.now(),
    });
  },

  clearDraft(classSlug, subjSlug) {
    removeKey(localStorage, `exam_prog_${classSlug}_${subjSlug}`);
  },

  isAutoAdvance() {
    try {
      return localStorage.getItem("exam_autonext") !== "0";
    } catch {
      return true;
    }
  },

  setAutoAdvance(on) {
    try {
      localStorage.setItem("exam_autonext", on ? "1" : "0");
    } catch {
      /* ignore */
    }
  },
};

// ---------- 3B. PROGRES HAFALAN INTERAKTIF PER SISWA (LOCAL VAULT) ----------
function studyStorageKey(classSlug, subjSlug) {
  const prof = StudentSession.get();
  const actor =
    prof && prof.user_id
      ? `u${prof.user_id}`
      : (prof && prof.name ? String(prof.name).toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 24) : "") || "guest";
  return `exam_study_${actor}_${classSlug}_${subjSlug}`;
}

export const StudyVault = {
  get(classSlug, subjSlug) {
    const empty = {
      weak_ids: [],
      star_ids: [],
      flash_ids: [],
      match_ms: null,
      blitz_streak: 0,
      recall_best: null,
    };
    const v = readJSON(localStorage, studyStorageKey(classSlug, subjSlug));
    if (!v || typeof v !== "object") return empty;
    return {
      weak_ids: Array.isArray(v.weak_ids) ? v.weak_ids.map(Number).filter(Number.isFinite) : [],
      star_ids: Array.isArray(v.star_ids) ? v.star_ids.map(Number).filter(Number.isFinite) : [],
      flash_ids: Array.isArray(v.flash_ids) ? v.flash_ids.map(Number).filter(Number.isFinite) : [],
      match_ms: typeof v.match_ms === "number" && Number.isFinite(v.match_ms) ? v.match_ms : null,
      blitz_streak: typeof v.blitz_streak === "number" && Number.isFinite(v.blitz_streak) ? v.blitz_streak : 0,
      recall_best: typeof v.recall_best === "number" && Number.isFinite(v.recall_best) ? v.recall_best : null,
    };
  },

  patch(classSlug, subjSlug, patch = {}) {
    const cur = StudyVault.get(classSlug, subjSlug);
    const next = { ...cur };
    if (Array.isArray(patch.weak_ids)) next.weak_ids = patch.weak_ids.map(Number).filter(Number.isFinite);
    if (Array.isArray(patch.star_ids)) next.star_ids = patch.star_ids.map(Number).filter(Number.isFinite);
    if (Array.isArray(patch.flash_ids)) next.flash_ids = patch.flash_ids.map(Number).filter(Number.isFinite);
    if (typeof patch.match_ms === "number" && Number.isFinite(patch.match_ms)) {
      next.match_ms = cur.match_ms === null ? patch.match_ms : Math.min(cur.match_ms, patch.match_ms);
    }
    if (typeof patch.blitz_streak === "number" && Number.isFinite(patch.blitz_streak)) {
      next.blitz_streak = Math.max(cur.blitz_streak || 0, patch.blitz_streak);
    }
    if (typeof patch.recall_best === "number" && Number.isFinite(patch.recall_best)) {
      next.recall_best = cur.recall_best === null ? patch.recall_best : Math.max(cur.recall_best, patch.recall_best);
    }
    writeJSON(localStorage, studyStorageKey(classSlug, subjSlug), next);
    return next;
  },

  isStarred(classSlug, subjSlug, qId) {
    return StudyVault.get(classSlug, subjSlug).star_ids.includes(Number(qId));
  },

  toggleStar(classSlug, subjSlug, qId) {
    const numId = Number(qId);
    const set = new Set(StudyVault.get(classSlug, subjSlug).star_ids);
    if (set.has(numId)) set.delete(numId);
    else set.add(numId);
    StudyVault.patch(classSlug, subjSlug, { star_ids: [...set] });
    return set.has(numId);
  },

  recordOutcome(classSlug, subjSlug, qId, isCorrect, healOnCorrect = false) {
    const numId = Number(qId);
    if (!Number.isFinite(numId)) return;
    const set = new Set(StudyVault.get(classSlug, subjSlug).weak_ids);
    const had = set.has(numId);
    if (!isCorrect && !had) {
      set.add(numId);
      StudyVault.patch(classSlug, subjSlug, { weak_ids: [...set] });
    } else if (isCorrect && healOnCorrect && had) {
      set.delete(numId);
      StudyVault.patch(classSlug, subjSlug, { weak_ids: [...set] });
    }
  },

  clearPriority(classSlug, subjSlug) {
    return StudyVault.patch(classSlug, subjSlug, { weak_ids: [], star_ids: [] });
  },
};

// ---------- 4. MASKING LAYAR PRIBADI NILAI (LOKAL SAAT SCREENSHOT) ----------
export const ScoreMaskPrefs = {
  getMasked(testId) {
    const list = readJSON(localStorage, `nilai_mask_${testId}`);
    return Array.isArray(list) ? list : [];
  },

  toggleMasked(testId, subjKey) {
    const cur = ScoreMaskPrefs.getMasked(testId);
    const next = cur.includes(subjKey) ? cur.filter((x) => x !== subjKey) : [...cur, subjKey];
    writeJSON(localStorage, `nilai_mask_${testId}`, next);
    return next;
  },

  clearMasked(testId) {
    writeJSON(localStorage, `nilai_mask_${testId}`, []);
  },
};

// ---------- 5. CROSS-PAGE IN-MEMORY CACHE (SWR — selalu segar saat F5 / pindah tab) ----------
const CACHE_PREFIX = "elearniz_cache_";
const memCache = new Map();

// Bersihkan sisa cache sessionStorage versi lama agar tidak pernah menahan data usang
try {
  for (let i = sessionStorage.length - 1; i >= 0; i--) {
    const k = sessionStorage.key(i);
    if (k && k.startsWith(CACHE_PREFIX)) sessionStorage.removeItem(k);
  }
} catch {
  /* ignore */
}

export const PageCache = {
  read(key, ttlMs = ENV.CACHE_TTL_MS) {
    const entry = memCache.get(key);
    if (!entry || !entry.ts || !("payload" in entry)) return null;
    return {
      payload: entry.payload,
      fresh: Date.now() - entry.ts < ttlMs,
    };
  },

  write(key, payload) {
    memCache.set(key, { ts: Date.now(), payload });
    return payload;
  },

  bust(prefix = "") {
    if (!prefix) {
      memCache.clear();
      return;
    }
    for (const k of [...memCache.keys()]) {
      if (k.startsWith(prefix)) memCache.delete(k);
    }
  },
};
