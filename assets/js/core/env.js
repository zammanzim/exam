// ==========================================================================
// ENV — Konfigurasi & Helper URL Multi-Page (Live Server & Cloudflare Ready)
// ==========================================================================

export const ENV = Object.freeze({
  APP_VERSION: 88,

  SUPABASE_URL: "https://vttmwtlqzbbiaromohrp.supabase.co",
  SUPABASE_ANON_KEY:
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZ0dG13dGxxemJiaWFyb21vaHJwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjUyNjg4NTMsImV4cCI6MjA4MDg0NDg1M30.16SwOEqD5ZNAgk1oWhLrL41Eqw4kkeAKTyHxkSqmpiY",

  R2_ENABLED: true,
  R2_PUBLIC_BASE: "https://media.e-learniz.my.id",
  R2_PRESIGN_URL: "https://exam-media-presign.nizzcuy.workers.dev/presign",

  DEFAULT_CLASS: "xrpl2",
  KKM: 75,
  DAILY_SWITCH_LIMIT: 2,
  CACHE_TTL_MS: 15 * 1000,

  EXAM_PERIOD_ORDER: Object.freeze(["psasi", "psts", "psat", "asts", "asas"]),

  EXAMS: Object.freeze({
    asas: { code: "ASAS", title: "Asesmen Sumatif Akhir Semester", term: "Kelas XI • Sem 1" },
    asts: { code: "ASTS", title: "Asesmen Sumatif Tengah Semester", term: "Kelas XI • Sem 1" },
    psat: { code: "PSAT", title: "Penilaian Sumatif Akhir Tahun", term: "Kelas X • Sem 2" },
    psts: { code: "PSTS", title: "Penilaian Sumatif Tengah Semester", term: "Kelas X • Sem 2" },
    psasi: { code: "PSAS", title: "Penilaian Sumatif Akhir Semester", term: "Kelas X • Sem 1" },
  }),

  SUBJECTS_2026: Object.freeze({
    pabp: "PABP",
    pp: "Pendidikan Pancasila",
    bindo: "B. Indonesia",
    bing: "B. Inggris",
    mtk: "Matematika",
    sindo: "Sejarah Indonesia",
    bjepang: "B. Jepang",
    bsunda: "B. Sunda",
    pjok: "PJOK",
    kik: "KIK",
    kk1: "KK 1",
    kk2: "KK 2",
    kk3: "KK 3",
  }),

  SUBJECTS_LEGACY: Object.freeze({
    pabp: "PABP",
    pp: "Pendidikan Pancasila",
    bindo: "B. Indonesia",
    bing: "B. Inggris",
    mtk: "Matematika",
    sejarah: "Sejarah",
    bjepang: "B. Jepang",
    bsunda: "B. Sunda",
    senibudaya: "Seni Budaya",
    informatika: "Informatika",
    pjok: "PJOK",
    proipas: "Proipas",
    dasprog1: "DASPRO 1",
    dasprog2: "DASPRO 2",
    dasprog3: "DASPRO 3",
  }),

  NON_EXAM_SLOTS: Object.freeze([
    "istirahat",
    "apel",
    "upacara",
    "sholat",
    "shalat",
    "makan",
    "ishoma",
    "pulang",
    "senam",
    "persiapan",
    "pengarahan",
    "pembinaan",
  ]),
});

import { routeHref } from "./router.js?cb=88";

// Bangun URL rute SPA (otomatis #/... di Live Server lokal & clean path /... di Cloudflare Pages)
export function pageUrl(page, params = {}) {
  return routeHref(page, params);
}
