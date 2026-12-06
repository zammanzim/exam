// ==========================================================================
// API — Klien Tunggal Supabase & Operasi RPC Terpusat
// ==========================================================================

import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { slugNorm } from "./dom.js?cb=83";
import { ENV } from "./env.js?cb=83";
import { AdminVault, PageCache } from "./storage.js?cb=83";

export const supa = createClient(ENV.SUPABASE_URL, ENV.SUPABASE_ANON_KEY, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
});

// ---------- DATA KELAS, KISI & SOAL ----------
export async function getClassBundle(classParam, { force = false, onFresh = null } = {}) {
  const keyParam = String(classParam || ENV.DEFAULT_CLASS).trim().toLowerCase() || ENV.DEFAULT_CLASS;
  const cacheKey = `bundle:${keyParam}`;

  const fetchRemote = async () => {
    const { data, error } = await supa.rpc("exam_class_bundle", { p_class: keyParam });
    if (error) throw error;
    if (!data || data.error) throw new Error((data && data.error) || "Data kelas tidak ditemukan.");
    PageCache.write(cacheKey, data);
    if (data.cls && data.cls.slug) {
      PageCache.write(`bundle:${data.cls.slug.toLowerCase()}`, data);
      PageCache.write(`bundle:${data.cls.id}`, data);
    }
    if (Array.isArray(data.classes) && data.classes.length) {
      PageCache.write("classes:all", data.classes);
    }
    return data;
  };

  if (!force) {
    const cached = PageCache.read(cacheKey);
    if (cached) {
      if (!cached.fresh) {
        fetchRemote()
          .then((freshData) => onFresh && onFresh(freshData))
          .catch(() => {});
      }
      return cached.payload;
    }
  }
  return fetchRemote();
}

export async function getActiveClasses({ force = false } = {}) {
  if (!force) {
    const cached = PageCache.read("classes:all");
    if (cached && cached.fresh) return cached.payload;
  }
  const { data, error } = await supa
    .from("exam_classes")
    .select("*")
    .eq("is_active", true)
    .order("display_order")
    .order("id");
  if (error) throw error;
  return PageCache.write("classes:all", data || []);
}

export async function findClass(param) {
  const list = await getActiveClasses();
  if (!list.length) throw new Error("Daftar kelas belum tersedia.");
  const np = slugNorm(param);
  let hit = null;
  if (/^\d+$/.test(String(param || ""))) {
    hit = list.find((c) => String(c.id) === String(param));
  }
  if (!hit && np) {
    hit = list.find((c) => slugNorm(c.slug) === np || slugNorm(c.name) === np);
    if (!hit && np.includes("rpl")) {
      const digit = (np.match(/(\d+)$/) || [])[1];
      if (digit) hit = list.find((c) => c.slug === `xrpl${digit}`);
    }
  }
  return hit || list.find((c) => c.slug === ENV.DEFAULT_CLASS) || list[0];
}

export async function getClassDirectory(examClassId) {
  const cacheKey = `directory:${examClassId}`;
  const cached = PageCache.read(cacheKey);
  if (cached && cached.fresh) return cached.payload;

  const { data, error } = await supa.rpc("exam_directory", {
    p_exam_class_id: Number(examClassId),
  });
  if (error) throw error;
  return PageCache.write(cacheKey, data || { has_directory: false, accounts: [] });
}

export async function getSubjectQuestions(subjectSlug, classId) {
  let query = supa
    .from("exam_questions")
    .select("id, subject, class_id, question, options, answer, explanation, display_order")
    .eq("subject", subjectSlug)
    .eq("is_active", true);
  if (classId) {
    query = query.or(`class_id.is.null,class_id.eq.${Number(classId)}`);
  }
  const { data, error } = await query.order("display_order").order("id");
  if (error) throw error;
  return data || [];
}

export async function listAdminQuestions(subjectSlug = "") {
  let query = supa
    .from("exam_questions")
    .select("id, subject, question, class_id, options, answer, explanation")
    .eq("is_active", true)
    .order("subject")
    .order("display_order")
    .order("id")
    .limit(250);
  if (subjectSlug) query = query.eq("subject", subjectSlug);
  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

// ---------- DATA NILAI PRIBADI & REQUEST OPT-IN ("MAUU!") ----------
export async function getMyScores({
  viewerUserId = null,
  viewerName = null,
  viewerSlug = null,
  deviceKey = "",
  targetUserId = null,
  targetClassId = null,
  adminShowHidden = false,
  force = false,
  onFresh = null,
} = {}) {
  const token = AdminVault.getToken();
  const isAdmMode = Boolean(token && (targetUserId || adminShowHidden));
  const cacheKey = `myscores:${viewerUserId || viewerName || deviceKey || "guest"}:${viewerSlug || ""}:${isAdmMode ? `adm:${targetUserId || ""}:${targetClassId || ""}:${adminShowHidden ? 1 : 0}` : "self"}`;

  const fetchRemote = async () => {
    const { data, error } = await supa.rpc("exam_get_my_scores", {
      p_viewer_user_id: viewerUserId || null,
      p_viewer_name: viewerName || null,
      p_viewer_slug: viewerSlug || null,
      p_device_key: deviceKey || null,
      p_admin_token: token || null,
      p_target_user_id: token && targetUserId ? String(targetUserId) : null,
      p_target_class_id: token && targetClassId ? Number(targetClassId) : null,
      p_admin_show_hidden: Boolean(token && adminShowHidden),
    });
    if (error) throw error;
    return PageCache.write(cacheKey, data);
  };

  if (!force) {
    const cached = PageCache.read(cacheKey);
    if (cached) {
      if (!cached.fresh) {
        fetchRemote()
          .then((fresh) => onFresh && onFresh(fresh))
          .catch(() => {});
      }
      return cached.payload;
    }
  }
  return fetchRemote();
}

export async function listAdminScoreStudents(classId) {
  const token = AdminVault.getToken();
  if (!token) throw new Error("Sesi Super Admin belum aktif.");
  const { data, error } = await supa.rpc("exam_admin_list_score_students", {
    p_admin_token: token,
    p_class_id: Number(classId),
  });
  if (error) throw error;
  return data || { class_id: Number(classId), students: [], hidden_by_test: {} };
}

export async function submitNilaiRequest({
  deviceKey = "",
  userId = "",
  name = "",
  classSlug = "",
  className = "",
} = {}) {
  const { data, error } = await supa.rpc("exam_request_nilai", {
    p_device_key: String(deviceKey || ""),
    p_user_id: String(userId || ""),
    p_name: String(name || "").trim(),
    p_class_slug: String(classSlug || ""),
    p_class_name: String(className || ""),
  });
  if (error) throw error;
  PageCache.bust("myscores:");
  return data;
}

export async function checkMyNilaiRequest({ deviceKey = "", userId = "" } = {}) {
  const { data, error } = await supa.rpc("exam_check_nilai_request", {
    p_device_key: String(deviceKey || ""),
    p_user_id: String(userId || ""),
  });
  if (error) throw error;
  return data || { requested: false, request: null };
}

export async function adminNilaiRequests(action = "list", { id = null, status = null } = {}) {
  const token = AdminVault.getToken();
  if (!token) {
    AdminVault.clear();
    throw new Error("Akses Super Admin belum aktif. Silakan masuk ulang di Beranda.");
  }
  const { data, error } = await supa.rpc("exam_admin_nilai_requests", {
    p_admin_token: token,
    p_action: action,
    p_id: id !== null && id !== undefined ? Number(id) : null,
    p_status: status || null,
  });
  if (error) {
    if (error.code === "42501" || String(error.message || "").includes("Akses ditolak")) {
      AdminVault.clear();
      throw new Error("Token Super Admin kedaluwarsa. Silakan masuk ulang di Beranda.");
    }
    throw error;
  }
  if (action !== "list") PageCache.bust("myscores:");
  return data;
}

// ---------- AUTENTIKASI AKUN SUPER ADMIN & MUTASI STUDIO ADMIN ----------
export async function loginSuperAdminAccount(userId, password) {
  const cleanPw = String(password || "").trim();
  if (!cleanPw) return { ok: false, error: "Password wajib diisi." };

  // 1. Prioritaskan RPC exam_login_super_admin (cek password public.users + token persisten 365 hari)
  const { data, error } = await supa.rpc("exam_login_super_admin", {
    p_user_id: String(userId || "1"),
    p_password: cleanPw,
  });

  if (!error && data) {
    if (data.ok && data.token) {
      AdminVault.save(data.token, data.expires_at);
      PageCache.bust("scores:");
    }
    return data;
  }

  // 2. Fallback otomatis ke exam_admin_auth jika migrasi SQL terbaru belum dijalankan di Dashboard
  const fb = await supa.rpc("exam_admin_auth", {
    p_action: "login",
    p_pin: cleanPw,
  });
  if (fb.error) throw fb.error;
  if (fb.data && fb.data.ok && fb.data.token) {
    AdminVault.save(fb.data.token, fb.data.expires_at);
    PageCache.bust("scores:");
    return { ok: true, token: fb.data.token, expires_at: fb.data.expires_at, role: "super_admin" };
  }
  const rawErr = (fb.data && fb.data.error) || "";
  return {
    ok: false,
    error: !rawErr || rawErr === "PIN salah." ? "Password akun tidak sesuai." : rawErr,
  };
}

export async function verifyAdminSession() {
  const token = AdminVault.getToken();
  if (!token) return false;
  try {
    const { data, error } = await supa.rpc("exam_admin_auth", {
      p_action: "check",
      p_token: token,
    });
    if (error || !data || !data.ok) {
      AdminVault.clear();
      return false;
    }
    return true;
  } catch {
    return true;
  }
}

export async function logoutAdminSession() {
  const token = AdminVault.getToken();
  AdminVault.clear();
  PageCache.bust("scores:");
  if (!token) return;
  try {
    await supa.rpc("exam_admin_auth", { p_action: "logout", p_token: token });
  } catch {
    /* ignore */
  }
}

export async function changeAdminPin(newPin) {
  const token = AdminVault.getToken();
  if (!token) throw new Error("Sesi admin sudah habis. Silakan masuk ulang.");
  const { data, error } = await supa.rpc("exam_admin_auth", {
    p_action: "change_pin",
    p_token: token,
    p_new_pin: String(newPin || "").trim(),
  });
  if (error) throw error;
  if (!data || !data.ok) throw new Error((data && data.error) || "Gagal memperbarui PIN.");
  return data;
}

export async function runAdminMutation(op, payload = {}) {
  const token = AdminVault.getToken();
  if (!token) {
    AdminVault.clear();
    throw new Error("Akses Super Admin belum aktif. Silakan masuk ulang ke akun Super Admin di Beranda.");
  }
  const { data, error } = await supa.rpc("exam_admin_mutate", {
    p_token: token,
    p_op: op,
    p_payload: payload,
  });
  if (error) {
    if (error.code === "42501" || String(error.message || "").includes("Sesi admin")) {
      AdminVault.clear();
      throw new Error("Token Super Admin kedaluwarsa. Silakan keluar lalu masuk ulang ke akun Nizam di Beranda.");
    }
    throw error;
  }
  PageCache.bust("bundle:");
  PageCache.bust("myscores:");
  PageCache.bust("classes:");
  return data;
}

// ---------- TELEMETRI & MONITOR LIVE ----------
export function recordGuest(classId, name) {
  supa
    .from("exam_guests")
    .insert({
      class_id: classId || null,
      name: String(name || "").trim().slice(0, 80) || "someone",
    })
    .then(
      () => {},
      () => {}
    );
}

export function recordQuizAttempt({ deviceKey, name, classSlug, subject, score, benar, total }) {
  supa
    .from("exam_scores")
    .insert({
      device_key: deviceKey || "unknown",
      name: String(name || "").trim().slice(0, 80) || "someone",
      class_slug: classSlug || "",
      subject,
      score,
      benar,
      total,
    })
    .then(
      () => {},
      () => {}
    );
}

export async function getLiveActivity() {
  const [presRes, quizRes, evtRes] = await Promise.all([
    supa.from("exam_presence").select("*").order("last_seen", { ascending: false }).limit(120),
    supa.from("exam_quiz_progress").select("*").order("updated_at", { ascending: false }).limit(500),
    supa.from("exam_events").select("*").order("created_at", { ascending: false }).limit(60),
  ]);
  if (presRes.error) throw presRes.error;
  if (quizRes.error) throw quizRes.error;
  if (evtRes.error) throw evtRes.error;
  return {
    presence: presRes.data || [],
    quizProgress: quizRes.data || [],
    events: evtRes.data || [],
  };
}

export function watchLiveActivity(onUpdate) {
  const channel = supa
    .channel("elearniz-live-" + Date.now())
    .on("postgres_changes", { event: "*", schema: "public", table: "exam_presence" }, () => onUpdate())
    .on("postgres_changes", { event: "*", schema: "public", table: "exam_quiz_progress" }, () => onUpdate())
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "exam_events" }, () => onUpdate())
    .subscribe();

  return () => {
    try {
      supa.removeChannel(channel);
    } catch {
      /* ignore */
    }
  };
}
