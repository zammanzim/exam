// tools/build-asas1-sql.mjs
// Memvalidasi seluruh jadwal ASAS I, kisi-kisi 4 mapel, dan 120 soal latihan (30 x 4),
// menyeimbangkan sebaran posisi kunci jawaban untuk soal non-urutan,
// lalu merakit skrip SQL transaksional siap pakai: c:\nimi\exam\asas1_2026_seed.sql

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  ALL_CLASS_IDS,
  CLASSES,
  EXAM_DAYS,
  RPL_CLASS_IDS,
  SUBJECTS,
  buildKisiRows,
  buildSchedulesForAllClasses,
  buildTeachersForAllClasses,
} from "./asas1_data/schedules_and_kisi.mjs";
import { QUESTIONS_PP } from "./asas1_data/questions_pp.mjs";
import { QUESTIONS_JEPANG } from "./asas1_data/questions_jepang.mjs";
import { QUESTIONS_INGGRIS } from "./asas1_data/questions_inggris.mjs";
import { QUESTIONS_MTK_RPL } from "./asas1_data/questions_mtk_rpl.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

// Rotasi deterministik opsi non-angka agar posisi A/B/C/D/E merata (~6x tiap huruf per 30 soal)
function balanceTextOptions(questions, seedOffset = 0) {
  const targetPattern = [
    1, 3, 0, 4, 2,
    3, 0, 4, 1, 2,
    0, 4, 2, 1, 3,
    4, 2, 1, 3, 0,
    2, 1, 3, 0, 4,
    0, 2, 4, 1, 3,
  ];

  return questions.map((q, idx) => {
    const opts = [...q.options];
    const correctText = opts[q.answer];

    // Jangan ubah urutan opsi yang memang berurutan angka/tahun/nomor seperti "(1), (2), dan (3)" atau "1997-2000"
    const isOrderedChoice = opts.every((o) =>
      /^\(\d+\)|^\d{4}[–-]/.test(String(o).trim())
    );
    if (isOrderedChoice) {
      return { ...q, options: opts };
    }

    const desiredIdx = targetPattern[(idx + seedOffset) % targetPattern.length] % opts.length;
    if (desiredIdx === q.answer) {
      return { ...q, options: opts };
    }

    // Tukar posisi jawaban benar ke desiredIdx secara deterministik
    const rest = opts.filter((_, i) => i !== q.answer);
    const rebuilt = [];
    let rPtr = 0;
    for (let i = 0; i < opts.length; i++) {
      if (i === desiredIdx) rebuilt.push(correctText);
      else rebuilt.push(rest[rPtr++]);
    }
    return {
      ...q,
      options: rebuilt,
      answer: desiredIdx,
    };
  });
}

function validateBank(label, list) {
  if (list.length !== 30) {
    throw new Error(`${label}: harus tepat 30 soal, ditemukan ${list.length}`);
  }
  const dist = [0, 0, 0, 0, 0];
  list.forEach((q, idx) => {
    if (!q.question || !q.question.trim()) {
      throw new Error(`${label} #${idx + 1}: teks soal kosong`);
    }
    if (!Array.isArray(q.options) || q.options.length !== 5) {
      throw new Error(`${label} #${idx + 1}: harus memiliki 5 opsi jawaban`);
    }
    const uniq = new Set(q.options.map((x) => String(x).trim()));
    if (uniq.size !== 5) {
      throw new Error(`${label} #${idx + 1}: terdapat opsi jawaban duplikat`);
    }
    if (typeof q.answer !== "number" || q.answer < 0 || q.answer >= 5) {
      throw new Error(`${label} #${idx + 1}: indeks answer tidak valid (${q.answer})`);
    }
    if (!q.explanation || !q.explanation.trim()) {
      throw new Error(`${label} #${idx + 1}: pembahasan kosong`);
    }
    dist[q.answer]++;
  });
  console.log(`[VALID] ${label}: 30 soal OK | Sebaran kunci [A,B,C,D,E] = ${JSON.stringify(dist)}`);
}

const balancedPP = balanceTextOptions(QUESTIONS_PP, 0);
const balancedJepang = balanceTextOptions(QUESTIONS_JEPANG, 7);
const balancedInggris = balanceTextOptions(QUESTIONS_INGGRIS, 13);
const finalMtk = QUESTIONS_MTK_RPL; // Opsi angka tetap urut membesar alami

validateBank("Pendidikan Pancasila (pp)", balancedPP);
validateBank("Bahasa Jepang (bahasajepang)", balancedJepang);
validateBank("Bahasa Inggris (bahasainggris)", balancedInggris);
validateBank("Matematika RPL (mtk)", finalMtk);

function sqlLit(val) {
  if (val === null || val === undefined) return "NULL";
  if (typeof val === "boolean") return val ? "true" : "false";
  if (typeof val === "number") return Number.isFinite(val) ? String(val) : "NULL";
  if (typeof val === "object") {
    return `'${JSON.stringify(val).replace(/'/g, "''")}'::jsonb`;
  }
  return `'${String(val).replace(/'/g, "''")}'`;
}

const backupTeachersPath = path.join(ROOT, "backups", "2026-11-28_pre_asas1", "exam_teachers.json");
const existingTeachers = fs.existsSync(backupTeachersPath)
  ? JSON.parse(fs.readFileSync(backupTeachersPath, "utf8"))
  : [];

const schedules = buildSchedulesForAllClasses();
const teachers = buildTeachersForAllClasses(existingTeachers);
const kisiRows = buildKisiRows();

const questionRows = [];
balancedPP.forEach((q, i) => {
  questionRows.push({
    subject: "pp",
    class_id: null,
    question: q.question,
    options: q.options,
    answer: q.answer,
    explanation: q.explanation,
    display_order: i + 1,
    is_active: true,
  });
});
balancedJepang.forEach((q, i) => {
  questionRows.push({
    subject: "bahasajepang",
    class_id: null,
    question: q.question,
    options: q.options,
    answer: q.answer,
    explanation: q.explanation,
    display_order: i + 1,
    is_active: true,
  });
});
balancedInggris.forEach((q, i) => {
  questionRows.push({
    subject: "bahasainggris",
    class_id: null,
    question: q.question,
    options: q.options,
    answer: q.answer,
    explanation: q.explanation,
    display_order: i + 1,
    is_active: true,
  });
});
for (const cid of RPL_CLASS_IDS) {
  finalMtk.forEach((q, i) => {
    questionRows.push({
      subject: "mtk",
      class_id: cid,
      question: q.question,
      options: q.options,
      answer: q.answer,
      explanation: q.explanation,
      display_order: i + 1,
      is_active: true,
    });
  });
}

// Simpan juga snapshot JSON data baru agar terdokumentasi rapi
const newJsonDir = path.join(ROOT, "backups", "2026-11-28_asas1_new");
fs.mkdirSync(newJsonDir, { recursive: true });
fs.writeFileSync(
  path.join(newJsonDir, "asas1_payload_preview.json"),
  JSON.stringify(
    {
      generated_at: new Date().toISOString(),
      classes: CLASSES,
      schedules_count: schedules.length,
      teachers_count: teachers.length,
      kisi_count: kisiRows.length,
      question_rows_count: questionRows.length,
      unique_questions_count: 120,
    },
    null,
    2
  ),
  "utf8"
);

// Ambil blok RPC super_admin dari schema.sql supaya 1x Run di SQL Editor langsung lengkap!
const schemaSql = fs.readFileSync(path.join(ROOT, "schema.sql"), "utf8");
const superAdminMarker = "-- ---------- 5. PROTEKSI PASSWORD AKUN SUPER ADMIN";
const superAdminBlock = schemaSql.includes(superAdminMarker)
  ? schemaSql.slice(schemaSql.indexOf(superAdminMarker)).trim()
  : "";

const sqlParts = [
  "-- ==========================================================================",
  "-- RESET & SEED ASAS I GANJIL 2026/2027 — SMK TARUNA HARAPAN 1 CIPATAT",
  "-- Target Project Supabase: vttmwtlqzbbiaromohrp (e-learniz.my.id)",
  "-- URL SQL Editor: https://supabase.com/dashboard/project/vttmwtlqzbbiaromohrp/sql/new",
  "-- ==========================================================================",
  "",
  "BEGIN;",
  "",
  "-- 0. PENGAMAN ANTI-SALAH-PROJECT (Otomatis BATAL jika bukan project e-learniz!)",
  "DO $$",
  "BEGIN",
  "  IF to_regclass('public.exam_classes') IS NULL",
  "     OR NOT EXISTS (SELECT 1 FROM public.exam_classes WHERE slug = 'xrpl2') THEN",
  "    RAISE EXCEPTION 'STOP! Salah project Supabase! Jalankan skrip ini HANYA di project e-learniz (vttmwtlqzbbiaromohrp).';",
  "  END IF;",
  "END $$;",
  "",
  "-- 1. CLEAR DATA LAMA (Jadwal, Kisi-Kisi, Lampiran Media, Bank Soal, & Riwayat Latihan Lama)",
  "DELETE FROM public.exam_media;",
  "DELETE FROM public.exam_kisi;",
  "DELETE FROM public.exam_schedules;",
  "DELETE FROM public.exam_questions;",
  "DELETE FROM public.exam_teachers;",
  "DELETE FROM public.exam_scores;",
  "DELETE FROM public.exam_events;",
  "DELETE FROM public.exam_presence;",
  "",
  "-- 2. KONFIGURASI HARI UJIAN ASAS I (10 KELAS)",
  "INSERT INTO public.exam_config (class_id, exam_days, note)",
  "VALUES",
  ALL_CLASS_IDS.map(
    (cid) =>
      `  (${cid}, ${sqlLit(EXAM_DAYS)}, 'ASAS I Semester Ganjil 2026/2027 (30 Nov – 04 Des 2026)')`
  ).join(",\n") +
    "\nON CONFLICT (class_id) DO UPDATE SET exam_days = EXCLUDED.exam_days, note = EXCLUDED.note;",
  "",
  "-- 3. DAFTAR MATA PELAJARAN (exam_subjects)",
  "INSERT INTO public.exam_subjects (slug, name, icon)",
  "VALUES",
  SUBJECTS.map((s) => `  (${sqlLit(s.slug)}, ${sqlLit(s.name)}, ${sqlLit(s.icon)})`).join(",\n") +
    "\nON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, icon = EXCLUDED.icon;",
  "",
  "-- 4. DATA GURU MATA PELAJARAN PER KELAS (exam_teachers)",
  "INSERT INTO public.exam_teachers (class_id, slug, name, teacher)",
  "VALUES",
  teachers
    .map(
      (t) =>
        `  (${t.class_id}, ${sqlLit(t.slug)}, ${sqlLit(t.name)}, ${sqlLit(t.teacher)})`
    )
    .join(",\n") +
    "\nON CONFLICT (class_id, slug) DO UPDATE SET name = EXCLUDED.name, teacher = EXCLUDED.teacher;",
  "",
  "-- 5. JADWAL ASAS I PER KELAS (Senin 30 Nov s.d. Jumat 04 Des 2026 — 50 Baris)",
  "INSERT INTO public.exam_schedules (class_id, day_name, items)",
  "VALUES",
  schedules
    .map((s) => `  (${s.class_id}, ${sqlLit(s.day_name)}, ${sqlLit(s.items)})`)
    .join(",\n") +
    "\nON CONFLICT (class_id, day_name) DO UPDATE SET items = EXCLUDED.items;",
  "",
  "-- 6. KISI-KISI ASAS I (PP, Bahasa Inggris, Matematika RPL 1-4, Bahasa Jepang)",
  "INSERT INTO public.exam_kisi (class_id, day_name, subject, content, display_order, is_active)",
  "VALUES",
  kisiRows
    .map(
      (k) =>
        `  (${k.class_id}, ${sqlLit(k.day_name)}, ${sqlLit(k.subject)}, ${sqlLit(k.content)}, ${k.display_order}, true)`
    )
    .join(",\n") + ";",
  "",
  "-- 7. BANK SOAL LATIHAN ASAS I (30 Soal x 4 Mapel = 120 Soal Unik)",
  "INSERT INTO public.exam_questions (subject, class_id, question, options, answer, explanation, display_order, is_active)",
  "VALUES",
  questionRows
    .map(
      (q) =>
        `  (${sqlLit(q.subject)}, ${sqlLit(q.class_id)}, ${sqlLit(q.question)}, ${sqlLit(q.options)}, ${q.answer}, ${sqlLit(q.explanation)}, ${q.display_order}, true)`
    )
    .join(",\n") + ";",
  "",
  superAdminBlock ? superAdminBlock : "",
  "",
  "COMMIT;",
  "",
];

const outSqlPath = path.join(ROOT, "asas1_2026_seed.sql");
fs.writeFileSync(outSqlPath, sqlParts.join("\n"), "utf8");
console.log("=== SQL ASAS I BERHASIL DIRAKIT ===");
console.log("File:", outSqlPath);
console.log({
  schedules: schedules.length,
  teachers: teachers.length,
  kisiRows: kisiRows.length,
  questionRows: questionRows.length,
});
