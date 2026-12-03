// ==========================================================================
// ENV — Konfigurasi & Helper URL Multi-Page (Live Server & Cloudflare Ready)
// ==========================================================================

export const ENV = Object.freeze({
  APP_VERSION: 77,

  SUPABASE_URL: "https://vttmwtlqzbbiaromohrp.supabase.co",
  SUPABASE_ANON_KEY:
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZ0dG13dGxxemJiaWFyb21vaHJwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjUyNjg4NTMsImV4cCI6MjA4MDg0NDg1M30.16SwOEqD5ZNAgk1oWhLrL41Eqw4kkeAKTyHxkSqmpiY",

  R2_ENABLED: true,
  R2_PUBLIC_BASE: "https://media.e-learniz.my.id",
  R2_PRESIGN_URL: "https://exam-media-presign.nizzcuy.workers.dev/presign",

  DEFAULT_CLASS: "xrpl2",
  DAILY_SWITCH_LIMIT: 2,
  CACHE_TTL_MS: 15 * 1000,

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

import { routeHref } from "./router.js?cb=77";

// Bangun URL rute SPA (otomatis #/... di Live Server lokal & clean path /... di Cloudflare Pages)
export function pageUrl(page, params = {}) {
  return routeHref(page, params);
}
